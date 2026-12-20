import { useState } from "react";
import { Download } from "lucide-react";
import { closingTime, interestLabels, maxCakes, normalizePhone, type Order } from "../reservations";
import { recipes } from "../noel/recipes";
import { channelLabels, channels, channelsFrom, dayOf, departureReasons, type Channel, type DepartureReason,
  type StatEvent, type Stats } from "../stats";

// Onglet « Données » : compteurs maison (totaux par jour, sans donnée de visiteur) et réservations de bûches.
const received = new Intl.DateTimeFormat("fr-FR", { timeZone: "Europe/Paris", dateStyle: "short", timeStyle: "short" });
const dayLabel = (day: string) => new Intl.DateTimeFormat("fr-FR", { timeZone: "UTC", weekday: "short", day: "numeric", month: "short" })
  .format(new Date(day + "T12:00:00Z"));
const euros = (n: number) => n.toLocaleString("fr-FR", { maximumFractionDigits: 2, minimumFractionDigits: Number.isInteger(n) ? 0 : 2 }) + " €";
const pct = (part: number, whole: number) => whole && part <= whole ? Math.round(part / whole * 100) + " %" : "–";
const pct1 = (part: number, whole: number) => whole && part <= whole ? (part / whole * 100).toLocaleString("fr-FR", { maximumFractionDigits: 1 }) + " %" : "–";
const share = (part: number, whole: number) => whole ? Math.min(100, part / whole * 100) : 0;
const plural = (n: number, word: string, many = word + "s") => n + " " + (n > 1 ? many : word);
const cakesOf = (o: Order) => o.items.reduce((n, i) => n + i.quantity, 0);
const HOUR = 3_600_000;
function duration(ms: number) {
  const hours = Math.max(0, ms) / HOUR;
  if (hours < 1) return Math.max(1, Math.round(hours * 60)) + " min";
  if (hours < 48) return Math.floor(hours) + " h " + String(Math.round(hours % 1 * 60)).padStart(2, "0");
  return Math.round(hours / 24) + " j";
}
function countdown(ms: number) {
  if (ms <= 0) return "Closes";
  const days = Math.floor(ms / (24 * HOUR)), hours = Math.floor(ms % (24 * HOUR) / HOUR);
  return days ? days + " j " + hours + " h" : hours ? hours + " h " + Math.floor(ms % HOUR / 60_000) + " min" : Math.ceil(ms / 60_000) + " min";
}

// Mini-courbe, valeurs dans l’ordre chronologique.
function Spark({ values }: { values: number[] }) {
  if (values.length < 2) return null;
  const max = Math.max(1, ...values);
  const points = values.map((v, i) => (i / (values.length - 1) * 100).toFixed(1) + "," + (26 - v / max * 23).toFixed(1)).join(" ");
  return <svg className="spark" viewBox="0 0 100 28" preserveAspectRatio="none" aria-hidden="true">
    <polyline points={points} vectorEffect="non-scaling-stroke" /></svg>;
}

// Barre horizontale : valeur sur un maximum.
const Bar = ({ value, max, tone = "" }: { value: number; max: number; tone?: string }) =>
  <div className={"track " + tone} aria-hidden="true">{value > 0 && <div className="fill" style={{ width: share(value, max) + "%" }} />}</div>;

const periods = { today: "Aujourd’hui", week: "7 jours", all: "Depuis le début" } as const;
type Period = keyof typeof periods;
const columns: { id: StatEvent; label: string }[] = [
  { id: "qr", label: "QR" }, { id: "insta", label: "Insta" }, { id: "wa", label: "WhatsApp" },
  { id: "carte", label: "Carte" }, { id: "accueil", label: "Accueil" }, { id: "formulaire", label: "Formulaires" },
];

function download(rows: string[][], name: string) {
  const csv = "\uFEFF" + rows.map(r => r.map(c => /[;"\n]/.test(c) ? '"' + c.replace(/"/g, '""') + '"' : c).join(";")).join("\n");
  const link = Object.assign(document.createElement("a"), {
    href: URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" })), download: name,
  });
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 1000);
}

export function Skeleton() {
  return <div className="data" aria-busy="true">
    <p role="status" className="sr">Chargement des données…</p>
    <section className="kpis" aria-hidden="true">{[0, 1, 2, 3].map(i =>
      <div key={i} className={i === 3 ? "kpi light" : "kpi"}><span className="sk short" /><span className="sk big" /></div>)}</section>
    <div className="cards" aria-hidden="true">{[0, 1].map(i => <section key={i} className="card">
      <span className="sk short" /><span className="sk" /><span className="sk" style={{ width: "45%" }} /><span className="sk" style={{ width: "15%" }} />
    </section>)}</div>
  </div>;
}

export function Data({ stats, orders, error }: { stats?: Stats; orders: Order[]; error: string }) {
  const [period, setPeriod] = useState<Period>("all");
  const [allDays, setAllDays] = useState(false);
  const [allNotes, setAllNotes] = useState(false);
  if (error && !stats) return <p role="alert">{error}</p>;
  if (!stats) return <Skeleton />;

  const now = Date.now();
  const today = dayOf(now);
  const week = dayOf(now - 6 * 24 * HOUR);
  const inPeriod = (day: string) => period === "all" || (period === "today" ? day === today : day >= week);
  const allKnown = Object.keys(stats.days).sort().reverse();
  const days = allKnown.filter(inPeriod);
  const total = (event: StatEvent) => days.reduce((n, d) => n + (stats.days[d][event] ?? 0), 0);

  // Réservations de bûches : toutes pour le stock, celles de la période pour le reste.
  const cakesAll = orders.filter(o => o.kind === "noel");
  const cakes = cakesAll.filter(o => inPeriod(dayOf(o.created)));
  const confirmedAll = cakesAll.filter(o => o.status === "confirmed");
  const accepted = confirmedAll.reduce((n, o) => n + cakesOf(o), 0);
  const waiting = cakesAll.filter(o => o.status === "pending").reduce((n, o) => n + cakesOf(o), 0);
  const confirmed = cakes.filter(o => o.status === "confirmed");
  const pending = cakes.filter(o => o.status === "pending");
  const cancelled = cakes.filter(o => o.status === "cancelled");
  const revenue = confirmed.reduce((n, o) => n + o.total, 0);
  const left = maxCakes - accepted;
  const ordersOn = (day: string) => cakesAll.filter(o => dayOf(o.created) === day).length;
  const last7 = Array.from({ length: 7 }, (_, i) => dayOf(now - (6 - i) * 24 * HOUR));
  const revenueTrend = last7.map(d => confirmedAll.filter(o => dayOf(o.created) <= d).reduce((n, o) => n + o.total, 0));

  // Parcours et canaux : seulement les demandes reçues depuis que les compteurs existent.
  const counted = cakes.filter(o => dayOf(o.created) >= stats.since);
  const visits = (c: Channel) => total(c);
  const visitors = channels.reduce((n, c) => n + visits(c), 0);
  const forms = total("formulaire");
  const byChannel = channels.map(c => ({ c, visits: visits(c), orders: counted.filter(o => o.channel === c).length }))
    .sort((a, b) => b.visits - a.visits || b.orders - a.orders);
  const untracked = counted.filter(o => !o.channel).length;
  const topVisits = Math.max(1, ...byChannel.map(r => r.visits));
  const leader = byChannel.find(r => r.orders) && [...byChannel].sort((a, b) => b.orders - a.orders)[0];

  // Ventes.
  const flavours = recipes.map(r => ({ name: r.name, n: confirmed.reduce((n, o) => n + (o.items.find(i => i.name === r.name)?.quantity ?? 0), 0) }))
    .sort((a, b) => b.n - a.n);
  const topFlavour = Math.max(1, ...flavours.map(f => f.n));
  const deliveries = confirmed.filter(o => o.delivery).length;
  const answered = cakes.filter(o => o.answered);
  const delay = answered.length ? answered.reduce((n, o) => n + o.answered! - o.created, 0) / answered.length : undefined;
  const phones = new Map<string, number>();
  for (const o of cakes) if (o.status !== "cancelled") {
    const phone = normalizePhone(o.phone) || o.phone;
    phones.set(phone, (phones.get(phone) ?? 0) + 1);
  }
  const loyal = [...phones.values()].filter(n => n > 1).length;
  const requested = cakes.filter(o => o.status !== "cancelled").reduce((n, o) => n + cakesOf(o), 0);
  const held = cakes.length - cancelled.length;

  // Départs sans réserver.
  const departures = (stats.departures ?? []).filter(d => inPeriod(dayOf(d.at)));
  const reasons = (Object.keys(departureReasons) as DepartureReason[])
    .map(id => ({ id, n: departures.filter(d => d.reason === id).length })).sort((a, b) => b.n - a.n);
  const topReason = Math.max(1, ...reasons.map(r => r.n));
  const notes = departures.filter(d => d.note);
  const shownPopins = total("depart");

  // Sondage, sur toutes les demandes de bûches.
  const wishes = Object.entries(interestLabels)
    .map(([id, label]) => ({ label, n: cakes.filter(o => o.interests?.includes(id as never)).length }))
    .filter(w => w.n || !w.label.includes("ancien")).sort((a, b) => b.n - a.n);
  const topWish = Math.max(1, ...wishes.map(w => w.n));
  const voters = cakes.filter(o => o.interests?.length).length;

  // Jour par jour.
  const tableDays = allDays ? days : days.slice(0, 7);
  const best = tableDays.reduce<string | undefined>((b, d) => !b || ordersOn(d) > ordersOn(b) ? d : b, undefined);
  const exportRows = [["Jour", ...columns.map(c => c.label), "Demandes"],
    ...days.map(d => [d, ...columns.map(c => String(stats.days[d][c.id] ?? 0)), String(ordersOn(d))])];
  const closing = closingTime - now;

  return <div className="data">
    <div className="filters">
      <div role="group" aria-label="Période" className="period">
        {(Object.keys(periods) as Period[]).map(p =>
          <button key={p} aria-pressed={period === p} onClick={() => setPeriod(p)}>{p === "all" ? "Depuis le " + dayLabel(stats.since) : periods[p]}</button>)}
      </div>
      <button className="outline" onClick={() => download(exportRows, "ek-donnees-" + today + ".csv")}><Download />Exporter en CSV</button>
    </div>
    {error && <p role="alert">{error}</p>}

    <section className="kpis" aria-label="Chiffres clés">
      <div className="kpi">
        <span>Demandes reçues</span>
        <b>{cakes.length}</b>
        <div className="row"><small className="chip">+{ordersOn(today)} aujourd’hui</small><Spark values={last7.map(ordersOn)} /></div>
      </div>
      <div className="kpi">
        <span>Bûches confirmées · 24 déc.</span>
        <b>{accepted}<small> / {maxCakes}</small></b>
        <div className="meter" aria-hidden="true">
          <span style={{ width: share(accepted, maxCakes) + "%" }} />
          <span className="waiting" style={{ width: Math.min(100 - share(accepted, maxCakes), share(waiting, maxCakes)) + "%" }} />
        </div>
        <small>{waiting} en attente de réponse · {left >= 0 ? plural(left, "restante") : -left + " de plus que prévu"}</small>
      </div>
      <div className="kpi">
        <span>Chiffre d’affaires confirmé</span>
        <b>{euros(revenue)}</b>
        <div className="row"><small>{confirmed.length ? euros(Math.round(revenue / confirmed.length * 100) / 100) + " par commande" : "Aucune commande confirmée"}</small>
          <Spark values={revenueTrend} /></div>
      </div>
      <div className="kpi light">
        <span>Clôture des commandes</span>
        <b>{countdown(closing)}</b>
        <small>{closing > 0 ? "Lundi 21 déc. à minuit · " : ""}{left > 0 ? (waiting >= left ? "les demandes en attente suffisent à faire le plein"
          : plural(left - waiting, "bûche") + " encore à placer") : "les 15 bûches sont confirmées"}</small>
      </div>
    </section>

    <div className="cards">
      <section className="card" aria-labelledby="parcours">
        <h2 id="parcours">Parcours des visiteurs</h2>
        <p className="sub">Toutes arrivées confondues, accueil compris · une visite par onglet ouvert</p>
        <div className="funnel">
          <div><div className="line"><span>Visiteurs</span><b>{visitors}</b></div><Bar value={visitors} max={visitors} /></div>
          <div><div className="line"><span>Ont ouvert le formulaire</span><span><b>{forms}</b> · {pct(forms, visitors)}</span></div><Bar value={forms} max={visitors} tone="mid" /></div>
          <div><div className="line"><span>Ont envoyé une demande</span><span><b>{counted.length}</b>{counted.length <= forms && forms ? " · " + pct(counted.length, forms) + " des formulaires" : ""}</span></div><Bar value={counted.length} max={visitors} tone="soft" /></div>
        </div>
        <p className="foot">{visitors && counted.length <= visitors ? <><b>{pct1(counted.length, visitors).replace(" %", "")} visiteurs sur 100</b> finissent par réserver.</>
          : visitors ? "Plus de demandes que de visites comptées : certaines datent d’avant les compteurs." : "Pas encore de visite sur cette période."}</p>
      </section>

      <section className="card" aria-labelledby="canaux">
        <h2 id="canaux">D’où viennent les commandes</h2>
        <p className="sub">{leader ? channelLabels[leader.c] + " amène le plus de demandes" : "Provenance des demandes notée depuis le " + dayLabel(channelsFrom)}</p>
        <div className="scroll"><table className="t channels">
          <thead><tr><th scope="col">Canal</th><th scope="col">Visiteurs</th><th scope="col">Demandes</th><th scope="col">Conversion</th></tr></thead>
          <tbody>
            {byChannel.map(r => <tr key={r.c}>
              <th scope="row"><div>{channelLabels[r.c]}</div>
                {r.c === "carte" && allKnown.some(d => d < channelsFrom) && <small>avant le {dayLabel(channelsFrom)} : surtout la story Instagram</small>}
                <Bar value={r.visits} max={topVisits} tone="thin" /></th>
              <td>{r.visits}</td><td><b>{r.orders}</b></td><td>{r.orders ? pct1(r.orders, r.visits) : "–"}</td>
            </tr>)}
            {!!untracked && <tr><th scope="row"><div>Provenance inconnue</div><small>demandes d’avant le {dayLabel(channelsFrom)}</small></th>
              <td>–</td><td><b>{untracked}</b></td><td>–</td></tr>}
          </tbody>
          <tfoot><tr><th scope="row">Total</th><td>{visitors}</td><td>{counted.length}</td><td>{pct1(counted.length, visitors)}</td></tr></tfoot>
        </table></div>
      </section>
    </div>

    <section aria-labelledby="ventes">
      <h2 id="ventes" className="title">Ventes</h2>
      <div className="minis">
        <div className="card mini">
          <span className="label">Parfums confirmés</span>
          {flavours.map(f => <div key={f.name}><div className="line"><span>{f.name}</span><b>{f.n}</b></div><Bar value={f.n} max={topFlavour} /></div>)}
        </div>
        <div className="card mini">
          <span className="label">Retrait ou livraison</span>
          <div className="split" aria-hidden="true"><span style={{ width: share(confirmed.length - deliveries, confirmed.length) + "%" }} />
            <span className="alt" style={{ width: share(deliveries, confirmed.length) + "%" }} /></div>
          <div className="line"><span><b>{confirmed.length - deliveries}</b> retrait{confirmed.length - deliveries > 1 ? "s" : ""}</span>
            <span><b>{deliveries}</b> livraison{deliveries > 1 ? "s" : ""}</span></div>
          <small>Commandes confirmées</small>
        </div>
        <div className="card mini">
          <span className="label">Suivi des demandes</span>
          <div className="split" aria-hidden="true"><span className="ok" style={{ width: share(confirmed.length, cakes.length) + "%" }} />
            <span className="wait" style={{ width: share(pending.length, cakes.length) + "%" }} />
            <span className="off" style={{ width: share(cancelled.length, cakes.length) + "%" }} /></div>
          <div className="legend"><span><b>{confirmed.length}</b> confirmée{confirmed.length > 1 ? "s" : ""}</span>
            <span><b>{pending.length}</b> à confirmer</span><span><b>{cancelled.length}</b> annulée{cancelled.length > 1 ? "s" : ""}</span></div>
          <small>{delay !== undefined ? <>Réponse en <b>{duration(delay)}</b> en moyenne</> : "Délai de réponse mesuré à partir du " + dayLabel(channelsFrom)}</small>
        </div>
        <div className="card mini">
          <span className="label">Clients fidèles</span>
          <b className="big">{loyal}</b>
          <span>{loyal > 1 ? "clients ont" : "client a"} fait plusieurs demandes</span>
          <small>{plural(requested, "bûche")} demandée{requested > 1 ? "s" : ""}{held ? ", " + (requested / held).toLocaleString("fr-FR", { maximumFractionDigits: 1 }) + " par demande" : ""}</small>
        </div>
      </div>
    </section>

    <div className="pair">
      {(!!shownPopins || !!departures.length) && <section className="card departs" aria-labelledby="departs">
        <h2 id="departs">Pourquoi ils partent sans réserver</h2>
        <p className="sub">{plural(shownPopins, "fenêtre")} de départ affichée{shownPopins > 1 ? "s" : ""} · {plural(departures.length, "réponse")} ({pct(departures.length, shownPopins)})</p>
        <ul className="reasons">{reasons.map(r => <li key={r.id}><span>{departureReasons[r.id]}</span><Bar value={r.n} max={topReason} />
          <span className="num"><b>{r.n}</b> · {pct(r.n, departures.length)}</span></li>)}</ul>
        {!!notes.length && <>
          <h3>Leurs mots</h3>
          <ul className="notes">{(allNotes ? notes : notes.slice(0, 3)).map(d => <li key={d.at + d.reason}>
            <q>{d.note}</q><small>{received.format(d.at)} · {departureReasons[d.reason] ?? d.reason}</small></li>)}</ul>
          {notes.length > 3 && <button className="link" onClick={() => setAllNotes(!allNotes)}>
            {allNotes ? "Voir moins" : "Voir les " + notes.length + " messages"}</button>}
        </>}
      </section>}
      <section className="card" aria-labelledby="sondage">
        <h2 id="sondage">Prochaine occasion</h2>
        <p className="sub">Sondage après commande · plusieurs choix possibles</p>
        <div className="bars">{wishes.map(w => <div key={w.label}><div className="line"><span>{w.label}</span><b>{w.n}</b></div><Bar value={w.n} max={topWish} /></div>)}</div>
        <p className="foot">{plural(voters, "client")} sur {cakes.length} {voters > 1 ? "ont" : "a"} répondu.</p>
      </section>
    </div>

    {!!days.length && <section className="card" aria-labelledby="jours">
      <div className="line"><h2 id="jours">Jour par jour</h2><span className="sub">le meilleur jour en gras</span></div>
      <div className="scroll">
        <table className="t days">
          <thead><tr><th scope="col">Jour</th>{columns.map(c => <th key={c.id} scope="col">{c.label}</th>)}<th scope="col">Demandes</th></tr></thead>
          <tbody>{tableDays.map(d => <tr key={d} className={d === best && ordersOn(d) ? "best" : ""}>
            <th scope="row">{d === today ? "Aujourd’hui" : dayLabel(d)}</th>
            {columns.map(c => <td key={c.id}>{stats.days[d][c.id] ?? 0}</td>)}<td className="accent">{ordersOn(d)}</td></tr>)}</tbody>
          <tfoot><tr><th scope="row">Total {tableDays.length > 1 ? plural(tableDays.length, "jour") : ""}</th>
            {columns.map(c => <td key={c.id}>{tableDays.reduce((n, d) => n + (stats.days[d][c.id] ?? 0), 0)}</td>)}
            <td className="accent">{tableDays.reduce((n, d) => n + ordersOn(d), 0)}</td></tr></tfoot>
        </table>
      </div>
      {days.length > 7 && <button className="link" onClick={() => setAllDays(!allDays)}>{allDays ? "Afficher 7 jours" : "Afficher les " + days.length + " jours"}</button>}
    </section>}

    <p className="info">Un visiteur compte une fois par visite (onglet ouvert), sans cookie ni identifiant.
      Depuis le {dayLabel(channelsFrom)}, une visite ouverte depuis l’appli Instagram compte pour Instagram, quel que soit le lien.
      Les chiffres de vente viennent des réservations enregistrées.</p>
  </div>;
}
