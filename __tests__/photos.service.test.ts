import { ImageManipulator } from 'expo-image-manipulator';
import * as ImagePicker from 'expo-image-picker';
import { photoUrl, pickPhoto, removePhoto, uploadPhoto } from '../src/services/photos';
import { supabase } from '../src/services/supabase';

jest.mock('expo-image-picker', () => ({ launchImageLibraryAsync: jest.fn() }));
jest.mock('expo-image-manipulator', () => ({
  SaveFormat: { JPEG: 'jpeg' },
  ImageManipulator: { manipulate: jest.fn() },
}));
jest.mock('../src/services/supabase', () => ({
  supabase: {
    functions: { invoke: jest.fn() },
    rpc: jest.fn(),
    storage: {
      from: (bucket: string) => ({
        getPublicUrl: (path: string) => ({ data: { publicUrl: `https://cdn/${bucket}/${path}` } }),
      }),
    },
  },
  check: (r: { data: unknown; error: { message: string } | null }) => {
    if (r.error) throw new Error(r.error.message);
    return r.data;
  },
}));

const steps = { crop: jest.fn(), resize: jest.fn(), saveAsync: jest.fn() };
const invoke = supabase.functions.invoke as jest.Mock;
const photo = { uri: 'file:///p.jpg', width: 1000, height: 600 };

beforeEach(() => {
  jest.clearAllMocks();
  const image = {
    crop: (c: unknown) => (steps.crop(c), image),
    resize: (r: unknown) => (steps.resize(r), image),
    renderAsync: async () => ({ saveAsync: steps.saveAsync }),
  };
  (ImageManipulator.manipulate as jest.Mock).mockReturnValue(image);
  steps.saveAsync.mockResolvedValue({ uri: 'file:///out.jpg', width: 10, height: 6, base64: 'QUJD' });
  invoke.mockResolvedValue({ data: {}, error: null });
});

it('turns a saved path into a link', () => {
  expect(photoUrl('avatar', 'me/a.jpg')).toBe('https://cdn/avatars/me/a.jpg');
  expect(photoUrl('banner', 'pod/b.jpg')).toBe('https://cdn/banners/pod/b.jpg');
});

it('redraws the picked photo so rotation and size are settled', async () => {
  (ImagePicker.launchImageLibraryAsync as jest.Mock).mockResolvedValue({
    canceled: false,
    assets: [{ uri: 'file:///huge.heic', width: 8000, height: 6000 }],
  });
  await expect(pickPhoto('banner')).resolves.toEqual({
    uri: 'file:///out.jpg',
    width: 10,
    height: 6,
  });
  expect(steps.resize).toHaveBeenCalledWith({ width: 2400 });
});

it('is null when nothing was picked', async () => {
  (ImagePicker.launchImageLibraryAsync as jest.Mock).mockResolvedValue({
    canceled: true,
    assets: null,
  });
  await expect(pickPhoto('avatar')).resolves.toBeNull();
});

it('sends a square avatar', async () => {
  await uploadPhoto(photo, { kind: 'avatar' });
  expect(steps.crop).toHaveBeenCalledWith({ originX: 200, originY: 0, width: 600, height: 600 });
  expect(steps.resize).toHaveBeenCalledWith({ width: 512, height: 512 });
  expect(invoke).toHaveBeenCalledWith('photos', {
    method: 'POST',
    body: { kind: 'avatar', podId: undefined, image: 'QUJD', consent: true },
  });
});

it('sends the chosen part of a banner', async () => {
  const crop = { originX: 0, originY: 10, width: 960, height: 540 };
  await uploadPhoto(photo, { kind: 'banner', podId: 'pod1', crop });
  expect(steps.crop).toHaveBeenCalledWith(crop);
  expect(steps.resize).toHaveBeenCalledWith({ width: 1200, height: 675 });
  expect(invoke.mock.calls[0][1].body).toMatchObject({ kind: 'banner', podId: 'pod1' });
});

it('passes on the server’s reason when a photo is turned away', async () => {
  invoke.mockResolvedValue({
    data: null,
    error: { message: 'non-2xx', context: { json: async () => ({ error: 'That photo isn’t allowed on Pods.' }) } },
  });
  await expect(uploadPhoto(photo, { kind: 'avatar' })).rejects.toThrow('isn’t allowed on Pods');
});

it('removes a photo through the server', async () => {
  (supabase.rpc as jest.Mock).mockResolvedValue({ data: null, error: null });
  await removePhoto('banner', 'pod1');
  expect(supabase.rpc).toHaveBeenCalledWith('remove_photo', { p_kind: 'banner', p_pod_id: 'pod1' });
});
