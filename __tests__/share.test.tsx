import React from 'react';
import { Share } from 'react-native';
import { fireEvent, render, screen } from '@testing-library/react-native';
import PodInvite from '../src/components/PodInvite';
import { getPod, joinPodWithCode } from '../src/services/pods';
import { getPodInvite } from '../src/services/share';
import { pathFromUrl } from '../src/navigation/linking';
import { Activity, Pod } from '../src/types';
import { planLink, podLink, sharePlan, sharePod } from '../src/utils/share';

jest.mock('@react-native-async-storage/async-storage', () =>
  require('@react-native-async-storage/async-storage/jest/async-storage-mock'),
);
jest.mock('@expo/vector-icons', () => ({ Ionicons: () => null }));
jest.mock('expo-notifications', () => ({}));
jest.mock('expo-device', () => ({ isDevice: true }));
jest.mock('../src/utils/haptics', () => ({ play: jest.fn(), tap: jest.fn(), success: jest.fn() }));
jest.mock('../src/services/supabase', () => ({ supabase: {}, check: jest.fn() }));
jest.mock('../src/services/pods', () => ({ getPod: jest.fn(), joinPodWithCode: jest.fn() }));
jest.mock('../src/services/share', () => ({ getPodInvite: jest.fn() }));

const PLAN = '11111111-1111-4111-8111-111111111111';
const POD = '22222222-2222-4222-8222-222222222222';
const pod = { podId: POD, name: 'Run club', visibility: 'public', inviteCode: 'ABC234' } as Pod;
const plan = {
  activityId: PLAN, podId: POD, title: '3v3 tonight', visibility: 'university',
  startTime: new Date(2027, 0, 21, 19, 0).toISOString(),
} as Activity;

describe('links', () => {
  it('carry an invite code only for a private pod, after the #', () => {
    expect(planLink(PLAN)).toBe(`https://podsapp.app/plan/?i=${PLAN}`);
    expect(podLink(pod)).toBe(`https://podsapp.app/pod/?i=${POD}`);
    // The part after # is never sent to the website.
    expect(podLink({ ...pod, visibility: 'private' })).toBe(`https://podsapp.app/pod/?i=${POD}#ABC234`);
  });

  it('open the right screen in the app', () => {
    expect(pathFromUrl(planLink(PLAN))).toBe(`activity/${PLAN}`);
    expect(pathFromUrl(podLink(pod))).toBe(`pod/${POD}`);
    expect(pathFromUrl(podLink({ ...pod, visibility: 'private' }))).toBe(`pod/${POD}?code=ABC234`);
    expect(pathFromUrl(`https://podsapp.app/plan?i=${PLAN}&utm_source=x`)).toBe(`activity/${PLAN}`);
  });

  it.each([
    `https://evil.example/plan/?i=${PLAN}`,
    `https://podsapp.app.evil.example/plan/?i=${PLAN}`,
    'https://podsapp.app/plan/?i=../../etc',
    'https://podsapp.app/privacy/',
    `http://podsapp.app/plan/?i=${PLAN}`,
  ])('ignore %s', (url) => expect(pathFromUrl(url)).toBeNull());

  it('drop an invite code that is not one', () => {
    expect(pathFromUrl(`https://podsapp.app/pod/?i=${POD}#<script>`)).toBe(`pod/${POD}`);
  });
});

describe('sharing', () => {
  let share: jest.SpyInstance;
  beforeEach(() => {
    jest.clearAllMocks();
    share = jest.spyOn(Share, 'share').mockResolvedValue({ action: 'sharedAction', activityType: undefined });
  });
  const sent = () => share.mock.calls[0][0] as { message: string; url: string };

  it('a campus-wide plan shares its own link, title and time', async () => {
    await sharePlan(plan);
    expect(sent().url).toBe(planLink(PLAN));
    expect(sent().message).toMatch(/^3v3 tonight, Thu, Jan 21 at 7:00\sPM/);
    expect(getPod).not.toHaveBeenCalled();
  });

  it('a pod-only plan shares the pod, since only members can open the plan', async () => {
    jest.mocked(getPod).mockResolvedValue({ ...pod, visibility: 'private' });
    await sharePlan({ ...plan, visibility: 'pod' });
    expect(sent().url).toBe(`https://podsapp.app/pod/?i=${POD}#ABC234`);
    expect(sent().message).toMatch(/3v3 tonight.*Run club/);
  });

  it('a pod shares its name', async () => {
    await sharePod(pod);
    expect(sent()).toEqual({ message: 'Join Run club on Pods', url: podLink(pod) });
  });
});

describe('PodInvite', () => {
  const onJoined = jest.fn();
  const invite = <PodInvite podId={POD} code="ABC234" onJoined={onJoined} onClose={() => {}} />;
  beforeEach(() => jest.clearAllMocks());

  it('shows which pod it is, and joins with the code', async () => {
    jest.mocked(getPodInvite).mockResolvedValue({ name: 'Secret run club', description: 'Early runs', members: 7 });
    jest.mocked(joinPodWithCode).mockResolvedValue(POD);
    await render(invite);
    expect(await screen.findByText('Secret run club')).toBeTruthy();
    await fireEvent.press(screen.getByRole('button', { name: 'Join pod' }));
    expect(joinPodWithCode).toHaveBeenCalledWith('ABC234', '');
    expect(onJoined).toHaveBeenCalled();
  });

  it('says so when the link no longer works', async () => {
    jest.mocked(getPodInvite).mockResolvedValue(null);
    await render(invite);
    expect(await screen.findByText(/no longer works/)).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Join pod' })).toBeNull();
  });

  it('lets you try again when it cannot load, and shows why joining failed', async () => {
    jest.spyOn(console, 'warn').mockImplementation(() => {});
    jest.mocked(getPodInvite).mockRejectedValueOnce(new Error('offline'));
    jest.mocked(getPodInvite).mockResolvedValue({ name: 'Secret run club', description: '', members: 1 });
    await render(invite);
    await fireEvent.press(await screen.findByRole('button', { name: 'Try again' }));
    jest.mocked(joinPodWithCode).mockRejectedValue(new Error('This pod is full'));
    await fireEvent.press(await screen.findByRole('button', { name: 'Join pod' }));
    expect(await screen.findByText('This pod is full')).toBeTruthy();
    expect(onJoined).not.toHaveBeenCalled();
  });
});
