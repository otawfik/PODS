import React from 'react';
import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import CategoryChip from '../src/components/CategoryChip';
import { ThemeProvider } from '../src/context/ThemeContext';
import { darkTheme } from '../src/constants/colors';

jest.mock('@react-native-async-storage/async-storage', () =>
  require('@react-native-async-storage/async-storage/jest/async-storage-mock'),
);

describe('CategoryChip', () => {
  it('renders its label', async () => {
    await render(<CategoryChip label="Study" />);
    expect(screen.getByText('Study')).toBeTruthy();
  });

  it('calls onPress when tapped', async () => {
    const onPress = jest.fn();
    await render(<CategoryChip label="Gym" onPress={onPress} />);
    fireEvent.press(screen.getByText('Gym'));
    expect(onPress).toHaveBeenCalledTimes(1);
  });

  it('a selected chip on the accent color uses onPrimary text, so it stays readable in dark mode', async () => {
    await AsyncStorage.setItem('@pods_theme', 'dark');
    await render(
      <ThemeProvider>
        <CategoryChip label="All" selected onPress={() => {}} />
      </ThemeProvider>,
    );
    await waitFor(() => expect(screen.getByText('All')).toHaveStyle({ color: darkTheme.onPrimary }));
  });
});
