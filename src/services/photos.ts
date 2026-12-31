import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';
import * as ImagePicker from 'expo-image-picker';
import { centerCrop, type Crop } from '../utils/crop';
import { functionErrorMessage } from './functionError';
import { check, supabase } from './supabase';

// Photos other people can see. The app never writes to Storage: it sends the
// photo to the `photos` Edge Function, which checks it before anyone sees it.

export type PhotoKind = 'avatar' | 'banner';

export const BANNER_RATIO = 16 / 9;

/** Must stay within PHOTO_RULES in supabase/functions/_shared/photo.ts. */
const TARGET = {
  avatar: { bucket: 'avatars', width: 512, height: 512 },
  banner: { bucket: 'banners', width: 1200, height: 675 },
};

/** Keeps a very large original from filling memory while it is cropped. */
const MAX_WORKING_WIDTH = 2400;

export interface PickedPhoto {
  uri: string;
  width: number;
  height: number;
}

export const photoUrl = (kind: PhotoKind, path: string): string =>
  supabase.storage.from(TARGET[kind].bucket).getPublicUrl(path).data.publicUrl;

/** Choose a photo. iPhone offers its own square crop for avatars. Null if cancelled. */
export async function pickPhoto(kind: PhotoKind): Promise<PickedPhoto | null> {
  const result = await ImagePicker.launchImageLibraryAsync({
    mediaTypes: ['images'],
    allowsEditing: kind === 'avatar',
    aspect: kind === 'avatar' ? [1, 1] : undefined,
  });
  const asset = result.canceled ? undefined : result.assets[0];
  if (!asset) return null;
  // Redraw it once first, so rotation and size are settled before cropping.
  const image = ImageManipulator.manipulate(asset.uri);
  if (asset.width > MAX_WORKING_WIDTH) image.resize({ width: MAX_WORKING_WIDTH });
  const { uri, width, height } = await (
    await image.renderAsync()
  ).saveAsync({ format: SaveFormat.JPEG, compress: 0.95 });
  return { uri, width, height };
}

/**
 * Crop, shrink and send a photo. Resolves once it is live; throws the
 * server's own reason if it was turned away.
 */
export async function uploadPhoto(
  photo: PickedPhoto,
  target: { kind: 'avatar' } | { kind: 'banner'; podId: string; crop: Crop },
): Promise<void> {
  const { width, height } = TARGET[target.kind];
  const crop = target.kind === 'banner' ? target.crop : centerCrop(photo, 1);
  const image = await ImageManipulator.manipulate(photo.uri)
    .crop(crop)
    .resize({ width, height })
    .renderAsync();
  const { base64 } = await image.saveAsync({
    format: SaveFormat.JPEG,
    compress: 0.75,
    base64: true,
  });
  const { error } = await supabase.functions.invoke('photos', {
    method: 'POST',
    body: {
      kind: target.kind,
      podId: target.kind === 'banner' ? target.podId : undefined,
      image: base64,
      consent: true, // asked in utils/photoConsent
    },
  });
  if (error) throw new Error(await functionErrorMessage(error));
}

export async function removePhoto(kind: PhotoKind, podId?: string): Promise<void> {
  check(await supabase.rpc('remove_photo', { p_kind: kind, p_pod_id: podId ?? null }));
}
