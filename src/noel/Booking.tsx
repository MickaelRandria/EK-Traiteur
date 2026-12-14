import { useLayoutEffect, useRef, useState, type FormEvent } from "react";
import { Check, Minus, Plus } from "lucide-react";
import { recipes } from "./recipes";
import { closingTime, price, unitPrice, deliveryFee } from "../reservations";
import { useReservation } from "../hooks/useReservation";

type Props = { id: number; close: () => void; setSending: (busy: boolean) => void };

export function Booking({ id, close, setSending }: Props) {
  const [counts, setCounts] = useState(recipes.map((_, i) => Number(i === id)));
  const [delivery, setDelivery] = useState(false);
  const [reference, setReference] = useState("");
  const receipt = useRef<HTMLHeadingElement>(null);
  const { submit, error, pending } = useReservation();
  const total = price(counts, delivery);
  const closed = Date.now() >= closingTime;
  useLayoutEffect(() => {
    if (reference) receipt.current?.focus();
  }, [reference]);

  async function send(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (pending || !total || closed) return;
    const data = new FormData(e.currentTarget);
    setSending(true);
    const ref = await submit({
      kind: "noel", counts, delivery,
      name: String(data.get("name")), phone: String(data.get("phone")),
      address: delivery ? String(data.get("address")) : "",
    });
    setSending(false);
    if (ref) setReference(ref);
  }

  if (reference) return (
    <div className="receipt">
      <Check aria-hidden="true" />
      <h2 id="modal-title" ref={receipt} tabIndex={-1}>Demande reçue</h2>
      <p>Gardez votre référence <strong>{reference}</strong>.<br />
        Ena vous rappellera pour confirmer la disponibilité.</p>
      {recipes.map((r, i) => counts[i] > 0 && <div key={r.name}>{counts[i]} × {r.name}</div>)}
      <p>24 décembre · {delivery ? "Livraison" : "Retrait à Bordeaux Centre"} · {total} €</p>
      <button className="primary" onClick={close}>Retour à la carte</button>
    </div>
  );

  if (closed) return (
    <>
      <h2 id="modal-title">Noël 2026</h2>
      <p>Les réservations sont closes depuis le 21 décembre au soir.</p>
      <button className="primary" onClick={close}>Fermer</button>
    </>
  );

  return (
    <form onSubmit={send} aria-busy={pending}>
      <div className="kicker">Noël 2026</div>
      <h2 id="modal-title">Réserver mes bûches</h2>
      <p>{unitPrice} € les 8 parts · Jusqu’au 21 décembre</p>
      <fieldset disabled={pending}>
        <legend className="sr">Mes bûches</legend>
        {recipes.map((r, i) => (
          <div className="counter" key={r.name}>
            <strong>{r.name}</strong>
            <div className="step">
              <button type="button" className="circle" aria-label={"Retirer " + r.name} disabled={!counts[i]}
                onClick={() => setCounts(counts.map((v, j) => j === i ? v - 1 : v))}><Minus /></button>
              <output>{counts[i]}</output>
              <button type="button" className="circle" aria-label={"Ajouter " + r.name} disabled={counts[i] >= 99}
                onClick={() => setCounts(counts.map((v, j) => j === i ? v + 1 : v))}><Plus /></button>
            </div>
          </div>
        ))}
      </fieldset>
      <fieldset disabled={pending} className="handover">
        <legend>Le 24 décembre</legend>
        <label><input type="radio" name="delivery" checked={!delivery} onChange={() => setDelivery(false)} />
          Retrait <small>Bordeaux Centre</small></label>
        <label><input type="radio" name="delivery" checked={delivery} onChange={() => setDelivery(true)} />
          Livraison <small>+{deliveryFee} €</small></label>
      </fieldset>
      <fieldset className="details" disabled={pending}>
        <legend className="sr">Mes coordonnées</legend>
        {delivery && <label>Adresse de livraison
          <input required name="address" autoComplete="street-address" minLength={6} maxLength={250} placeholder="Rue, code postal, ville" />
        </label>}
        <label>Nom et prénom
          <input required name="name" autoComplete="name" minLength={2} maxLength={100} />
        </label>
        <label>Téléphone
          <input required name="phone" type="tel" autoComplete="tel" minLength={9} maxLength={25} placeholder="06 12 34 56 78" />
        </label>
      </fieldset>
      <p>Ena utilisera vos coordonnées pour vous confirmer la disponibilité.</p>
      {error && <p role="alert">{error}</p>}
      <div className="total">
        <span>Total <strong>{total} €</strong></span>
        <button type="submit" className="primary" disabled={!total || pending}>
          {pending ? "Envoi en cours…" : "Envoyer ma demande"}
        </button>
      </div>
      {!total && <p>Choisissez au moins une bûche avec le bouton +.</p>}
    </form>
  );
}
