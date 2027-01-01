// Push notifications: the pure, runtime-agnostic half of send-push.
//
// No imports, so it runs unchanged in the Edge Function (Deno,
// supabase/functions/send-push) and in Jest (__tests__/push.test.ts).
//
// Flow: the function claims outbox rows (claim_push_notifications) →
// buildPushJobs() turns them into Expo messages → chunk() splits them into
// requests of at most 100 → interpretTickets() reads Expo's reply, collecting
// tokens to delete (DeviceNotRegistered) and outbox ids to retry.

export const EXPO_PUSH_URL = 'https://exp.host/--/api/v2/push/send';
/** Expo accepts at most 100 messages per request. */
export const EXPO_MAX_BATCH = 100;
/** Android channel the app creates (src/services/notifications.ts). */
export const ANDROID_CHANNEL_ID = 'default';

export type NotificationType =
  | 'join_request'
  | 'participant_joined'
  | 'request_approved'
  | 'request_declined'
  | 'new_activity'
  | 'chat_message'
  | 'report_filed'
  | 'plan_reminder';

/** A row returned by public.claim_push_notifications. */
export interface ClaimedNotification {
  id: string;
  type: string;
  activity_id: string | null;
  pod_id: string | null;
  payload: Record<string, unknown> | null;
  tokens: string[] | null;
}

/**
 * Sent as the notification's `data`; the app turns it into a screen to open
 * (src/navigation/linking.ts). A chat_message carries activityId for an
 * activity chat, or only podId for a pod chat.
 */
export interface PushData {
  type: NotificationType;
  activityId?: string;
  podId?: string;
  /** Who wrote a chat message; read by targets/notifications on iPhone. */
  sender?: PushSender;
}

export interface PushSender {
  id: string;
  /** Link to their photo. */
  photo?: string;
  /** Behind their initials when there's no photo. */
  color?: string;
}

interface PushContent {
  title: string;
  /** Second line, iPhone only. */
  subtitle?: string;
  body: string;
  data: PushData;
  /** Lets the app's notification extension add the sender's photo. */
  mutableContent?: true;
}

export interface ExpoPushMessage extends PushContent {
  to: string;
  sound: 'default';
  channelId: string;
}

/** One message plus the outbox row it came from. */
export interface PushJob {
  outboxId: string;
  message: ExpoPushMessage;
}

export interface TicketResult {
  /** Tokens Expo says are no longer valid: delete them. */
  deadTokens: string[];
  /** Other per-message errors (logged, not retried). */
  errors: { token: string; message: string }[];
  /** True when the reply could not be matched to the request: retry it. */
  failed: boolean;
}

const MAX_TITLE = 60;
const MAX_BODY = 160;
/** Chat text shown in a push (the database already clips it to 140). */
const MAX_PREVIEW = 100;

const KNOWN_TYPES: readonly NotificationType[] = [
  'join_request',
  'participant_joined',
  'request_approved',
  'request_declined',
  'new_activity',
  'chat_message',
  'report_filed',
  'plan_reminder',
];

/** For moderators. Kinds and reasons match public.reports. */
const REPORTED: Record<string, string> = {
  user: 'a person',
  pod: 'a pod',
  activity: 'an activity',
  message: 'a message',
};

export function isNotificationType(value: string): value is NotificationType {
  return (KNOWN_TYPES as readonly string[]).includes(value);
}

export function isExpoPushToken(token: string): boolean {
  return /^Expo(nent)?PushToken\[.+\]$/.test(token);
}

function truncate(text: string, max: number): string {
  const clean = text.replace(/\s+/g, ' ').trim();
  return clean.length <= max ? clean : `${clean.slice(0, max - 1).trimEnd()}…`;
}

function text(payload: Record<string, unknown> | null, key: string, fallback: string): string {
  const value = payload?.[key];
  return typeof value === 'string' && value.trim() ? value.trim() : fallback;
}

/** payload.sender, added by claim_push_notifications to chat messages. */
function readSender(
  payload: Record<string, unknown> | null,
  avatarUrl: (path: string) => string,
): PushSender | null {
  const raw = payload?.sender;
  if (!isRecord(raw) || typeof raw.id !== 'string') return null;
  const sender: PushSender = { id: raw.id };
  if (typeof raw.photo === 'string') sender.photo = avatarUrl(raw.photo);
  if (typeof raw.color === 'string') sender.color = raw.color;
  return sender;
}

/**
 * Title, body and data for one outbox row, or null for an unknown type.
 * `avatarUrl` turns a stored photo path into a link.
 */
export function buildContent(
  n: Pick<ClaimedNotification, 'type' | 'activity_id' | 'pod_id' | 'payload'>,
  avatarUrl: (path: string) => string = (path) => path,
): PushContent | null {
  if (!isNotificationType(n.type)) return null;
  const activity = `"${truncate(text(n.payload, 'activityTitle', 'an activity'), 60)}"`;
  const actor = truncate(text(n.payload, 'actorName', 'Someone'), 40);
  const pod = truncate(text(n.payload, 'podName', 'your pod'), 40);

  let title: string;
  let subtitle: string | undefined;
  let body: string;
  switch (n.type) {
    case 'join_request':
      title = 'New join request';
      body = `${actor} wants to join ${activity}`;
      break;
    case 'participant_joined':
      title = 'New participant';
      body = `${actor} joined ${activity}`;
      break;
    case 'request_approved':
      title = "You're in!";
      body = `Your request to join ${activity} was approved`;
      break;
    case 'request_declined':
      title = 'Request declined';
      body = `Your request to join ${activity} was declined`;
      break;
    case 'new_activity':
      title = `New in ${pod}`;
      body = `${actor} posted ${activity}`;
      break;
    case 'chat_message': {
      // Like a messaging app: who, then where, then what they said.
      title = actor;
      subtitle = n.activity_id
        ? truncate(text(n.payload, 'activityTitle', 'Activity chat'), MAX_TITLE)
        : pod;
      body = truncate(text(n.payload, 'preview', 'Sent a message'), MAX_PREVIEW);
      break;
    }
    case 'plan_reminder': {
      title = 'Starts in about an hour';
      // Only the host's copy says how many are going.
      const going = n.payload?.going;
      if (typeof going !== 'number') {
        body = `${activity}. Can't make it? Leave it in Pods so someone else gets your spot.`;
      } else if (going === 0) {
        body = `${activity}. Nobody has joined yet.`;
      } else {
        body = `${activity}. ${going === 1 ? '1 person is' : `${going} people are`} coming.`;
      }
      break;
    }
    case 'report_filed': {
      const reason = text(n.payload, 'reason', '').replace('_', '-');
      title = reason ? `New report: ${reason}` : 'New report';
      const what = REPORTED[text(n.payload, 'targetType', '')] ?? 'something';
      body = `Someone reported ${what}. Review it within 24 hours.`;
      break;
    }
  }

  const data: PushData = { type: n.type };
  if (n.activity_id) data.activityId = n.activity_id;
  if (n.pod_id) data.podId = n.pod_id;
  const content: PushContent = {
    title: truncate(title, MAX_TITLE),
    body: truncate(body, MAX_BODY),
    data,
  };
  if (subtitle) content.subtitle = subtitle;
  const sender = n.type === 'chat_message' ? readSender(n.payload, avatarUrl) : null;
  if (sender) {
    data.sender = sender;
    content.mutableContent = true;
  }
  return content;
}

/**
 * One message per (notification, valid token). Rows with an unknown type or
 * no tokens produce no jobs; the caller still marks them sent.
 */
export function buildPushJobs(
  notifications: ClaimedNotification[],
  avatarUrl?: (path: string) => string,
): PushJob[] {
  const jobs: PushJob[] = [];
  for (const n of notifications) {
    const content = buildContent(n, avatarUrl);
    if (!content) continue;
    const tokens = new Set((n.tokens ?? []).filter(isExpoPushToken));
    for (const to of tokens) {
      jobs.push({
        outboxId: n.id,
        message: { to, ...content, sound: 'default', channelId: ANDROID_CHANNEL_ID },
      });
    }
  }
  return jobs;
}

export function chunk<T>(items: T[], size = EXPO_MAX_BATCH): T[][] {
  if (size < 1) throw new Error('chunk size must be positive');
  const out: T[][] = [];
  for (let i = 0; i < items.length; i += size) out.push(items.slice(i, i + size));
  return out;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

/**
 * Read Expo's reply to one request. `body` is the parsed JSON; tickets come
 * back in the same order as the messages sent.
 * https://docs.expo.dev/push-notifications/sending-notifications/#push-tickets
 */
export function interpretTickets(messages: ExpoPushMessage[], body: unknown): TicketResult {
  const result: TicketResult = { deadTokens: [], errors: [], failed: false };
  const tickets = isRecord(body) ? body.data : undefined;
  if (!Array.isArray(tickets) || tickets.length !== messages.length) {
    result.failed = true;
    return result;
  }
  tickets.forEach((ticket, i) => {
    const token = messages[i].to;
    if (!isRecord(ticket) || ticket.status === 'ok') return;
    const details = isRecord(ticket.details) ? ticket.details : {};
    if (details.error === 'DeviceNotRegistered') {
      result.deadTokens.push(token);
      return;
    }
    const message = typeof ticket.message === 'string' ? ticket.message : 'Unknown push error';
    const code = typeof details.error === 'string' ? `${details.error}: ` : '';
    result.errors.push({ token, message: `${code}${message}` });
  });
  return result;
}
