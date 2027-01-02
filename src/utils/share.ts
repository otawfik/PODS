import { Platform, Share } from 'react-native';
import { getPod } from '../services/pods';
import { Activity, Pod } from '../types';

// Links people can send to anyone. On an iPhone with Pods they open the app
// (src/navigation/linking.ts); everywhere else, a page on podsapp.app (site/).

export const SHARE_HOST = 'https://podsapp.app';

export const planLink = (activityId: string): string => `${SHARE_HOST}/plan/?i=${activityId}`;

/** A private pod's link lets people in, so it carries the invite code. */
export const podLink = (pod: Pick<Pod, 'podId' | 'visibility' | 'inviteCode'>): string =>
  `${SHARE_HOST}/pod/?i=${pod.podId}` +
  // After the #, so it is never sent to the website or kept in its logs.
  (pod.visibility === 'private' && pod.inviteCode ? `#${pod.inviteCode}` : '');

const open = (message: string, url: string) =>
  // Android ignores `url`, so there it goes in the text.
  Share.share(Platform.OS === 'ios' ? { message, url } : { message: `${message}\n${url}` });

const when = (iso: string): string => {
  const d = new Date(iso);
  const day = d.toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' });
  return `${day} at ${d.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' })}`;
};

export async function sharePod(pod: Pod): Promise<void> {
  await open(`Join ${pod.name} on Pods`, podLink(pod));
}

/** Only members can open a pod-only plan, so that one shares its pod. */
export async function sharePlan(plan: Activity): Promise<void> {
  const text = `${plan.title}, ${when(plan.startTime)}`;
  if (plan.visibility === 'university') {
    await open(text, planLink(plan.activityId));
    return;
  }
  const pod = await getPod(plan.podId);
  if (!pod) throw new Error('This pod is no longer available.');
  await open(`${text}. Join ${pod.name} on Pods to come along`, podLink(pod));
}
