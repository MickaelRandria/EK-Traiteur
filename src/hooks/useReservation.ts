import { useRef, useState } from "react";
import type { EventPlan } from "../types";
import { setRemainingCakes } from "./useRemainingCakes";
import { arrivalChannel } from "../analytics";

type Submission = {
  name: string;
  phone: string;
  delivery: boolean;
  address: string;
} & (
  | { kind: "noel"; counts: number[] }
  | { kind: "traiteur"; email: string; notes: string; event: EventPlan | null; date: string;
      items: { id: string; quantity: number }[] }
);

/** Réponse du serveur. Pour les bûches, le total recalculé par le serveur fait foi. */
export type Receipt = { reference: string; total?: number; requestId: string };

export function useReservation() {
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  const busy = useRef(false);
  const last = useRef({ payload: "", id: "" });

  async function submit(data: Submission): Promise<Receipt | undefined> {
    if (busy.current) return;
    if (!navigator.onLine) {
      setError("Vous êtes hors ligne. Reconnectez-vous pour envoyer votre demande.");
      return;
    }
    busy.current = true;
    setPending(true);
    setError("");
    const controller = new AbortController();
    const timeout = window.setTimeout(() => controller.abort(), 20000);
    try {
      // Reuse the key if a response was lost, even if the server already saved the order.
      const payload = JSON.stringify(data);
      if (last.current.payload !== payload) {
        const bytes = crypto.getRandomValues(new Uint8Array(16));
        const id = Array.from(bytes, b => b.toString(16).padStart(2, "0")).join("");
        last.current = { payload, id };
      }
      const response = await fetch("/api/reservations", {
        method: "POST", headers: { "Content-Type": "application/json" },
        signal: controller.signal, body: JSON.stringify({ ...data, channel: arrivalChannel(), requestId: last.current.id }),
      });
      const result = await response.json();
      if (!response.ok || !result.reference) {
        if (Number.isInteger(result.remaining)) setRemainingCakes(result.remaining);
        setError(result.error || "Envoi indisponible. Réessayez dans un instant.");
        return;
      }
      // Le requestId reste avec le reçu : il prouve, pour la question qui suit, que c’est bien cette personne.
      const requestId = last.current.id;
      last.current = { payload: "", id: "" };
      return { reference: result.reference, total: result.total, requestId };
    } catch {
      setError("Réception non vérifiée. Vérifiez votre connexion et réessayez ici.");
    } finally {
      clearTimeout(timeout);
      busy.current = false;
      setPending(false);
    }
  }

  return { submit, pending, error, setError };
}
