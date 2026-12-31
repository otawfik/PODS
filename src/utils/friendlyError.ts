const DEFAULT_FALLBACK = 'Something went wrong. Try again.';

/** What students see in place of Supabase's and fetch's own wording. */
export const FRIENDLY = {
  wrongPassword: "That email and password don't match. Try again or reset your password.",
  badCode: 'That code is wrong or has expired. Check the email or send a new code.',
  tooManyTries: 'Too many tries. Wait a minute, then try again.',
  offline: "You're offline. Check your connection and try again.",
} as const;

const RULES: [(m: string) => boolean, string][] = [
  [(m) => m.includes('invalid login credentials'), FRIENDLY.wrongPassword],
  [(m) => m.includes('otp_expired') || ((m.includes('expired') || m.includes('invalid')) && /token|otp|code/.test(m)), FRIENDLY.badCode],
  [(m) => m.includes('rate limit') || m.includes('for security purposes'), FRIENDLY.tooManyTries],
  [(m) => m.includes('network request failed') || m.includes('failed to fetch') || m.includes('failed to send a request'), FRIENDLY.offline],
];

/** A short, plain-language message for anything a form's request threw. */
export function friendlyError(err: unknown, fallback: string = DEFAULT_FALLBACK): string {
  const raw = typeof err === 'string' ? err : err instanceof Error ? err.message : '';
  if (!raw.trim()) return fallback;
  const lower = raw.toLowerCase();
  const rule = RULES.find(([matches]) => matches(lower));
  return rule ? rule[1] : raw;
}
