import { useEffect, useLayoutEffect, useRef, useState, type FormEvent } from "react";
import { Check, Instagram, Minus, Plus } from "lucide-react";
import { recipes } from "./recipes";
import { beyondMessage, closingTime, instagramDM, countCakes, fullMessage, interestOptions, type Interest, deliveryFee, freeDeliveryFrom, lowStockFrom, partPrice, parts, price, unitPrice } from "../reservations";
import { useReservation, type Receipt } from "../hooks/useReservation";
import { refreshRemainingCakes, useRemainingCakes } from "../hooks/useRemainingCakes";
import { step } from "../analytics";
import valentin from "./assets/occasion-saint-valentin.png";
import paques from "./assets/occasion-paques.png";
import meres from "./assets/occasion-fete-des-meres.png";
import anniversaires from "./assets/occasion-anniversaires.png";

// Dessins dans l’esprit des croquis des bûches.
const drawings: Record<Interest, string> = { "saint-valentin": valentin, paques, "fete-des-meres": meres, anniversaires };

// Sondage facultatif, après la commande : pour quelle occasion retrouver Ena’s Kitchen.
// Rien n’est coché d’avance, rien n’est ajouté à la commande, rien n’est à payer.
function Interests({ reference, requestId }: { reference: string; requestId: string }) {
  const [chosen, setChosen] = useState<Interest[]>([]);
  const [sending, setSending] = useState(false);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState("");
  async function send(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!chosen.length || sending) return;
    setSending(true);
    setError("");
    try {
      const response = await fetch("/api/reservations", {
        method: "POST", headers: { "Content-Type": "application/json" }, signal: AbortSignal.timeout(15000),
        body: JSON.stringify({ reference, requestId, interests: chosen }),
      });
      if (response.ok) setSaved(true);
      else setError((await response.json().catch(() => ({}))).error || "Envoi impossible. Réessayez.");
    } catch {
      setError("Envoi impossible. Vérifiez votre connexion et réessayez.");
    } finally { setSending(false); }
  }
  if (saved) return <p className="interests done" role="status"><Check aria-hidden="true" />Merci pour votre avis !</p>;
  return (
    <form className="interests" onSubmit={send} aria-busy={sending}>
      <span className="survey">Petit sondage · facultatif</span>
      <h3>Et la prochaine fois&nbsp;?</h3>
      <p>Pour quelle occasion aimeriez-vous retrouver Ena’s Kitchen&nbsp;? Plusieurs choix possibles.</p>
      <div className="choices">
        {interestOptions.map(o => (
          <label key={o.id}>
            <img src={drawings[o.id]} alt="" width="200" height="200" />
            <span>
              <input type="checkbox" checked={chosen.includes(o.id)} disabled={sending}
                onChange={e => setChosen(e.target.checked ? [...chosen, o.id] : chosen.filter(c => c !== o.id))} />
              {o.label}
            </span>
          </label>
        ))}
      </div>
      <button className="secondary" disabled={!chosen.length || sending}>
        {sending ? "Envoi…" : "Donner mon avis"}</button>
      <p className="note">Simple avis : rien n’est ajouté à votre commande, rien à payer.</p>
      {error && <p role="alert">{error}</p>}
    </form>
  );
}

type Props = { id: number; close: () => void; setSending: (busy: boolean) => void; sent: () => void };

export function Booking({ id, close, setSending, sent }: Props) {
  const [counts, setCounts] = useState(recipes.map((_, i) => Number(i === id)));
  const [delivery, setDelivery] = useState(false);
  const [done, setDone] = useState<Receipt>();
  const receipt = useRef<HTMLHeadingElement>(null);
  const { submit, error, pending } = useReservation();
  // Le serveur recalcule et confirme le total.
  const count = countCakes(counts);
  const total = price(counts, delivery);
  const saving = count * unitPrice + (delivery && count ? deliveryFee : 0) - total;
  const freeDelivery = count >= freeDeliveryFrom;
  const closed = Date.now() >= closingTime;
  // Bûches encore libres (15 moins celles qu’Ena a acceptées). Rien n’est bloqué au-delà.
  const remaining = useRemainingCakes();
  useLayoutEffect(() => {
    if (done) receipt.current?.focus();
  }, [done]);
  useEffect(() => step("/noel/formulaire"), []);

  async function send(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (pending || !total || closed) return;
    const data = new FormData(e.currentTarget);
    setSending(true);
    const result = await submit({
      kind: "noel", counts, delivery,
      name: String(data.get("name")), phone: String(data.get("phone")),
      address: delivery ? String(data.get("address")) : "",
    });
    setSending(false);
    if (result) {
      sent();
      step("/noel/demande-envoyee");
      setDone(result);
      void refreshRemainingCakes();
    }
  }

  if (done) return (
    <div className="receipt">
      <Check aria-hidden="true" />
      <h2 id="modal-title" ref={receipt} tabIndex={-1}>Demande reçue</h2>
      <p>Gardez votre référence <strong>{done.reference}</strong>.<br />
        Ena vous rappellera pour confirmer la disponibilité.</p>
      {recipes.map((r, i) => counts[i] > 0 && <div key={r.name}>{counts[i]} × {r.name}</div>)}
      <p>24 décembre · {delivery ? "Livraison" : "Retrait à Bordeaux Centre"} · {done.total ?? total} €</p>
      {!delivery && <p className="note">L’horaire de retrait vous sera communiqué par message.</p>}
      <p className="note">Une question&nbsp;? <a className="dm-link" href={instagramDM} target="_blank" rel="noopener noreferrer">
        <Instagram aria-hidden="true" />Écrire à Ena sur Instagram</a></p>
      <Interests reference={done.reference} requestId={done.requestId} />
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
      <p>{partPrice} € la part · bûche de {parts} parts · Jusqu’au 21 décembre</p>
      {/* L’offre se débloque sous les yeux du client : le palier s’allume quand il est atteint. */}
      <ul className="perks" aria-label="Offre">
        <li key={"delivery" + freeDelivery} className={freeDelivery ? "on" : ""}>
          {freeDelivery ? <><Check aria-hidden="true" />Livraison offerte</>
            : <>Dès {freeDeliveryFrom} bûches : livraison offerte</>}
        </li>
      </ul>
      <p className="sr" aria-live="polite">
        {freeDelivery ? "Livraison offerte." : ""}
      </p>
      {remaining === 0 ? <p className="stock-note" role="status">{fullMessage}</p>
        : remaining !== undefined && remaining <= lowStockFrom &&
          <p className="stock">Plus que {remaining} bûche{remaining > 1 ? "s" : ""}</p>}
      {!!remaining && remaining <= lowStockFrom && count > remaining && <p className="stock-note" role="status">{beyondMessage(remaining)}</p>}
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
          Retrait <small>Bordeaux Centre · horaire communiqué par message</small></label>
        <label><input type="radio" name="delivery" checked={delivery} onChange={() => setDelivery(true)} />
          Livraison <small>Bordeaux Métropole · {freeDelivery ? "offerte" : "+" + deliveryFee + " €"}</small></label>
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
        <span>Total <strong>{total} €</strong>{saving > 0 && <small key={saving} className="pop">{saving} € d’économie</small>}</span>
        <button type="submit" className="primary" disabled={!total || pending}>
          {pending ? "Envoi en cours…" : "Envoyer ma demande"}
        </button>
      </div>
      {!total ? <p>Choisissez au moins une bûche avec le bouton +.</p> :
        <p className="note">Offre valable pour les commandes passées dans l’appli. Le total est confirmé à l’envoi.</p>}
      <p className="dm-line">Vous préférez écrire&nbsp;? <a className="dm-link" href={instagramDM} target="_blank" rel="noopener noreferrer">
        <Instagram aria-hidden="true" />Commander sur Instagram</a></p>
    </form>
  );
}
