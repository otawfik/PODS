import React from 'react';
import { fireEvent, render, screen } from '@testing-library/react-native';
import BackButton from '../src/components/BackButton';

jest.mock('@react-native-async-storage/async-storage', () =>
  jest.requireActual('@react-native-async-storage/async-storage/jest/async-storage-mock'),
);
jest.mock('@expo/vector-icons', () => ({ Ionicons: () => null }));
jest.mock('../src/utils/haptics', () => ({ play: jest.fn() }));

test('is a labelled button', async () => {
  await render(<BackButton onPress={() => {}} />);
  expect(screen.getByRole('button', { name: 'Back' })).toBeTruthy();
});

test('pressing it goes back', async () => {
  const goBack = jest.fn();
  await render(<BackButton onPress={goBack} />);
  await fireEvent.press(screen.getByLabelText('Back'));
  expect(goBack).toHaveBeenCalledTimes(1);
});

test('the tap target is at least 44 points', async () => {
  await render(<BackButton onPress={() => {}} />);
  expect(screen.getByLabelText('Back')).toHaveStyle({ minWidth: 44, minHeight: 44 });
});

test('hugs the leading edge instead of stretching across a column', async () => {
  await render(<BackButton onPress={() => {}} />);
  expect(screen.getByLabelText('Back')).toHaveStyle({ alignSelf: 'flex-start' });
});
