import {
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { createRoot } from "react-dom/client";
import {
  Check,
  Copy,
  Instagram,
  MessageCircle,
  X,
  Plus,
  Minus,
  ZoomIn,
  SlidersHorizontal,
  Maximize,
  Minimize,
  ArrowUpRight,
  ChevronRight,
  ChevronLeft,
} from "lucide-react";
import { recipes } from "./recipes";
import { Viewer } from "./Viewer";
import carte from "./assets/carte.jpg";
import croquis from "./assets/croquis.jpg";
import "./style.css";
import "../registerSW";

import { bindPaper } from "./paper";
import {
  allowTilt,
  feedback,
  reduced,
  rustle,
  unlockSound,
  pulse,
} from "./feedback";
type Panel = "viewer" | "booking" | "zoom" | "settings";
const sheets = [carte, croquis];
const titles = ["La carte", "Les croquis"];
type Box = [number, number, number, number];
// Coordinates on the two unmodified JPEGs, independent of screen size.
function region([x, y, w, h]: Box, side: number) {
  const k = 100 / (side ? 1080 : 1152);
  return {
    left: x * k + "%",
    top: (y * k * 9) / 16 + "%",
    width: w * k + "%",
    height: (h * k * 9) / 16 + "%",
  };
}
const cuts: Box[] = [
  [380, 405, 319, 438],
  [380, 848, 319, 445],
  [380, 1294, 319, 450],
];
const labels: Box[][] = [
  [
    [660, 472, 252, 159],
    [150, 486, 230, 202],
    [699, 641, 220, 186],
    [150, 713, 230, 148],
  ],
  [
    [660, 919, 258, 145],
    [150, 958, 230, 185],
    [699, 1070, 220, 175],
    [150, 1155, 230, 153],
  ],
  [
    [650, 1358, 266, 155],
    [150, 1464, 230, 148],
    [699, 1545, 220, 147],
    [150, 1620, 230, 153],
  ],
];
type SheetProps = {
  side: number;
  open: (id: number, layer?: number) => void;
  book: () => void;
};
function Sheet({ side, open, book }: SheetProps) {
  const alt = side
    ? "Les croquis des trois bûches. Touchez une bûche ou une annotation pour voir sa composition."
    : "Collection bûches 2026. Commandes ouvertes jusqu’au 21 décembre. Je m’occupe du dessert, vous profitez du moment ! 40 € pour 8 parts. Quantités limitées. Retrait le 24 décembre à Bordeaux Centre ou livraison en supplément, 5 €.";
  return (
    <div className="sheet">
      <img draggable={false} src={sheets[side]} alt={alt} />
      <span className="glint" aria-hidden="true" />
      {recipes.map((r, i) => (
        <div key={i}>
          <button
            className="spot cake"
            style={region(
              side ? cuts[i] : [190, 845 + i * 202, 772, 201],
              side,
            )}
            aria-label={r.name + " en 3D · " + r.flavours.join(", ")}
            onClick={() => open(i)}
          />
          {!!side &&
            r.layers.map((l, j) => (
              <button
                key={j}
                className="spot label"
                style={region(labels[i][j], side)}
                aria-label={r.name + " · " + l.title}
                onClick={() => open(i, j)}
              />
            ))}
        </div>
      ))}
      {!side && (
        <>
          <button
            className="spot"
            style={region([175, 1449, 800, 208], 0)}
            aria-label="Préparer ma réservation"
            onClick={book}
          />
          <a
            className="spot ig"
            style={region([65, 1780, 1022, 103], 0)}
            href="https://www.instagram.com/enaskitchen._/"
            target="_blank"
            rel="noreferrer"
            aria-label="Réserver sur Instagram @enaskitchen._"
          />
          <a
            className="spot sms"
            style={region([65, 1883, 1022, 102], 0)}
            href="sms:+33617960640"
            aria-label="Réserver par SMS au 06 17 96 06 40"
          />
        </>
      )}
    </div>
  );
}
function Modal({
  close,
  children,
  panel,
}: {
  close: () => void;
  children: ReactNode;
  panel: Panel;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useLayoutEffect(() => {
    const elem = ref.current!;
    elem.showModal();
    return () => elem.close();
  }, []);
  return (
    <dialog
      ref={ref}
      aria-labelledby="modal-title"
      className={"modal " + panel}
      onCancel={(e) => {
        e.preventDefault();
        close();
      }}
      onClick={(e) => {
        if (e.target === ref.current) close();
      }}
    >
      <div className="inside">
        <button className="circle close" aria-label="Fermer" onClick={close}>
          <X size={21} />
        </button>
        {children}
      </div>
    </dialog>
  );
}

function Booking({ id }: { id: number }) {
  const [counts, setCounts] = useState(recipes.map((_, i) => Number(i === id)));
  const [delivery, setDelivery] = useState(false);
  const [copied, setCopied] = useState(false);
  const [manual, setManual] = useState(false);
  const count = counts.reduce((a, b) => a + b, 0);
  const total = count * 40 + (delivery && count ? 5 : 0);
  const message =
    "Bonjour Ena, pour le 24 décembre 2026, je souhaiterais réserver " +
    counts
      .map((n, i) => (n ? n + " × " + recipes[i].name : ""))
      .filter(Boolean)
      .join(", ") +
    (delivery ? " en livraison" : " à retirer à Bordeaux Centre") +
    ". Pouvez-vous me confirmer la disponibilité ? Merci !";
  useEffect(() => {
    setCopied(false);
    setManual(false);
  }, [message]);
  async function copy() {
    try {
      await navigator.clipboard.writeText(message);
      setCopied(true);
    } catch {
      setManual(true);
    }
  }
  return (
    <>
      <div className="kicker">Noël 2026</div>
      <h2 id="modal-title">Réserver mes bûches</h2>
      <p>
        Jusqu’au 21 décembre, en quantités limitées.
        <br />
        40 € par bûche de 8 parts.
      </p>
      {recipes.map((r, i) => (
        <div className="counter" key={r.name}>
          <strong>{r.name}</strong>
          {[-1, 1].map((n) => (
            <div className="step" key={n}>
              {n === 1 && <output>{counts[i]}</output>}
              <button
                className="circle"
                aria-label={(n === 1 ? "Ajouter " : "Retirer ") + r.name}
                disabled={n === -1 && !counts[i]}
                onClick={() =>
                  setCounts(counts.map((v, j) => (j === i ? v + n : v)))
                }
              >
                {n === 1 ? <Plus /> : <Minus />}
              </button>
            </div>
          ))}
        </div>
      ))}
      <fieldset>
        <legend>Le 24 décembre</legend>
        <label>
          <input
            type="radio"
            name="delivery"
            checked={!delivery}
            onChange={() => setDelivery(false)}
          />
          Retrait à Bordeaux Centre
        </label>
        <label>
          <input
            type="radio"
            name="delivery"
            checked={delivery}
            onChange={() => setDelivery(true)}
          />
          Livraison (+5 €)
        </label>
      </fieldset>
      <div className="total" aria-live="polite">
        Total estimé <strong>{total} €</strong>
      </div>
      <p>
        Envoyez votre demande à Ena par SMS ou copiez-la pour Instagram. Ena
        vous confirmera la disponibilité.
      </p>
      <div className="send">
        {count > 0 ? (
          <a
            className="primary"
            href={
              "sms:+33617960640" +
              (/iPhone|iPad/.test(navigator.userAgent) ? "&" : "?") +
              "body=" +
              encodeURIComponent(message)
            }
          >
            <MessageCircle />
            Préparer le SMS
          </a>
        ) : (
          <button className="primary" disabled>
            Préparer le SMS
          </button>
        )}
        <button className="primary outline" disabled={!count} onClick={copy}>
          {copied ? <Check /> : <Copy />}
          {copied ? "Demande copiée" : "Copier la demande"}
        </button>
      </div>
      {manual && (
        <textarea
          readOnly
          value={message}
          onFocus={(e) => e.target.select()}
          aria-label="Demande à copier"
        />
      )}
      <div className="contacts">
        06 17 96 06 40{" "}
        <a
          href="https://www.instagram.com/enaskitchen._/"
          target="_blank"
          rel="noreferrer"
        >
          <Instagram size={16} />
          @enaskitchen._
        </a>
      </div>
    </>
  );
}

function Velvet() {
  return (
    <svg className="velvet" width="100%" height="100%" aria-hidden="true">
      <defs>
        <image id="scan" href={carte} width="1152" height="2048" />
        <clipPath id="swatch">
          <rect width="470" height="38" />
        </clipPath>
        <pattern
          id="cloth"
          patternUnits="userSpaceOnUse"
          width="470"
          height="76"
        >
          <g clipPath="url(#swatch)">
            <use href="#scan" transform="scale(.64)" />
          </g>
          <g transform="translate(0 76) scale(1 -1)" clipPath="url(#swatch)">
            <use href="#scan" transform="scale(.64)" />
          </g>
        </pattern>
      </defs>
      <rect width="100%" height="100%" fill="url(#cloth)" />
    </svg>
  );
}

function App() {
  const [page, setPage] = useState(0);
  const [panel, setPanel] = useState<Panel | null>(null);
  const [large, setLarge] = useState(0);
  const [id, setId] = useState(0);
  const [initial, setInitial] = useState<number | null>(null);
  const [sound, setSound] = useState(feedback.sound);
  const [haptic, setHaptic] = useState(feedback.haptic);
  const [tilt, setTilt] = useState(false);
  const [notice, setNotice] = useState("");
  const [full, setFull] = useState(false);
  const rail = useRef<HTMLDivElement>(null);
  const zoom = useRef<HTMLDivElement>(null);
  const paper = useRef<ReturnType<typeof bindPaper> | null>(null);
  const exit = useRef<null | (() => void)>(null);
  const focusReturn = useRef<HTMLElement | null>(null);
  useLayoutEffect(() => {
    paper.current = bindPaper(rail.current!, setPage);
    const fullscreen = () => setFull(!!document.fullscreenElement);
    document.addEventListener("fullscreenchange", fullscreen);
    return () => {
      paper.current?.destroy();
      document.removeEventListener("fullscreenchange", fullscreen);
    };
  }, []);
  useEffect(() => {
    const el = rail.current!;
    let baseline: number[] | null = null;
    let received = false;
    const timeout = tilt
      ? window.setTimeout(() => {
          if (!received) {
            setNotice("Aucun capteur détecté.");
            setTilt(false);
          }
        }, 2600)
      : 0;
    function move(e: DeviceOrientationEvent) {
      if (e.beta === null || e.gamma === null || reduced.matches) return;
      received = true;
      baseline ??= [e.beta, e.gamma];
      const angle = (a: number) => Math.min(2.2, Math.max(-2.2, a * 0.1));
      el.style.setProperty("--tilt-x", -angle(e.beta - baseline[0]) + "deg");
      el.style.setProperty("--tilt-y", angle(e.gamma - baseline[1]) + "deg");
    }
    if (tilt) window.addEventListener("deviceorientation", move);
    return () => {
      clearTimeout(timeout);
      window.removeEventListener("deviceorientation", move);
      el.style.removeProperty("--tilt-x");
      el.style.removeProperty("--tilt-y");
    };
  }, [tilt]);
  useLayoutEffect(() => {
    if (panel === "zoom") {
      const el = zoom.current!;
      el.scrollLeft = (el.scrollWidth - el.clientWidth) / 2;
    }
  }, [panel]);
  function close() {
    if (panel === "viewer" && exit.current) {
      exit.current();
      return;
    }
    setPanel(null);
  }
  function show(i: number, layer?: number) {
    setId(i);
    setInitial(layer ?? null);
    setPanel("viewer");
  }
  function open(i: number, layer?: number) {
    focusReturn.current = document.activeElement as HTMLElement;
    paper.current?.turn(1, () => show(i, layer));
  }
  function book() {
    setId(-1);
    setPanel("booking");
  }
  function enlarge(i: number) {
    setLarge(i);
    setPanel("zoom");
  }
  async function fullscreen() {
    try {
      if (document.fullscreenElement) await document.exitFullscreen();
      else if (document.fullscreenEnabled)
        await document.documentElement.requestFullscreen();
      else setFull(!full);
    } catch {
      setFull(!full);
    }
  }
  return (
    <>
      <main className={full ? "reading" : ""}>
        <Velvet />
        <h1 className="sr">Les bûches de Noël 2026 d’Ena</h1>
        <div
          className="rail"
          ref={rail}
          onKeyDown={(e) => {
            if (e.key === "ArrowRight" || e.key === "ArrowLeft") {
              e.preventDefault();
              paper.current?.turn(e.key === "ArrowRight" ? 1 : 0);
            }
          }}
        >
          {sheets.map((_, side) => (
            <section key={side} aria-label={titles[side]}>
              <Sheet side={side} open={open} book={book} />
              <button className="wide-zoom" onClick={() => enlarge(side)}>
                <ZoomIn />
                {titles[side]}
              </button>
            </section>
          ))}
          <canvas className="turn" aria-hidden="true" />
        </div>
        <footer className="dock">
          <div className="noel-context">
            <a className="home-link" href="/"><ChevronLeft/>Accueil</a>
            <div className="hintline" aria-live="polite">
            <span className="dots" aria-hidden="true">
              <i className={page === 0 ? "on" : ""} />
              <i className={page === 1 ? "on" : ""} />
            </span>
            {page
              ? "Touchez un croquis"
              : "Touchez une bûche · 3D"}
            </div>
          </div>
          <div className="actions">
            <nav aria-label="Feuilleter le menu">
              <button
                aria-pressed={page === 0}
                onClick={() => paper.current?.turn(0)}
              >
                <ChevronLeft />
                La carte
              </button>
              <button
                aria-pressed={page === 1}
                onClick={() => paper.current?.turn(1)}
              >
                Les croquis
                <ChevronRight />
              </button>
            </nav>
            <button
              className="zoom-button"
              aria-label="Agrandir la planche"
              onClick={() => enlarge(page)}
            >
              <ZoomIn />
            </button>
            <button aria-label="Réglages" onClick={() => setPanel("settings")}>
              <SlidersHorizontal />
            </button>
            <button
              aria-label={document.fullscreenEnabled
                ? (full ? "Quitter le plein écran" : "Plein écran")
                : (full ? "Quitter le mode lecture" : "Mode lecture")}
              aria-pressed={full}
              onClick={fullscreen}
            >
              {full ? <Minimize /> : <Maximize />}
            </button>
            <button className="reserve" onClick={book}>
              Réserver
              <ArrowUpRight />
            </button>
          </div>
        </footer>
      </main>
      {panel && (
        <Modal panel={panel} key={panel} close={close}>
          {panel === "viewer" && (
            <Viewer
              key={id}
              id={id}
              initial={initial}
              change={show}
              exit={exit}
              leave={() => {
                setPanel(null);
                requestAnimationFrame(() => {
                  const original = focusReturn.current;
                  const destination =
                    original?.isConnected &&
                    !original.closest("[inert]") &&
                    original !== document.body
                      ? original
                      : rail.current?.querySelectorAll<HTMLButtonElement>(
                          ".cake",
                        )[id + 3];
                  destination?.focus({ preventScroll: true });
                });
              }}
              book={() => setPanel("booking")}
            />
          )}
          {panel === "booking" && <Booking id={id} />}
          {panel === "zoom" && (
            <div ref={zoom} className="pan">
              <h2 className="sr" id="modal-title">
                {titles[large]}
              </h2>
              <Sheet side={large} open={open} book={book} />
            </div>
          )}
          {panel === "settings" && (
            <>
              <h2 id="modal-title">Réglages</h2>
              <label>
                Son du papier
                <input
                  type="checkbox"
                  checked={sound}
                  disabled={!window.AudioContext}
                  onChange={() => {
                    feedback.sound = !sound;
                    setSound(!sound);
                    unlockSound();
                    rustle();
                  }}
                />
              </label>
              <label>
                Vibrations
                <input
                  type="checkbox"
                  checked={haptic && !!navigator.vibrate && !reduced.matches}
                  disabled={!navigator.vibrate || reduced.matches}
                  onChange={() => {
                    feedback.haptic = !haptic;
                    setHaptic(!haptic);
                    pulse(12);
                  }}
                />
              </label>
              <label>
                Inclinaison de la carte
                <input
                  type="checkbox"
                  checked={tilt}
                  disabled={reduced.matches}
                  onChange={async () => {
                    setNotice("");
                    if (tilt) setTilt(false);
                    else if (await allowTilt()) setTilt(true);
                    else
                      setNotice(
                        "Inclinaison indisponible ou non autorisée sur cet appareil.",
                      );
                  }}
                />
              </label>
              <p role="status">
                {notice ||
                  (reduced.matches
                    ? "Animations réduites selon les réglages de votre appareil."
                    : "Les effets disponibles dépendent de votre appareil.")}
              </p>
              <button className="primary" onClick={close}>
                Retour au menu
              </button>
            </>
          )}
        </Modal>
      )}
    </>
  );
}
createRoot(document.getElementById("root")!).render(<App />);
