/**
 * An activity chat locks when the activity expires and is gone 24 hours
 * later. The server deletes the messages on the same schedule
 * (purge_expired_chats in supabase/migrations).
 */
export const CHAT_GRACE_MS = 24 * 60 * 60 * 1000;

/** True once a chat is past its 24 hours of read-only time. */
export function isChatGone(expiresAt: string, now: number = Date.now()): boolean {
  return new Date(expiresAt).getTime() + CHAT_GRACE_MS <= now;
}
