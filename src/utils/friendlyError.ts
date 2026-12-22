const DEFAULT_FALLBACK = 'Something went wrong. Try again.';

// Supabase and fetch report errors in their own words; students see these.
const RULES: [(m: string) => boolean, string][] = [
  [(m) => m.includes('invalid login credentials'), "That email and password don't match. Try again or reset your password."],
  [
    (m) => m.includes('otp_expired') || ((m.includes('expired') || m.includes('invalid')) && /token|otp|code/.test(m)),
    'That code is wrong or has expired. Check the email or send a new code.',
  ],
  [(m) => m.includes('rate limit') || m.includes('for security purposes'), 'Too many tries. Wait a minute, then try again.'],
  [(m) => m.includes('network request failed') || m.includes('failed to fetch'), "You're offline. Check your connection and try again."],
];

/** A short, plain-language message for anything a form's request threw. */
export function friendlyError(err: unknown, fallback: string = DEFAULT_FALLBACK): string {
  const raw = typeof err === 'string' ? err : err instanceof Error ? err.message : '';
  if (!raw.trim()) return fallback;
  const lower = raw.toLowerCase();
  const rule = RULES.find(([matches]) => matches(lower));
  return rule ? rule[1] : raw;
}
