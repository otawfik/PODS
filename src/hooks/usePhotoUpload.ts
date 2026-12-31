import { useState } from 'react';
import { pickPhoto, removePhoto, uploadPhoto, type PickedPhoto } from '../services/photos';
import type { Crop } from '../utils/crop';
import { friendlyError } from '../utils/friendlyError';
import { success, warn } from '../utils/haptics';
import { askPhotoConsent } from '../utils/photoConsent';

type Target = { kind: 'avatar' } | { kind: 'banner'; podId: string };

/**
 * Choosing, cropping, sending and removing one photo. `onChange` runs after
 * the server has the new state.
 */
export function usePhotoUpload(target: Target, onChange: () => Promise<void>) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  /** A banner waiting to be positioned. */
  const [cropping, setCropping] = useState<PickedPhoto | null>(null);

  const run = async (work: () => Promise<boolean>) => {
    if (busy) return;
    setBusy(true);
    setError(null);
    try {
      if (await work()) void success();
    } catch (err: unknown) {
      void warn();
      setError(friendlyError(err));
    } finally {
      setBusy(false);
    }
  };

  const choose = () =>
    run(async () => {
      if (!(await askPhotoConsent())) return false;
      const photo = await pickPhoto(target.kind);
      if (!photo) return false;
      if (target.kind === 'banner') {
        setCropping(photo);
        return false;
      }
      await uploadPhoto(photo, { kind: 'avatar' });
      await onChange();
      return true;
    });

  const applyCrop = (crop: Crop) =>
    run(async () => {
      if (!cropping || target.kind !== 'banner') return false;
      setCropping(null);
      await uploadPhoto(cropping, { ...target, crop });
      await onChange();
      return true;
    });

  const remove = () =>
    run(async () => {
      await removePhoto(target.kind, target.kind === 'banner' ? target.podId : undefined);
      await onChange();
      return true;
    });

  return {
    busy,
    error,
    cropping,
    choose,
    applyCrop,
    cancelCrop: () => setCropping(null),
    remove,
  };
}
