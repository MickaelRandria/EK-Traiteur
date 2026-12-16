import { useEffect, useState } from "react";

// Nombre de bûches encore disponibles, partagé par toute la page.
// Inconnu (undefined) si la lecture échoue : on laisse alors essayer, le serveur tranche.
let known: number | undefined;
let inflight: Promise<void> | undefined;
const listeners = new Set<(remaining: number | undefined) => void>();

export function setRemainingCakes(remaining: number) {
  known = remaining;
  listeners.forEach(listener => listener(remaining));
}

export function refreshRemainingCakes() {
  inflight ??= fetch("/api/reservations?remaining", { cache: "no-store", signal: AbortSignal.timeout(10000) })
    .then(response => response.ok ? response.json() : undefined)
    .then(data => { if (Number.isInteger(data?.remaining)) setRemainingCakes(data.remaining); })
    .catch(() => {})
    .finally(() => { inflight = undefined; });
  return inflight;
}

export function useRemainingCakes() {
  const [remaining, setRemaining] = useState(known);
  useEffect(() => {
    listeners.add(setRemaining);
    void refreshRemainingCakes();
    const onVisible = () => { if (document.visibilityState === "visible") void refreshRemainingCakes(); };
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      listeners.delete(setRemaining);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, []);
  return remaining;
}
