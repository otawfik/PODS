import {
  buildPhotoCheck,
  cleanJpeg,
  fitsRules,
  PHOTO_CHECK_MODEL,
  readVerdict,
} from '../supabase/functions/_shared/photo';
import {
  AVATAR_JPEG,
  BANNER_JPEG,
  PROGRESSIVE_JPEG,
} from '../supabase/functions/_shared/testing/jpegs';

const bytes = (b64: string) => new Uint8Array(Buffer.from(b64, 'base64'));
const text = (b: Uint8Array) => Buffer.from(b).toString('latin1');

describe('cleanJpeg', () => {
  it.each([
    ['baseline', AVATAR_JPEG],
    ['progressive', PROGRESSIVE_JPEG],
  ])('drops location, camera and comments from a %s photo', (_name, b64) => {
    const dirty = bytes(b64);
    expect(text(dirty)).toContain('Exif');
    expect(text(dirty)).toContain('SecretCam');
    const clean = cleanJpeg(dirty);
    expect(clean).toMatchObject({ width: 48, height: 48 });
    expect(text(clean!.bytes)).not.toMatch(/Exif|SecretCam|hidden note/);
    // Cleaning a clean photo changes nothing.
    expect(cleanJpeg(clean!.bytes)!.bytes).toEqual(clean!.bytes);
  });

  it('drops anything hidden after the picture', () => {
    const extra = new Uint8Array([...bytes(AVATAR_JPEG), ...Buffer.from('<script>x</script>')]);
    expect(cleanJpeg(extra)!.bytes).toEqual(cleanJpeg(bytes(AVATAR_JPEG))!.bytes);
  });

  it('refuses things that are not whole JPEGs', () => {
    const whole = bytes(AVATAR_JPEG);
    expect(cleanJpeg(new Uint8Array())).toBeNull();
    expect(cleanJpeg(new Uint8Array(Buffer.from('<svg onload="x()">')))).toBeNull();
    expect(cleanJpeg(whole.subarray(0, whole.length - 40))).toBeNull();
    expect(cleanJpeg(new Uint8Array([0xff, 0xd8, 0xff, 0xd9]))).toBeNull();
    expect(cleanJpeg(new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 0xff, 0xff, 1]))).toBeNull();
  });
});

it('wants square avatars and wide banners', () => {
  const avatar = cleanJpeg(bytes(AVATAR_JPEG))!;
  const banner = cleanJpeg(bytes(BANNER_JPEG))!;
  expect(fitsRules('avatar', avatar)).toBe(true);
  expect(fitsRules('banner', avatar)).toBe(false);
  expect(fitsRules('banner', banner)).toBe(true);
  expect(fitsRules('avatar', { ...avatar, width: 4000, height: 4000 })).toBe(false);
});

describe('readVerdict', () => {
  const say = (v: unknown) => JSON.stringify(v);

  it('only takes a clear yes as a yes', () => {
    expect(readVerdict('end_turn', say({ allowed: true, reason: 'none' }))).toEqual({
      result: 'allowed',
    });
    // Contradictions count as a no.
    expect(readVerdict('end_turn', say({ allowed: true, reason: 'sexual' }))).toEqual({
      result: 'refused',
      reason: 'sexual',
    });
    expect(readVerdict('end_turn', say({ allowed: false, reason: 'none' }))).toEqual({
      result: 'refused',
      reason: 'other',
    });
  });

  it('treats a refusal to answer as a no', () => {
    expect(readVerdict('refusal', undefined)).toEqual({ result: 'refused', reason: 'other' });
  });

  it('says so when it could not tell', () => {
    const yes = say({ allowed: true, reason: 'none' });
    expect(readVerdict('max_tokens', yes)).toEqual({ result: 'unknown' });
    expect(readVerdict('schema_enforcement_failed', yes)).toEqual({ result: 'unknown' });
    expect(readVerdict('end_turn', undefined)).toEqual({ result: 'unknown' });
    expect(readVerdict('end_turn', 'yes!')).toEqual({ result: 'unknown' });
    expect(readVerdict('end_turn', say({}))).toEqual({ result: 'unknown' });
  });
});

it('sends the photo before the question', () => {
  const request = buildPhotoCheck('banner', 'AAAA', PHOTO_CHECK_MODEL);
  expect(request.model).toBe('claude-haiku-5-5');
  expect(request.messages[0].content[0]).toMatchObject({
    type: 'image',
    source: { media_type: 'image/jpeg', data: 'AAAA' },
  });
});
