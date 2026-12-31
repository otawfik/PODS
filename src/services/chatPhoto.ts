import { Directory, File, Paths } from 'expo-file-system';
import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';
import * as ImagePicker from 'expo-image-picker';
import { uuid } from '../utils/uuid';

// Chat background photos stay on this phone. Only the file name is saved:
// iOS moves the app's folder on every update, so full paths go stale.

const folder = () => new Directory(Paths.document, 'chat-backgrounds');

export const chatPhotoUri = (file: string): string => new File(folder(), file).uri;

/** Choose a photo and keep a screen-sized copy. Resolves to its name, or null if cancelled. */
export async function pickChatPhoto(): Promise<string | null> {
  const result = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'] });
  if (result.canceled || !result.assets[0]) return null;
  const { uri, width } = result.assets[0];
  const image = ImageManipulator.manipulate(uri);
  if (width > MAX_WIDTH) image.resize({ width: MAX_WIDTH });
  const small = await (
    await image.renderAsync()
  ).saveAsync({ format: SaveFormat.JPEG, compress: 0.8 });
  const dir = folder();
  if (!dir.exists) dir.create({ intermediates: true });
  const file = `${uuid()}.jpg`;
  await new File(small.uri).move(new File(dir, file));
  return file;
}

export function deleteChatPhoto(file: string): void {
  try {
    const photo = new File(folder(), file);
    if (photo.exists) photo.delete();
  } catch (err: unknown) {
    console.warn('Could not delete chat photo', err);
  }
}

/** Full width of the largest iPhone, in pixels. */
const MAX_WIDTH = 1320;
