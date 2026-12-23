import React from 'react';
import { AccessibilityInfo, StyleSheet } from 'react-native';
import { act, fireEvent, render, screen } from '@testing-library/react-native';
import PressableScale from '../src/components/PressableScale';
import { Text } from '../src/components/Typography';
import { play } from '../src/utils/haptics';

jest.mock('../src/utils/haptics', () => ({ play: jest.fn(() => Promise.resolve()) }));

beforeEach(() => {
  jest.clearAllMocks();
  jest.spyOn(AccessibilityInfo, 'isReduceMotionEnabled').mockResolvedValue(false);
});

async function renderButton(props: Partial<React.ComponentProps<typeof PressableScale>> = {}) {
  const onPress = jest.fn();
  await render(
    <PressableScale onPress={onPress} {...props}>
      <Text>Join</Text>
    </PressableScale>,
  );
  await act(async () => {}); // let the Reduce Motion check settle
  return onPress;
}

const styleOf = () => StyleSheet.flatten(screen.getByRole('button').props.style);

test('pressing calls onPress', async () => {
  const onPress = await renderButton();
  await fireEvent.press(screen.getByRole('button'));
  expect(onPress).toHaveBeenCalledTimes(1);
});

test('plays the haptic it is given, and none by default', async () => {
  await renderButton({ haptic: 'tap' });
  await fireEvent.press(screen.getByRole('button'));
  expect(play).toHaveBeenCalledWith('tap');

  jest.clearAllMocks();
  await screen.unmount();
  await renderButton();
  await fireEvent.press(screen.getByRole('button'));
  expect(play).not.toHaveBeenCalled();
});

test('disabled does nothing', async () => {
  const onPress = await renderButton({ disabled: true, haptic: 'tap' });
  await fireEvent.press(screen.getByRole('button'));
  expect(onPress).not.toHaveBeenCalled();
  expect(play).not.toHaveBeenCalled();
});

test('shrinks to 0.97 while held, with a 120 ms ease-out transition', async () => {
  await renderButton();
  expect(styleOf()).toMatchObject({ transitionProperty: 'transform', transitionDuration: '120ms' });
  await fireEvent(screen.getByRole('button'), 'pressIn');
  expect(styleOf().transform).toEqual([{ scale: 0.97 }]);
  await fireEvent(screen.getByRole('button'), 'pressOut');
  expect(styleOf().transform).toEqual([{ scale: 1 }]);
});

test('reduce motion dims instead of shrinking, and still presses', async () => {
  jest.spyOn(AccessibilityInfo, 'isReduceMotionEnabled').mockResolvedValue(true);
  const onPress = await renderButton();
  await fireEvent(screen.getByRole('button'), 'pressIn');
  expect(styleOf().transform).toEqual([{ scale: 1 }]);
  expect(styleOf().opacity).toBeLessThan(1);
  await fireEvent.press(screen.getByRole('button'));
  expect(onPress).toHaveBeenCalledTimes(1);
});

test('passes accessibilityLabel through', async () => {
  await renderButton({ accessibilityLabel: 'Join Library grind' });
  expect(screen.getByLabelText('Join Library grind')).toBeTruthy();
});

test('still works when the platform gives no Reduce Motion answer', async () => {
  // jest.resetAllMocks() in a screen test leaves the RN mock returning undefined.
  jest.spyOn(AccessibilityInfo, 'isReduceMotionEnabled').mockReturnValue(undefined as never);
  jest.spyOn(AccessibilityInfo, 'addEventListener').mockReturnValue(undefined as never);
  const onPress = await renderButton();
  await fireEvent.press(screen.getByRole('button'));
  expect(onPress).toHaveBeenCalledTimes(1);
  await screen.unmount();
});
