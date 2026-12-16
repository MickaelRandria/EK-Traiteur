import { useState, type FormEvent } from "react";
import { createRoot } from "react-dom/client";
import { LockKeyhole, LogOut, Phone, RefreshCw, Trash2 } from "lucide-react";
import { formatPhone, normalizePhone, statuses, type Order } from "../reservations";
import { formatEventDate, formatPrice } from "../utils/order";
import "./style.css";

const categories = { all: "Toutes", noel: "Bûches de Noël", traiteur: "Traiteur" };
const received = new Intl.DateTimeFormat("fr-FR", {
  timeZone: "Europe/Paris", dateStyle: "short", timeStyle: "short",
});

function Inbox() {
  const [key, setKey] = useState("");
  const [orders, setOrders] = useState<Order[]>([]);
  const [category, setCategory] = useState("all");
  const [filter, setFilter] = useState("");
  const [query, setQuery] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  function logout() {
    setKey("");
    setOrders([]);
    setQuery("");
    setError("");
    setFilter("");
    setCategory("all");
    setMessage("");
  }

  async function load(code: string, method = "GET", data?: object) {
    if (busy) return;
    setError("");
    setMessage("");
    setBusy(true);
    try {
      const response = await fetch("/api/reservations", {
        method, cache: "no-store", signal: AbortSignal.timeout(20000),
        headers: { "Content-Type": "application/json", Authorization: "Bearer " + code },
        body: JSON.stringify(data),
      });
      const result = await response.json();
      if (response.status === 401) logout();
      if (!response.ok || !Array.isArray(result.orders)) {
        setError(result.error || "Opération indisponible.");
        return;
      }
      setKey(code);
      setOrders(result.orders);
      setMessage(method === "GET" ? "Liste à jour" : "Modification enregistrée");
    } catch {
      setError("Impossible de vérifier la mise à jour. Réessayez en ligne.");
    } finally { setBusy(false); }
  }
  function login(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const code = String(new FormData(e.currentTarget).get("code")).trim();
    void load(code);
  }

  // Toutes les demandes d’un même numéro, quelle que soit la façon dont il a été écrit.
  const byPhone = new Map<string, Order[]>();
  for (const o of orders) {
    const phone = normalizePhone(o.phone) || o.phone;
    byPhone.set(phone, [...byPhone.get(phone) || [], o]);
  }
  const others = (o: Order) => (byPhone.get(normalizePhone(o.phone) || o.phone) || []).filter(x => x !== o);
  const search = query.trim().toLowerCase();
  // Un numéro se cherche avec ou sans espaces, en 06… comme en +33 6…
  const digits = search.replace(/[\s.()+-]/g, "").replace(/^(0033|33|0)/, "");
  const matches = (o: Order) => !search ||
    [o.name, o.reference, o.date].join(" ").toLowerCase().includes(search) ||
    (/^\d{4,}$/.test(digits) && (normalizePhone(o.phone) || o.phone).includes(digits));
  const subset = orders.filter(o => category === "all" || o.kind === category);
  const visible = subset.filter(o => (!filter || o.status === filter) && matches(o));
  const pending = subset.filter(o => o.status === "pending").length;
  const cakes = new Map<string, number>();
  for (const o of subset) {
    if (o.kind === "noel" && o.status === "confirmed")
      for (const item of o.items) cakes.set(item.name, (cakes.get(item.name) || 0) + item.quantity);
  }

  return <main>
    <header>
      <span className="brand">Ena’s Kitchen</span>
      {key && <button className="light" onClick={logout} disabled={busy}><LogOut />Déconnexion</button>}
    </header>
    {!key ? <form onSubmit={login}>
      <LockKeyhole />
      <h1>Espace Ena</h1>
      <label>Code d’accès privé
        <input type="password" autoComplete="current-password" name="code" required />
      </label>
      <button disabled={busy}>{busy ? "Connexion…" : "Voir les réservations"}</button>
      {error && <p role="alert">{error}</p>}
    </form> : <>
      <div className="heading">
        <h1>Réservations</h1>
        <button disabled={busy} onClick={() => load(key)} aria-label="Actualiser"><RefreshCw /></button>
      </div>
      <nav>{Object.entries(categories).map(([id, label]) =>
        <button key={id} aria-pressed={category === id} onClick={() => setCategory(id)}>{label}</button>)}</nav>
      <div className="toolbar">
        <input type="search" aria-label="Rechercher" placeholder="Nom, tél., référence" value={query} onChange={e => setQuery(e.target.value)} />
        <select aria-label="État" value={filter} onChange={e => setFilter(e.target.value)}>
          <option value="">Tous les états</option>
          {Object.entries(statuses).map(([id, label]) => <option key={id} value={id}>{label}</option>)}
        </select>
      </div>
      {!!cakes.size && <aside>
        <b>Bûches confirmées · 24 décembre</b>
        <div>{Array.from(cakes, ([name, qty]) => qty + " × " + name).join(" · ")}</div>
      </aside>}
      <p className="info">{pending} à confirmer · {visible.length} résultat{visible.length === 1 ? "" : "s"}</p>
      <p className="info">Contactez le client pour confirmer. Changer l’état ne lui envoie aucun message.</p>
      <p role="status">{busy ? "Mise à jour…" : message}</p>
      {error && <p role="alert">{error}</p>}
      {!visible.length && <aside>Aucune demande à afficher.</aside>}
      <div className="grid">
        {visible.map(o => <article key={o.reference}>
          <div className="heading">
            <b>{categories[o.kind]}</b>
            <span className={o.status}>{statuses[o.status]}</span>
          </div>
          <h2>{o.name}</h2>
          <small>{o.reference} · Reçue le {received.format(o.created)}</small>
          <a className="phone" href={"tel:" + (normalizePhone(o.phone) || o.phone)}><Phone />{formatPhone(o.phone)}</a>
          {others(o).length > 0 && <p className="badge repeat">
            Même numéro : {others(o).map(x => x.reference + " (" + statuses[x.status].toLowerCase() + ")").join(", ")}</p>}
          {o.email && <div>{o.email}</div>}
          <p><b>{formatEventDate(o.date)}</b><br/>
            {o.delivery ? "Livraison · " + o.address : o.kind === "noel" ? "Retrait · Bordeaux Centre" : "Retrait · Atelier"}</p>
          {o.event && <p>{o.event}</p>}
          <ul>{o.items.map(i => <li key={i.name}>{i.quantity} × {i.name}{i.quote && " · sur devis"}</li>)}</ul>
          {o.notes && <p>{o.notes}</p>}
          <strong>{formatPrice(o.total)}{o.items.some(i => i.quote) && " + devis"}</strong>
          <div className="controls">
            <select aria-label={"État de " + o.reference} value={o.status} disabled={busy}
              onChange={e => load(key, "PATCH", {reference: o.reference, status: e.target.value})}>
              {Object.entries(statuses).map(([id, label]) => <option key={id} value={id}>{label}</option>)}
            </select>
            <button disabled={busy} className="light" aria-label={"Supprimer " + o.reference} onClick={() => {
              if (window.confirm("Supprimer définitivement la demande " + o.reference + " de " + o.name + " ?"))
                void load(key, "DELETE", {reference: o.reference});
            }}><Trash2 /></button>
          </div>
        </article>)}
      </div>
    </>}
  </main>;
}
createRoot(document.getElementById("root")!).render(<Inbox />);
