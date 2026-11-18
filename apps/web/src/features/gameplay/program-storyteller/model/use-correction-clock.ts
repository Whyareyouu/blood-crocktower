import { useEffect } from 'react';
import { useClientState } from '@shared/model';

export const useCorrectionClock = (expiresAt?: string, serverTime?: string, active = false) => {
  const [remaining, setRemaining] = useClientState(60);

  useEffect(() => {
    if (!active || !expiresAt || !serverTime) return;
    const receivedAt = performance.now();
    const initial = Date.parse(expiresAt) - Date.parse(serverTime);

    const tick = () => {
      setRemaining(Math.max(0, Math.ceil((initial - (performance.now() - receivedAt)) / 1000)));
    };

    tick();
    const timer = window.setInterval(tick, 250);
    return () => window.clearInterval(timer);
  }, [active, expiresAt, serverTime, setRemaining]);

  return remaining;
};
