import React from 'react';
import { Alert } from 'react-native';
import { fireEvent, render, screen } from '@testing-library/react-native';
import CreatePodScreen from '../src/screens/pods/CreatePodScreen';
import CreateActivityScreen from '../src/screens/discover/CreateActivityScreen';
import { createPod } from '../src/services/pods';
import { createActivity } from '../src/services/activities';

jest.mock('@react-native-async-storage/async-storage', () =>
  require('@react-native-async-storage/async-storage/jest/async-storage-mock'),
);
jest.mock('@expo/vector-icons', () => ({ Ionicons: () => null }));
jest.mock('../src/utils/haptics', () => ({ success: jest.fn(), tap: jest.fn(), play: jest.fn() }));
jest.mock('../src/components/LocationPicker', () => () => null);
jest.mock('../src/services/pods', () => ({ createPod: jest.fn() }));
jest.mock('../src/services/activities', () => ({ createActivity: jest.fn() }));
jest.mock('../src/context/AuthContext', () => ({
  useAuth: () => ({ userProfile: { uid: 'me', displayName: 'Me' }, refreshProfile: jest.fn() }),
}));

jest.setTimeout(30_000);
const alertSpy = jest.spyOn(Alert, 'alert');
const navigation = { goBack: jest.fn(), replace: jest.fn() };
const OFFLINE = "You're offline. Check your connection and try again.";

beforeEach(() => jest.clearAllMocks());

describe('Create pod', () => {
  beforeEach(async () => {
    await render(<CreatePodScreen navigation={navigation as never} />);
  });

  it('shows the missing name and description under their fields', async () => {
    await fireEvent.press(screen.getByRole('button', { name: 'Create' }));
    expect(screen.getByRole('alert', { name: 'Give your pod a name.' })).toBeTruthy();
    expect(screen.getByRole('alert', { name: 'Add a short description.' })).toBeTruthy();
    expect(createPod).not.toHaveBeenCalled();
    expect(alertSpy).not.toHaveBeenCalled();
  });

  it('clears the name error when the name is typed', async () => {
    await fireEvent.press(screen.getByRole('button', { name: 'Create' }));
    await fireEvent.changeText(screen.getByLabelText('Pod Name'), 'Hoops');
    expect(screen.queryByRole('alert', { name: 'Give your pod a name.' })).toBeNull();
  });

  it('says in plain words when the pod could not be created', async () => {
    jest.mocked(createPod).mockRejectedValue(new Error('Network request failed'));
    await fireEvent.changeText(screen.getByLabelText('Pod Name'), 'Hoops');
    await fireEvent.changeText(screen.getByLabelText('Description'), 'Pickup games');
    await fireEvent.press(screen.getByRole('button', { name: 'Create' }));
    expect(await screen.findByRole('alert', { name: `Couldn't create your pod. ${OFFLINE}` })).toBeTruthy();
    expect(alertSpy).not.toHaveBeenCalled();
  });
});

describe('Create activity', () => {
  const show = (podId?: string) =>
    render(<CreateActivityScreen navigation={navigation as never} route={{ params: podId ? { podId } : undefined } as never} />);

  it('shows the missing title under the field', async () => {
    await show('p1');
    await fireEvent.press(screen.getByRole('button', { name: 'Post' }));
    expect(screen.getByRole('alert', { name: 'Give your activity a title.' })).toBeTruthy();
    expect(createActivity).not.toHaveBeenCalled();
    expect(alertSpy).not.toHaveBeenCalled();
  });

  it('explains how to post when no pod was chosen', async () => {
    await show();
    await fireEvent.changeText(screen.getByLabelText('Activity Title'), 'Library grind');
    await fireEvent.press(screen.getByRole('button', { name: 'Post' }));
    expect(screen.getByRole('alert', { name: 'Open a pod first, then post an activity from there.' })).toBeTruthy();
    expect(createActivity).not.toHaveBeenCalled();
  });

  it('says in plain words when the activity could not be posted', async () => {
    jest.mocked(createActivity).mockRejectedValue(new Error('Network request failed'));
    await show('p1');
    await fireEvent.changeText(screen.getByLabelText('Activity Title'), 'Library grind');
    await fireEvent.press(screen.getByRole('button', { name: 'Post' }));
    expect(await screen.findByRole('alert', { name: `Couldn't post your activity. ${OFFLINE}` })).toBeTruthy();
    expect(alertSpy).not.toHaveBeenCalled();
  });
});
