import { useEffect, useLayoutEffect, useRef, useState, type FormEvent } from "react";
import { Check, Minus, Plus } from "lucide-react";
import { recipes } from "./recipes";
import { closingTime, countCakes, interestOptions, type Interest, deliveryFee, freeDeliveryFrom, lowStockFrom, partPrice, parts, price, secondPrice, unitPrice } from "../reservations";
import { useReservation, type Receipt } from "../hooks/useReservation";
import { refreshRemainingCakes, useRemainingCakes } from "../hooks/useRemainingCakes";
import { step } from "../analytics";
import galette from "./assets/galette.png";
import crepes from "./assets/crepes.png";

const drawings: Record<Interest, string> = { galette, crepes };

// Sondage facultatif, après la commande : un simple avis pour de futures éditions spéciales.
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
      <h3>Et pour les prochaines éditions&nbsp;?</h3>
      <p>Si Ena’s Kitchen proposait une édition spéciale, une galette ou des crêpes
        vous donneraient-elles envie&nbsp;? Si oui, lesquelles&nbsp;?</p>
      <div className="choices">
        {interestOptions.map(o => (
          <label key={o.id}>
            <img src={drawings[o.id]} alt="" width="120" height="120" />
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

type Props = { id: number; close: () => void; setSending: (busy: boolean) => void };

export function Booking({ id, close, setSending }: Props) {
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
  // Stock inconnu : pas de limite côté site, le serveur tranche.
  const remaining = useRemainingCakes();
  const full = remaining !== undefined && count >= remaining;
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

  if (remaining === 0) return (
    <>
      <div className="kicker">Noël 2026</div>
      <h2 id="modal-title">Complet pour Noël 2026</h2>
      <p>Les bûches de Noël sont toutes réservées. Merci pour votre enthousiasme !</p>
      <p>La carte reste consultable et la carte traiteur est ouverte.</p>
      <a className="primary" href="/">Voir la carte traiteur</a>
    </>
  );

  return (
    <form onSubmit={send} aria-busy={pending}>
      <div className="kicker">Noël 2026</div>
      <h2 id="modal-title">Réserver mes bûches</h2>
      <p>{partPrice} € la part · bûche de {parts} parts · Jusqu’au 21 décembre</p>
      {/* L’offre se débloque sous les yeux du client : chaque palier s’allume quand il est atteint. */}
      <ul className="perks" aria-label="Offre de l’appli">
        <li key={"second" + (count >= 2)} className={count >= 2 ? "on" : ""}>
          {count >= 2 ? <><Check aria-hidden="true" />2ᵉ bûche à −10 % · {unitPrice - secondPrice} € de moins</>
            : <>Ajoutez une 2ᵉ bûche : −10 %</>}
        </li>
        <li key={"delivery" + freeDelivery} className={freeDelivery ? "on" : ""}>
          {freeDelivery ? <><Check aria-hidden="true" />Livraison offerte</>
            : <>Dès {freeDeliveryFrom} bûches : livraison offerte</>}
        </li>
      </ul>
      <p className="sr" aria-live="polite">
        {[count >= 2 && "Remise de 10 % appliquée sur la 2ᵉ bûche.", freeDelivery && "Livraison offerte."].filter(Boolean).join(" ")}
      </p>
      {remaining !== undefined && remaining <= lowStockFrom &&
        <p className="stock">Plus que {remaining} bûche{remaining > 1 ? "s" : ""}</p>}
      <fieldset disabled={pending}>
        <legend className="sr">Mes bûches</legend>
        {recipes.map((r, i) => (
          <div className="counter" key={r.name}>
            <strong>{r.name}</strong>
            <div className="step">
              <button type="button" className="circle" aria-label={"Retirer " + r.name} disabled={!counts[i]}
                onClick={() => setCounts(counts.map((v, j) => j === i ? v - 1 : v))}><Minus /></button>
              <output>{counts[i]}</output>
              <button type="button" className="circle" aria-label={"Ajouter " + r.name} disabled={counts[i] >= 99 || full}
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
    </form>
  );
}
