import { useEffect } from 'react';
import { useClientState } from '@shared/model';

export const useDeadlineClock = (
  expiresAt?: string,
  serverTime?: string,
  active = false,
  step = 1,
) => {
  const initialMs = expiresAt && serverTime ? Date.parse(expiresAt) - Date.parse(serverTime) : 0;
  const initial = Math.max(0, Math.ceil(initialMs / 1000 / step) * step);
  const [remaining, setRemaining] = useClientState(initial);

  useEffect(() => {
    if (!active || !expiresAt || !serverTime) return;
    const receivedAt = performance.now();

    const tick = () => {
      const seconds = (initialMs - (performance.now() - receivedAt)) / 1000;
      setRemaining(Math.max(0, Math.ceil(seconds / step) * step));
    };

    tick();
    const timer = window.setInterval(tick, 250);
    return () => window.clearInterval(timer);
  }, [active, expiresAt, serverTime, initialMs, step, setRemaining]);

  return remaining;
};
