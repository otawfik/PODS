import { useRef } from 'react';

/**
 * Wraps an async action so a second tap while it is still running does
 * nothing. A disabled button only takes effect after a re-render; this
 * ref blocks a quick double tap before that.
 */
export function useSingleFlight<A extends unknown[]>(action: (...args: A) => Promise<void>) {
  const running = useRef(false);

  return async (...args: A) => {
    if (running.current) return;
    running.current = true;
    try {
      await action(...args);
    } finally {
      running.current = false;
    }
  };
}
