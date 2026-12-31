import React from 'react';
import { Alert } from 'react-native';
import { fireEvent, render, screen } from '@testing-library/react-native';
import ProfileScreen from '../src/screens/profile/ProfileScreen';

jest.mock('@react-native-async-storage/async-storage', () =>
  require('@react-native-async-storage/async-storage/jest/async-storage-mock'),
);
jest.mock('@expo/vector-icons', () => ({ Ionicons: () => null }));
jest.mock('react-native-safe-area-context', () => ({
  SafeAreaView: jest.requireActual('react-native').View,
}));
jest.mock('../src/components/BlockedUsersSection', () => () => null);
jest.mock('../src/services/auth', () => ({ logoutUser: jest.fn(), updateUserProfile: jest.fn() }));
jest.mock('../src/services/photos', () => ({ photoUrl: (_kind: string, path: string) => `https://cdn/${path}` }));
jest.mock('../src/context/AuthContext', () => ({
  useAuth: () => ({
    userProfile: { uid: 'me', displayName: 'Me Myself', email: 'me@bu.edu', university: 'Boston University', interests: [], podsJoined: [], commendations: 0, postsCount: 0 },
    refreshProfile: jest.fn(),
  }),
}));

jest.setTimeout(30_000);

test('logging out asks a question that names the action', async () => {
  const alert = jest.spyOn(Alert, 'alert').mockImplementation(() => {});
  await render(<ProfileScreen navigation={{ navigate: jest.fn() } as never} />);
  await fireEvent.press(screen.getByRole('button', { name: 'Log out' }));
  const [title, message, buttons] = alert.mock.calls[0];
  expect(title).toBe('Log out of Pods?');
  expect(message).toMatch(/email/i);
  expect((buttons ?? []).map((b) => b.text)).toEqual(['Cancel', 'Log Out']);
});
