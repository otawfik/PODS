import React from 'react';
import { Alert } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import AvatarInitials from '../src/components/AvatarInitials';
import BannerArt from '../src/components/BannerArt';
import EditPodScreen from '../src/screens/pods/EditPodScreen';
import EditProfileScreen from '../src/screens/profile/EditProfileScreen';
import { updateUserProfile } from '../src/services/auth';
import { pickPhoto, removePhoto, uploadPhoto } from '../src/services/photos';
import { getPod, updatePod } from '../src/services/pods';

jest.mock('@react-native-async-storage/async-storage', () =>
  require('@react-native-async-storage/async-storage/jest/async-storage-mock'),
);
jest.mock('@expo/vector-icons', () => ({ Ionicons: () => null }));
jest.mock('react-native-safe-area-context', () => ({
  SafeAreaView: jest.requireActual('react-native').View,
}));
jest.mock('../src/services/auth', () => ({ updateUserProfile: jest.fn() }));
jest.mock('../src/services/pods', () => ({ getPod: jest.fn(), updatePod: jest.fn() }));
jest.mock('../src/services/photos', () => ({
  BANNER_RATIO: 16 / 9,
  photoUrl: (kind: string, path: string) => `https://cdn/${kind}/${path}`,
  pickPhoto: jest.fn(),
  uploadPhoto: jest.fn(),
  removePhoto: jest.fn(),
}));
const mockUser = {
  uid: 'me',
  displayName: 'Maya Lin',
  email: 'm@bu.edu',
  university: 'Boston University',
  major: 'Biology',
  interests: ['Coffee'],
  joinDate: '2026-12-01',
  podsJoined: [],
  commendations: 0,
  postsCount: 0,
  profilePhoto: undefined as string | undefined,
};
const mockRefresh = jest.fn();
jest.mock('../src/context/AuthContext', () => ({
  useAuth: () => ({ userProfile: mockUser, refreshProfile: mockRefresh }),
}));

const pod = {
  podId: 'p1',
  name: 'Runners',
  description: 'Easy miles',
  category: 'Sports',
  admins: ['me'],
  members: ['me'],
  bannerColor: '#1F2A44',
  bannerPattern: 'plain',
};
const picked = { uri: 'file:///a.jpg', width: 1600, height: 1600 };
const nav = { goBack: jest.fn() };

/** Answers the "photos are checked first" question. */
const answer = (label: string) =>
  jest.spyOn(Alert, 'alert').mockImplementation((_t, _m, buttons) => {
    buttons?.find((b) => b.text === label)?.onPress?.();
  });

beforeEach(async () => {
  jest.clearAllMocks();
  mockUser.profilePhoto = undefined;
  await AsyncStorage.clear();
  (getPod as jest.Mock).mockResolvedValue(pod);
  (pickPhoto as jest.Mock).mockResolvedValue(picked);
  (uploadPhoto as jest.Mock).mockResolvedValue(undefined);
});

const editProfile = () => render(<EditProfileScreen navigation={nav as never} />);
const editPod = async () => {
  await render(
    <EditPodScreen navigation={nav as never} route={{ params: { podId: 'p1' } } as never} />,
  );
  await screen.findByText('Edit pod');
};

describe('drawing people and banners', () => {
  it('shows a photo, and initials if it cannot load', async () => {
    await render(<AvatarInitials name="Maya Lin" person={{ profilePhoto: 'me/a.jpg' }} />);
    const photo = screen.getByTestId('avatar-photo');
    expect(photo.props.source).toEqual({ uri: 'https://cdn/avatar/me/a.jpg' });
    await fireEvent(photo, 'error');
    expect(screen.queryByTestId('avatar-photo')).toBeNull();
    expect(screen.getByText('ML')).toBeTruthy();
  });

  it('keeps the color and pattern under a banner photo', async () => {
    await render(<BannerArt color="#4F6B47" pattern="dots" photo="p1/b.jpg" />);
    expect(screen.getByTestId('pattern-dots')).toBeTruthy();
    await fireEvent(screen.getByTestId('banner-photo'), 'error');
    expect(screen.queryByTestId('banner-photo')).toBeNull();
  });
});

describe('profile photo', () => {
  it('asks before the first photo is checked, and only once', async () => {
    const alert = answer('Agree');
    await editProfile();
    await fireEvent.press(screen.getByText('Add a photo'));
    await waitFor(() => expect(uploadPhoto).toHaveBeenCalledWith(picked, { kind: 'avatar' }));
    expect(alert.mock.calls[0][1]).toMatch(/Claude, an AI service from Anthropic/);
    expect(mockRefresh).toHaveBeenCalled();
    await fireEvent.press(await screen.findByText('Add a photo'));
    await waitFor(() => expect(uploadPhoto).toHaveBeenCalledTimes(2));
    expect(alert).toHaveBeenCalledTimes(1);
  });

  it('"Not Now" sends nothing and asks again next time', async () => {
    const alert = answer('Not Now');
    await editProfile();
    await fireEvent.press(screen.getByText('Add a photo'));
    await waitFor(() => expect(alert).toHaveBeenCalledTimes(1));
    await fireEvent.press(await screen.findByText('Add a photo'));
    await waitFor(() => expect(alert).toHaveBeenCalledTimes(2));
    expect(pickPhoto).not.toHaveBeenCalled();
  });

  it('says why a photo was turned away', async () => {
    answer('Agree');
    (uploadPhoto as jest.Mock).mockRejectedValue(new Error('That photo isn’t allowed on Pods.'));
    await editProfile();
    await fireEvent.press(screen.getByText('Add a photo'));
    expect(await screen.findByText('That photo isn’t allowed on Pods.')).toBeTruthy();
    expect(screen.getByText('Add a photo')).toBeTruthy();
  });

  it('can be removed', async () => {
    mockUser.profilePhoto = 'me/a.jpg';
    await editProfile();
    await fireEvent.press(screen.getByText('Remove'));
    await waitFor(() => expect(removePhoto).toHaveBeenCalledWith('avatar', undefined));
  });
});

describe('edit profile', () => {
  it('saves everything that was chosen', async () => {
    await editProfile();
    const year = new Date().getFullYear() + 1;
    await fireEvent.press(screen.getByLabelText('Moss cover'));
    await fireEvent.press(screen.getByLabelText('Teal initials'));
    await fireEvent.press(screen.getByText(String(year)));
    await fireEvent.press(screen.getByText('she/her'));
    await fireEvent.press(screen.getByLabelText('Save'));
    await waitFor(() => expect(nav.goBack).toHaveBeenCalled());
    expect(updateUserProfile).toHaveBeenCalledWith('me', {
      displayName: 'Maya Lin',
      pronouns: 'she/her',
      major: 'Biology',
      classYear: year,
      bio: '',
      interests: ['Coffee'],
      avatarColor: '#2C6E6F',
      coverColor: '#4F6B47',
    });
  });

  it('needs a name, and says so by the field', async () => {
    await editProfile();
    await fireEvent.changeText(screen.getByLabelText('Name'), '  ');
    await fireEvent.press(screen.getByLabelText('Save'));
    expect(screen.getByText('Add your name.')).toBeTruthy();
    expect(updateUserProfile).not.toHaveBeenCalled();
  });

  it('stays open with the reason when saving fails', async () => {
    (updateUserProfile as jest.Mock).mockRejectedValueOnce(
      new Error('That bio contains language that isn’t allowed on Pods.'),
    );
    await editProfile();
    await fireEvent.press(screen.getByLabelText('Save'));
    expect(await screen.findByText(/That bio contains language/)).toBeTruthy();
    expect(nav.goBack).not.toHaveBeenCalled();
  });
});

describe('edit pod', () => {
  it('saves a new color and pattern', async () => {
    await editPod();
    await fireEvent.press(screen.getByLabelText('Plum banner'));
    await fireEvent.press(screen.getByLabelText('Doodles pattern'));
    await fireEvent.press(screen.getByLabelText('Save'));
    await waitFor(() => expect(nav.goBack).toHaveBeenCalled());
    expect(updatePod).toHaveBeenCalledWith(
      'p1',
      'me',
      expect.objectContaining({ bannerColor: '#6E4A7E', bannerPattern: 'doodles' }),
    );
  });

  it('lets you position a banner photo before it is sent', async () => {
    answer('Agree');
    await editPod();
    await fireEvent.press(screen.getByText('Add a photo'));
    await fireEvent.press(await screen.findByText('Use Photo'));
    await waitFor(() => expect(uploadPhoto).toHaveBeenCalled());
    const [photo, target] = (uploadPhoto as jest.Mock).mock.calls[0];
    expect(photo).toBe(picked);
    expect(target).toMatchObject({ kind: 'banner', podId: 'p1' });
    // Untouched, it takes the middle of the photo.
    expect(target.crop.width / target.crop.height).toBeCloseTo(16 / 9, 1);
    expect(target.crop.originY).toBeGreaterThan(300);
  });

  it('keeps edits you haven’t saved when a photo changes', async () => {
    answer('Agree');
    await editPod();
    await fireEvent.changeText(screen.getByLabelText('Name'), 'Night Runners');
    await fireEvent.press(screen.getByText('Add a photo'));
    await fireEvent.press(await screen.findByText('Use Photo'));
    await waitFor(() => expect(getPod).toHaveBeenCalledTimes(2));
    expect(screen.getByLabelText('Name').props.value).toBe('Night Runners');
  });

  it('offers another try when the pod cannot load', async () => {
    (getPod as jest.Mock).mockRejectedValueOnce(new Error('Network request failed'));
    await render(
      <EditPodScreen navigation={nav as never} route={{ params: { podId: 'p1' } } as never} />,
    );
    await fireEvent.press(await screen.findByText('Try again'));
    expect(await screen.findByText('Edit pod')).toBeTruthy();
  });
});
