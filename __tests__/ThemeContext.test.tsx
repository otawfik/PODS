import React from 'react';
import { Appearance } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { act, renderHook, waitFor } from '@testing-library/react-native';
import { ThemeProvider, useTheme } from '../src/context/ThemeContext';

jest.mock('@react-native-async-storage/async-storage', () => ({
  __esModule: true,
  default: { getItem: jest.fn(), setItem: jest.fn() },
}));

const wrapper = ({ children }: { children: React.ReactNode }) => (
  <ThemeProvider>{children}</ThemeProvider>
);

describe('ThemeProvider and the phone', () => {
  let setColorScheme: jest.SpyInstance;
  beforeEach(() => {
    setColorScheme = jest.spyOn(Appearance, 'setColorScheme').mockImplementation(() => {});
    jest.mocked(AsyncStorage.getItem).mockResolvedValue(null);
  });
  afterEach(() => setColorScheme.mockRestore());

  // A phone in dark mode otherwise puts a dark keyboard and a white clock on
  // the light app.
  it('tells the phone to use light keyboards and status bar while the app is light', async () => {
    await renderHook(() => useTheme(), { wrapper });
    await waitFor(() => expect(setColorScheme).toHaveBeenLastCalledWith('light'));
  });

  it('switches them with the app', async () => {
    const { result } = await renderHook(() => useTheme(), { wrapper });
    await act(async () => result.current.toggleTheme());
    expect(result.current.isDark).toBe(true);
    expect(setColorScheme).toHaveBeenLastCalledWith('dark');
  });

  it('applies a saved dark choice at launch', async () => {
    jest.mocked(AsyncStorage.getItem).mockResolvedValue('dark');
    await renderHook(() => useTheme(), { wrapper });
    await waitFor(() => expect(setColorScheme).toHaveBeenLastCalledWith('dark'));
  });
});
