import React from 'react';
import { fireEvent, render, screen } from '@testing-library/react-native';
import PodCard from '../src/components/PodCard';
import { PodBannerColors } from '../src/constants/colors';
import { Pod } from '../src/types';

jest.mock('@react-native-async-storage/async-storage', () =>
  require('@react-native-async-storage/async-storage/jest/async-storage-mock'),
);
jest.mock('@expo/vector-icons', () => ({ Ionicons: () => null }));
jest.mock('../src/utils/haptics', () => ({ play: jest.fn() }));

const pod: Pod = {
  podId: 'p1',
  name: 'Pickup Hoops',
  description: 'Weeknight runs at FitRec',
  category: 'Sports',
  createdBy: 'u1',
  createdAt: new Date().toISOString(),
  memberCount: 12,
  visibility: 'public',
  members: ['u1'],
  admins: ['u1'],
  bannerPattern: 'plain',
  bannerColor: PodBannerColors[0],
  inviteCode: 'HOOPS1',
};

const show = async (props: Partial<React.ComponentProps<typeof PodCard>> = {}) => {
  const onPress = jest.fn();
  const onJoin = jest.fn();
  await render(<PodCard pod={pod} onPress={onPress} onJoin={onJoin} {...props} />);
  return { onPress, onJoin };
};

describe('PodCard', () => {
  it('joining from the Join Pod button does not open the pod', async () => {
    const { onPress, onJoin } = await show();
    await fireEvent.press(screen.getByRole('button', { name: 'Join Pickup Hoops' }));
    expect(onJoin).toHaveBeenCalledTimes(1);
    expect(onPress).not.toHaveBeenCalled();
  });

  it('offers "Join Pod" as a VoiceOver action on the card', async () => {
    const { onPress, onJoin } = await show();
    const card = screen.getByRole('button', { name: 'Pickup Hoops, Sports, 12 members' });
    expect(card.props.accessibilityHint).toBe('Opens the pod');
    expect(card.props.accessibilityActions).toEqual(
      expect.arrayContaining([{ name: 'join', label: 'Join Pod' }]),
    );
    await fireEvent(card, 'accessibilityAction', { nativeEvent: { actionName: 'join' } });
    expect(onJoin).toHaveBeenCalledTimes(1);
    expect(onPress).not.toHaveBeenCalled();
  });

  it('offers no join action to a member', async () => {
    await show({ isMember: true });
    const card = screen.getByRole('button', { name: /Pickup Hoops/ });
    expect(card.props.accessibilityActions ?? []).not.toContainEqual(expect.objectContaining({ name: 'join' }));
  });
});
