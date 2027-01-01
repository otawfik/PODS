import React from 'react';
import { Alert } from 'react-native';
import { fireEvent, render, screen } from '@testing-library/react-native';
import CreatePodScreen from '../src/screens/pods/CreatePodScreen';
import CreateActivityScreen from '../src/screens/discover/CreateActivityScreen';
import { createPod } from '../src/services/pods';
import { createActivity, setActivityRepeat } from '../src/services/activities';

jest.mock('@react-native-async-storage/async-storage', () =>
  require('@react-native-async-storage/async-storage/jest/async-storage-mock'),
);
jest.mock('@expo/vector-icons', () => ({ Ionicons: () => null }));
jest.mock('../src/utils/haptics', () => ({ success: jest.fn(), tap: jest.fn(), play: jest.fn() }));
jest.mock('../src/components/LocationPicker', () => () => null);
jest.mock('@react-native-community/datetimepicker', () => {
  const { View } = jest.requireActual('react-native');
  return { __esModule: true, default: View, DateTimePickerAndroid: { open: jest.fn() } };
});
jest.mock('../src/services/pods', () => ({ createPod: jest.fn() }));
jest.mock('../src/services/activities', () => ({ createActivity: jest.fn(), setActivityRepeat: jest.fn() }));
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

  describe('repeating', () => {
    const post = async () => {
      await show('p1');
      await fireEvent.changeText(screen.getByLabelText('Activity Title'), 'Sunday 5k');
      await fireEvent(screen.getByLabelText('Repeat every week'), 'valueChange', true);
      await fireEvent.press(screen.getByRole('button', { name: 'Post' }));
    };
    beforeEach(() => jest.mocked(createActivity).mockResolvedValue('a1'));

    it('posts once by default', async () => {
      await show('p1');
      await fireEvent.changeText(screen.getByLabelText('Activity Title'), 'Sunday 5k');
      await fireEvent.press(screen.getByRole('button', { name: 'Post' }));
      expect(createActivity).toHaveBeenCalled();
      expect(setActivityRepeat).not.toHaveBeenCalled();
    });

    it('repeats every week when switched on', async () => {
      await post();
      expect(setActivityRepeat).toHaveBeenCalledWith('a1', true);
      expect(navigation.goBack).toHaveBeenCalled();
    });

    it('never posts twice when only the repeat fails: it says where to turn it on', async () => {
      jest.spyOn(console, 'warn').mockImplementation(() => {});
      jest.mocked(setActivityRepeat).mockRejectedValueOnce(new Error('Network request failed'));
      await post();
      expect(navigation.goBack).toHaveBeenCalled();
      expect(alertSpy).toHaveBeenCalledWith('Posted, but not repeating yet', expect.stringMatching(/Open the activity/));
    });
  });

  describe('when it happens', () => {
    const NOW = new Date(2027, 0, 14, 16, 43);
    const picker = () => screen.getByLabelText('Starts');
    const pick = (date: Date) => fireEvent(picker(), 'valueChange', { nativeEvent: {} }, date);
    const post = async () => {
      await fireEvent.changeText(screen.getByLabelText('Activity Title'), 'Library grind');
      await fireEvent.press(screen.getByRole('button', { name: 'Post' }));
    };
    const posted = () => jest.mocked(createActivity).mock.calls[0][0];

    beforeEach(async () => {
      jest.useFakeTimers({ now: NOW, doNotFake: ['setTimeout', 'setImmediate', 'queueMicrotask', 'nextTick'] });
      jest.mocked(createActivity).mockResolvedValue('a1');
      await show('p1');
    });
    afterEach(() => jest.useRealTimers());

    it('starts on a half hour, at least an hour from now', async () => {
      expect(picker().props.value).toEqual(new Date(2027, 0, 14, 18, 0));
      await post();
      expect(posted().startTime).toBe(new Date(2027, 0, 14, 18, 0).toISOString());
    });

    it('posts the day and time that were picked, and ends after the duration', async () => {
      await pick(new Date(2027, 0, 21, 19, 0));
      await fireEvent.press(screen.getByLabelText('Increase Duration (hours)'));
      expect(screen.getByText('Ends 10:00 PM')).toBeTruthy();
      await post();
      expect(posted().startTime).toBe(new Date(2027, 0, 21, 19, 0).toISOString());
      expect(posted().expiresAt).toBe(new Date(2027, 0, 21, 22, 0).toISOString());
    });

    it('asks for another time if it passed while the form was open', async () => {
      await pick(new Date(2027, 0, 14, 17, 0));
      jest.setSystemTime(new Date(2027, 0, 14, 17, 20));
      await post();
      expect(screen.getByRole('alert', { name: 'That time has passed. Pick a later one.' })).toBeTruthy();
      expect(createActivity).not.toHaveBeenCalled();
    });
  });
});
