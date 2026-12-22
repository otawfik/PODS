import { friendlyError } from '../src/utils/friendlyError';

const FALLBACK = 'Something went wrong. Try again.';

describe('friendlyError', () => {
  it.each([
    ['Invalid login credentials', "That email and password don't match. Try again or reset your password."],
    ['Token has expired or is invalid', 'That code is wrong or has expired. Check the email or send a new code.'],
    ['otp_expired', 'That code is wrong or has expired. Check the email or send a new code.'],
    ['Email rate limit exceeded', 'Too many tries. Wait a minute, then try again.'],
    ['For security purposes, you can only request this after 42 seconds.', 'Too many tries. Wait a minute, then try again.'],
    ['Network request failed', "You're offline. Check your connection and try again."],
    ['TypeError: Failed to fetch', "You're offline. Check your connection and try again."],
  ])('turns "%s" into plain words', (raw, expected) => {
    expect(friendlyError(new Error(raw))).toBe(expected);
  });

  it('passes an unknown server message through unchanged', () => {
    expect(friendlyError(new Error('An account with this email already exists. Log in instead.'))).toBe(
      'An account with this email already exists. Log in instead.',
    );
  });

  it('accepts a thrown string', () => {
    expect(friendlyError('plain string')).toBe('plain string');
  });

  it('falls back when there is nothing to show', () => {
    expect(friendlyError(undefined)).toBe(FALLBACK);
    expect(friendlyError({ code: 500 })).toBe(FALLBACK);
    expect(friendlyError(new Error(''), 'X')).toBe('X');
  });
});
