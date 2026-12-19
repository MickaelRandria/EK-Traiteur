import { useEffect, useRef, useState, type FormEvent } from "react";
import { createRoot } from "react-dom/client";
import { LockKeyhole, LogOut, Phone, RefreshCw, Trash2 } from "lucide-react";
import { cakesWith, formatPhone, interestLabels, maxCakes, normalizePhone, statuses, type Order } from "../reservations";
import { formatEventDate, formatPrice } from "../utils/order";
import { departureReasons, statEvents, type DepartureReason, type StatEvent, type Stats } from "../stats";
import "./style.css";

const categories = { all: "Toutes", noel: "Bûches de Noël", traiteur: "Traiteur" };
const received = new Intl.DateTimeFormat("fr-FR", {
  timeZone: "Europe/Paris", dateStyle: "short", timeStyle: "short",
});
const clock = new Intl.DateTimeFormat("fr-FR", { timeZone: "Europe/Paris", timeStyle: "short" });
const REFRESH = 60_000;
// Les demandes à confirmer d’abord, puis les plus récentes.
const byPriority = (a: Order, b: Order) =>
  Number(b.status === "pending") - Number(a.status === "pending") || b.created - a.created;

const dayLabel = (day: string) => new Intl.DateTimeFormat("fr-FR", { timeZone: "UTC", weekday: "short", day: "numeric", month: "short" })
  .format(new Date(day + "T12:00:00Z"));
const percent = (part: number, whole: number) => whole ? Math.round(part / whole * 100) + " %" : "–";

// Onglet « Données » : compteurs maison, totaux par jour, sans aucune donnée de visiteur.
function Data({ stats, wishes, error }: { stats?: Stats; wishes: readonly (readonly [string, number])[]; error: string }) {
  if (error) return <p role="alert">{error}</p>;
  if (!stats) return <p role="status">Chargement des données…</p>;
  const days = Object.keys(stats.days).sort().reverse();
  const total = (event: StatEvent) => days.reduce((n, d) => n + (stats.days[d][event] ?? 0), 0);
  const today = days[0];
  const arrivals = total("qr") + total("insta") + total("wa") + total("carte");
  const shown: StatEvent[] = ["qr", "insta", "carte", "accueil", "formulaire", "demande"];
  return <div className="data">
    <section className="stock" aria-label="Scans du QR code">
      <div><b>{total("qr")}</b> scan{total("qr") > 1 ? "s" : ""} du QR code</div>
      <div>dont <b>{today ? stats.days[today].qr ?? 0 : 0}</b> aujourd’hui · comptés depuis le {dayLabel(stats.since)}</div>
    </section>
    <div className="figures">
      {shown.map(e => <div key={e}><b>{total(e)}</b><span>{statEvents[e]}</span></div>)}
    </div>
    <aside>
      <b>Parcours sur la carte de Noël</b>
      <div>{arrivals} arrivée{arrivals > 1 ? "s" : ""} → {total("formulaire")} formulaire{total("formulaire") > 1 ? "s" : ""} ouvert{total("formulaire") > 1 ? "s" : ""} ({percent(total("formulaire"), arrivals)})
        → {total("demande")} demande{total("demande") > 1 ? "s" : ""} ({percent(total("demande"), total("formulaire"))} des formulaires)</div>
    </aside>
    {wishes.some(([, n]) => n) && <aside className="wishes">
      <b>Sondage · prochaine occasion</b>
      <div>{wishes.map(([label, n]) => label + " : " + n).join(" · ")}</div>
    </aside>}
    <Departures stats={stats} shown={total("depart")} />
    {!!days.length && <table>
      <thead><tr><th>Jour</th><th>QR</th><th>Insta</th><th>Carte</th><th>Formul.</th><th>Demandes</th></tr></thead>
      <tbody>{days.slice(0, 14).map(d => <tr key={d}><td>{dayLabel(d)}</td>
        {(["qr", "insta", "carte", "formulaire", "demande"] as StatEvent[]).map(e => <td key={e}>{stats.days[d][e] ?? 0}</td>)}</tr>)}</tbody>
    </table>}
    <p className="info">Un même visiteur est compté à chaque visite : rien ne permet de le reconnaître (ni cookie, ni identifiant).
      Les scans d’avant la mise en place se lisent dans Vercel, onglet Analytics, ligne /qr.</p>
  </div>;
}

// Réponses à la pop-in de départ : ce qui a retenu ceux qui ont fermé le formulaire sans réserver.
function Departures({ stats, shown }: { stats: Stats; shown: number }) {
  const list = stats.departures ?? [];
  if (!list.length && !shown) return null;
  const byReason = (id: DepartureReason) => list.filter(d => d.reason === id).length;
  const notes = list.filter(d => d.note);
  return <aside className="departs">
    <b>Pourquoi ils partent sans réserver</b>
    <div>{shown} pop-in{shown > 1 ? "s" : ""} affichée{shown > 1 ? "s" : ""} → {list.length} réponse{list.length > 1 ? "s" : ""} ({percent(list.length, shown)})</div>
    <ul className="reasons">
      {(Object.keys(departureReasons) as DepartureReason[]).map(id =>
        <li key={id}><span>{departureReasons[id]}</span><b>{byReason(id)}</b></li>)}
    </ul>
    {!!notes.length && <>
      <b>Leurs mots</b>
      <ul className="notes">{notes.slice(0, 40).map(d => <li key={d.at + d.reason}>
        <small>{received.format(d.at)} · {departureReasons[d.reason] ?? d.reason}</small>
        <q>{d.note}</q>
      </li>)}</ul>
    </>}
  </aside>;
}

function Inbox() {
  const [key, setKey] = useState("");
  const [orders, setOrders] = useState<Order[]>([]);
  const [category, setCategory] = useState("all");
  const [filter, setFilter] = useState("");
  const [query, setQuery] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [updated, setUpdated] = useState<number>();
  const [view, setView] = useState<"orders" | "data">("orders");
  const [stats, setStats] = useState<Stats>();
  const [statsError, setStatsError] = useState("");
  const running = useRef(false);
  const seen = useRef<Set<string>>(undefined);

  function logout() {
    setKey("");
    setOrders([]);
    setQuery("");
    setError("");
    setFilter("");
    setCategory("all");
    setMessage("");
    setUpdated(undefined);
    setView("orders");
    setStats(undefined);
    seen.current = undefined;
  }

  // auto : actualisation de fond, sans bloquer les boutons ni effacer un message.
  async function load(code: string, method = "GET", data?: object, auto = false) {
    if (running.current) return;
    running.current = true;
    if (!auto) {
      setError("");
      setMessage("");
      setBusy(true);
    }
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
      const list: Order[] = result.orders;
      const fresh = seen.current ? list.filter(o => !seen.current!.has(o.reference)).length : 0;
      seen.current = new Set(list.map(o => o.reference));
      setKey(code);
      setOrders(list);
      setUpdated(Date.now());
      if (fresh) setMessage(fresh + (fresh > 1 ? " nouvelles demandes" : " nouvelle demande"));
      else if (!auto) setMessage(method === "GET" ? "Liste à jour" : "Modification enregistrée");
      if (auto) setError("");
    } catch {
      setError(auto ? "Actualisation automatique impossible. Nouvel essai dans une minute."
        : "Impossible de vérifier la mise à jour. Réessayez en ligne.");
    } finally {
      running.current = false;
      setBusy(false);
    }
  }

  async function loadStats(code: string) {
    setStatsError("");
    try {
      const response = await fetch("/api/stats", { cache: "no-store", signal: AbortSignal.timeout(20000),
        headers: { Authorization: "Bearer " + code } });
      const result = await response.json();
      if (response.status === 401) logout();
      if (!response.ok || typeof result.days !== "object") setStatsError(result.error || "Données indisponibles.");
      else setStats(result);
    } catch {
      setStatsError("Impossible de charger les données. Réessayez en ligne.");
    }
  }
  useEffect(() => { if (key && view === "data") void loadStats(key); }, [key, view, updated]);

  // Une fois connecté : actualiser chaque minute quand la page est visible, et au retour sur la page.
  useEffect(() => {
    if (!key) return;
    const refresh = () => { if (document.visibilityState === "visible") void load(key, "GET", undefined, true); };
    const timer = window.setInterval(refresh, REFRESH);
    document.addEventListener("visibilitychange", refresh);
    window.addEventListener("focus", refresh);
    return () => {
      clearInterval(timer);
      document.removeEventListener("visibilitychange", refresh);
      window.removeEventListener("focus", refresh);
    };
  }, [key]);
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
  const visible = subset.filter(o => (!filter || o.status === filter) && matches(o)).sort(byPriority);
  const pending = subset.filter(o => o.status === "pending").length;
  // Stock du 24 : seules les bûches acceptées comptent, quels que soient les filtres.
  const accepted = cakesWith(orders, "confirmed");
  // Sondage « prochaine occasion », sur toutes les demandes.
  const wishes = Object.entries(interestLabels)
    .map(([id, label]) => [label, orders.filter(o => o.interests?.includes(id as never)).length] as const)
    .filter(([label, n]) => n || !label.includes("ancien"));
  const waiting = cakesWith(orders, "pending");
  const left = maxCakes - accepted;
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
        <h1>{view === "data" ? "Données" : "Réservations"}</h1>
        <button disabled={busy} onClick={() => load(key)} aria-label="Actualiser"><RefreshCw /></button>
      </div>
      <nav className="views">
        <button aria-pressed={view === "orders"} onClick={() => setView("orders")}>Réservations</button>
        <button aria-pressed={view === "data"} onClick={() => setView("data")}>Données</button>
      </nav>
      {view === "data" ? <Data stats={stats} wishes={wishes} error={statsError} /> : <>
      <section className="stock" aria-label="Bûches du 24 décembre">
        <div><b>{accepted}</b> sur {maxCakes} bûches acceptées</div>
        <div>{left >= 0 ? <>{left} restante{left > 1 ? "s" : ""} sur le site</> : <>{-left} de plus que prévu</>} · <b>{waiting}</b> en attente de réponse</div>
        <div className="meter" aria-hidden="true">
          <span style={{ width: Math.min(100, accepted / maxCakes * 100) + "%" }} />
          <span className="waiting" style={{ width: Math.min(100 - Math.min(100, accepted / maxCakes * 100), waiting / maxCakes * 100) + "%" }} />
        </div>
      </section>
      <nav>{Object.entries(categories).map(([id, label]) =>
        <button key={id} aria-pressed={category === id} onClick={() => setCategory(id)}>{label}</button>)}</nav>
      <div className="toolbar">
        <input type="search" aria-label="Rechercher" placeholder="Nom, tél., référence" value={query} onChange={e => setQuery(e.target.value)} />
        <select aria-label="État" value={filter} onChange={e => setFilter(e.target.value)}>
          <option value="">Tous les états</option>
          {Object.entries(statuses).map(([id, label]) => <option key={id} value={id}>{label}</option>)}
        </select>
      </div>
      {wishes.some(([, n]) => n) && <aside className="wishes">
        <b>Sondage · prochaine occasion</b>
        <div>{wishes.map(([label, n]) => label + " : " + n).join(" · ")}</div>
      </aside>}
      {!!cakes.size && <aside>
        <b>Bûches confirmées · 24 décembre</b>
        <div>{Array.from(cakes, ([name, qty]) => qty + " × " + name).join(" · ")}</div>
      </aside>}
      <p className="info"><span className={pending ? "count pending" : "count"}>{pending} demande{pending > 1 ? "s" : ""} à confirmer</span>
        {" "}· {visible.length} résultat{visible.length === 1 ? "" : "s"}
        {updated && <> · mise à jour à {clock.format(updated)}, automatique chaque minute</>}</p>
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
          {!!o.interests?.length && <p className="badge wish">
            Avis pour la suite : {o.interests.map(i => interestLabels[i] ?? i).join(", ")}</p>}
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
    </>}
  </main>;
}
createRoot(document.getElementById("root")!).render(<Inbox />);
