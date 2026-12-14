import { useEffect, useState } from 'react';

export function useMinute() {
  const [minute, setMinute] = useState(() => Math.floor(Date.now() / 60_000));
  useEffect(() => {
    const tick = window.setInterval(() => setMinute(Math.floor(Date.now() / 60_000)), 10_000);
    return () => window.clearInterval(tick);
  }, []);
  return minute;
}
