import { useEffect, useState } from 'react';
import { getUserProfiles } from '../services/auth';
import { User } from '../types';

/**
 * Profiles for these user ids, filled in as they load. Only ids not seen
 * before are fetched. On failure the list just stays without them: whoever
 * draws a person falls back to a name and initials.
 */
export function usePeople(ids: string[]): Record<string, User> {
  const [people, setPeople] = useState<Record<string, User>>({});
  const missing = [...new Set(ids)]
    .filter((id) => id && !(id in people))
    .sort()
    .join('|');

  useEffect(() => {
    if (!missing) return;
    let cancelled = false;
    getUserProfiles(missing.split('|'))
      .then((found) => {
        if (!cancelled && Object.keys(found).length) setPeople((cur) => ({ ...cur, ...found }));
      })
      .catch((err: unknown) => console.warn('Could not load profiles', err));
    return () => {
      cancelled = true;
    };
  }, [missing]);

  return people;
}
