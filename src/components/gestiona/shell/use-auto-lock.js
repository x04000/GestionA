import { useEffect } from "react";

export function useAutoLock(minutes, onLock) {
  useEffect(() => {
    if (!minutes) return undefined;
    const limit = minutes * 60_000;
    let lastActivity = Date.now();
    const lockIfIdle = () => {
      if (Date.now() - lastActivity < limit) return false;
      onLock();
      return true;
    };
    // Checked before counting the event: a phone may wake up after the limit.
    const onActivity = () => {
      if (!lockIfIdle()) lastActivity = Date.now();
    };
    const timer = window.setInterval(lockIfIdle, 5000);
    window.addEventListener("pointerdown", onActivity, true);
    window.addEventListener("keydown", onActivity, true);
    document.addEventListener("visibilitychange", lockIfIdle);
    return () => {
      window.clearInterval(timer);
      window.removeEventListener("pointerdown", onActivity, true);
      window.removeEventListener("keydown", onActivity, true);
      document.removeEventListener("visibilitychange", lockIfIdle);
    };
  }, [minutes, onLock]);
}
