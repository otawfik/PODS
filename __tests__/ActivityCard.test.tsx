import React from 'react';
import { fireEvent, render, screen } from '@testing-library/react-native';
import ActivityCard from '../src/components/ActivityCard';
import { Activity } from '../src/types';

jest.mock('@react-native-async-storage/async-storage', () =>
  require('@react-native-async-storage/async-storage/jest/async-storage-mock'),
);

jest.mock('../src/utils/haptics', () => ({ play: jest.fn() }));

const HOUR = 3600_000;
const ME = 'me';

const activity = (over: Partial<Activity> = {}): Activity => ({
  activityId: 'a1',
  podId: 'p1',
  hostId: 'host',
  hostName: 'Alice Host',
  title: 'Library grind',
  category: 'Study',
  tags: [],
  startTime: new Date(Date.now() + HOUR).toISOString(),
  expiresAt: new Date(Date.now() + 3 * HOUR + 30_000).toISOString(),
  maxParticipants: 5,
  currentParticipants: 2,
  participants: ['host', 'other'],
  pendingRequests: [],
  status: 'active',
  visibility: 'pod',
  university: 'Boston University',
  autoApprove: false,
  ...over,
});

const show = async (a: Activity) => {
  const onPress = jest.fn();
  const onRequestJoin = jest.fn();
  await render(
    <ActivityCard
      activity={a}
      currentUserId={ME}
      onPress={onPress}
      onRequestJoin={onRequestJoin}
    />,
  );
  return { onPress, onRequestJoin };
};

describe('ActivityCard', () => {
  it('is one button that includes the activity title, and join does not open it', async () => {
    const { onPress, onRequestJoin } = await show(activity());
    expect(screen.getByRole('button', { name: /Library grind/ })).toBeTruthy();
    await fireEvent.press(screen.getByRole('button', { name: 'Request to Join' }));
    expect(onRequestJoin).toHaveBeenCalledTimes(1);
    expect(onPress).not.toHaveBeenCalled();
  });

  it('lets VoiceOver read the title, host, spots and time, but not the join button inside', async () => {
    await show(activity());
    const card = screen.getByRole('button', { name: /^Library grind, .*hosted by Alice Host, 2 of 5 going/ });
    expect(card.props.accessibilityLabel).not.toMatch(/Request to Join/);
    expect(card.props.accessibilityHint).toBe('Opens details');
  });

  it('says the status in the card label when there is no join button', async () => {
    await show(activity({ participants: ['host', ME] }));
    expect(screen.getByRole('button', { name: /^Library grind, .*Going/ })).toBeTruthy();
  });

  it('offers "Request to Join" as a VoiceOver action on the card', async () => {
    const { onRequestJoin, onPress } = await show(activity());
    const card = screen.getByRole('button', { name: /Library grind/ });
    expect(card.props.accessibilityActions).toEqual(
      expect.arrayContaining([{ name: 'requestJoin', label: 'Request to Join' }]),
    );
    await fireEvent(card, 'accessibilityAction', { nativeEvent: { actionName: 'requestJoin' } });
    expect(onRequestJoin).toHaveBeenCalledTimes(1);
    expect(onPress).not.toHaveBeenCalled();
  });

  it('offers no join action when the person is already going', async () => {
    await show(activity({ participants: ['host', ME] }));
    const card = screen.getByRole('button', { name: /Library grind/ });
    expect(card.props.accessibilityActions ?? []).not.toContainEqual(expect.objectContaining({ name: 'requestJoin' }));
  });

  it('gives the join button a 44-point target and a haptic tap', async () => {
    await show(activity());
    const join = screen.getByRole('button', { name: 'Request to Join' });
    expect(join).toHaveStyle({ minHeight: 44 });
    await fireEvent.press(join);
    expect(jest.requireMock('../src/utils/haptics').play).toHaveBeenCalledWith('tap');
  });

  it('shows the title, host, spots and time left', async () => {
    await show(activity());
    expect(screen.getByText('Library grind')).toBeTruthy();
    expect(screen.getByText('Alice Host · 2/5 going · ends in 3h 0m')).toBeTruthy();
  });

  it('uses fixed-width digits for the spots and time, so they do not jitter', async () => {
    await show(activity());
    expect(screen.getByText('Alice Host · 2/5 going · ends in 3h 0m')).toHaveStyle({ fontVariant: ['tabular-nums'] });
  });

  it('shows the pinned place when the activity has a location', async () => {
    await show(
      activity({
        location: { name: 'Mugar Library', address: null, latitude: 42.351, longitude: -71.108 },
      }),
    );
    expect(screen.getByText('Mugar Library')).toBeTruthy();
  });

  it('offers "Request to Join" to someone who is not in yet', async () => {
    const { onRequestJoin, onPress } = await show(activity());
    await fireEvent.press(screen.getByText('Request to Join'));
    expect(onRequestJoin).toHaveBeenCalledTimes(1);
    await fireEvent.press(screen.getByText('Library grind'));
    expect(onPress).toHaveBeenCalledTimes(1);
  });

  it.each([
    ['a participant', { participants: ['host', ME] }, 'Going ✓'],
    ['someone waiting for approval', { pendingRequests: [ME] }, 'Request pending'],
    ['a full activity', { currentParticipants: 5 }, 'Full'],
    ['an expired activity', { status: 'expired' as const }, 'Ended'],
  ])('shows a status instead of the button for %s', async (_name, over, label) => {
    await show(activity(over));
    expect(screen.getByText(label)).toBeTruthy();
    expect(screen.queryByText('Request to Join')).toBeNull();
  });

  it('treats an activity past its deadline as expired even if the server has not caught up', async () => {
    await show(activity({ expiresAt: new Date(Date.now() - 60_000).toISOString() }));
    // The status says it ended, and the details line drops the countdown.
    expect(screen.getByText('Ended')).toBeTruthy();
    expect(screen.queryByText(/ends in/)).toBeNull();
    expect(screen.queryByText('Request to Join')).toBeNull();
  });

  it('prefers "Going" over "Full" for a participant of a full activity', async () => {
    await show(activity({ participants: ['host', ME], currentParticipants: 5 }));
    expect(screen.getByText('Going ✓')).toBeTruthy();
    expect(screen.queryByText('Full')).toBeNull();
  });

  it('shows the host a hosting note instead of a join button or status', async () => {
    await show(activity({ hostId: ME, participants: [ME] }));
    expect(screen.getByText('You’re hosting')).toBeTruthy();
    for (const label of ['Request to Join', 'Going ✓', 'Request pending', 'Full']) {
      expect(screen.queryByText(label)).toBeNull();
    }
  });
});
