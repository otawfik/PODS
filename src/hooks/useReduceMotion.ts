import { useEffect, useState } from 'react';
import { AccessibilityInfo } from 'react-native';

/** True while the person has Reduce Motion turned on in Settings. */
export function useReduceMotion(): boolean {
  const [reduceMotion, setReduceMotion] = useState(false);

  useEffect(() => {
    let mounted = true;
    Promise.resolve(AccessibilityInfo.isReduceMotionEnabled())
      .then((enabled) => {
        if (mounted) setReduceMotion(enabled === true);
      })
      .catch(() => {});
    const sub = AccessibilityInfo.addEventListener('reduceMotionChanged', setReduceMotion);
    return () => {
      mounted = false;
      sub?.remove();
    };
  }, []);

  return reduceMotion;
}
