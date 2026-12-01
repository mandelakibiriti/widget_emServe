import { useEffect, useRef } from 'react';

export function useInactivityTimer(
timeoutMs: number,
onTimeout: () => void,
isActive: boolean)
{
  const timerRef = useRef<NodeJS.Timeout | null>(null);

  useEffect(() => {
    if (!isActive) return;

    const resetTimer = () => {
      if (timerRef.current) clearTimeout(timerRef.current);
      timerRef.current = setTimeout(onTimeout, timeoutMs);
    };

    const events = ['mousemove', 'mousedown', 'keydown', 'scroll', 'touchstart'];

    // Attach to window to catch any activity on the page
    events.forEach((e) => window.addEventListener(e, resetTimer));
    resetTimer(); // Initial start

    return () => {
      if (timerRef.current) clearTimeout(timerRef.current);
      events.forEach((e) => window.removeEventListener(e, resetTimer));
    };
  }, [timeoutMs, onTimeout, isActive]);
}