import {
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { createRoot } from "react-dom/client";
import {
  X,
  ZoomIn,
  SlidersHorizontal,
  Maximize,
  Minimize,
  ArrowUpRight,
  ChevronRight,
  ChevronLeft,
  Instagram,
} from "lucide-react";
import { closingTime, instagramDM } from "../reservations";
import { Booking } from "./Booking";
import { Depart } from "./Depart";
import { recipes } from "./recipes";
import { Viewer } from "./Viewer";
import carte from "./assets/carte.jpg";
import croquis from "./assets/croquis.jpg";
import "./style.css";
import "../registerSW";
import { cakeSlugs, step } from "../analytics";

import { bindPaper } from "./paper";
import {
  allowTilt,
  feedback,
  reduced,
  rustle,
  unlockSound,
  pulse,
} from "./feedback";
type Panel = "viewer" | "booking" | "zoom" | "settings" | "depart";

// Pop-in de départ : une seule fois par appareil, quand on ferme le formulaire
// après au moins 5 secondes, sans avoir envoyé de demande, tant que les commandes sont ouvertes.
const DEPART_SEEN = "ek-depart-vu";
const DEPART_AFTER = 5000;
function departAlreadySeen() {
  try { return !!localStorage.getItem(DEPART_SEEN); } catch { return true; }
}
function markDepartSeen() {
  try { localStorage.setItem(DEPART_SEEN, "1"); } catch { /* navigation privée */ }
}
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
    : "Collection bûches 2026. Commandes ouvertes jusqu’au 21 décembre. Je m’occupe du dessert, vous profitez du moment ! 5 € la part, bûche de 8 parts. Livraison offerte dès 3 bûches. Quantités limitées. Retrait le 24 décembre à Bordeaux Centre, horaire communiqué par message, ou livraison dans Bordeaux Métropole, 5 €.";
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
            aria-label="Réserver mes bûches"
            onClick={book}
          />
          <button
            className="spot"
            style={region([65, 1780, 1022, 205], 0)}
            onClick={book}
            aria-label="Réserver directement auprès d’Ena"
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
  const [sending, setSending] = useState(false);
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
  const bookingOpened = useRef(0);
  const booked = useRef(false);
  useEffect(() => {
    if (panel === "booking") bookingOpened.current = Date.now();
  }, [panel]);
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
    if (sending) return;
    if (panel === "viewer" && exit.current) {
      exit.current();
      return;
    }
    const now = Date.now();
    if (panel === "booking" && !booked.current && now < closingTime &&
        now - bookingOpened.current >= DEPART_AFTER && !departAlreadySeen()) {
      markDepartSeen();
      setPanel("depart");
      return;
    }
    setPanel(null);
  }
  function show(i: number, layer?: number) {
    step("/noel/buche/" + cakeSlugs[i]);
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
            <span className="hintline" aria-live="polite">
              {page ? "Touchez un croquis" : "Touchez une bûche"}
            </span>
            <a className="dm" href={instagramDM} target="_blank" rel="noopener noreferrer"
              aria-label="Écrire à Ena sur Instagram"><Instagram /></a>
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
          </div>
          <div className="actions">
            <nav aria-label="Feuilleter le menu">
              <button onClick={() => paper.current?.turn(1 - page)}>
                {page ? <><ChevronLeft />Retour à la carte</> : <>Voir les croquis<ChevronRight /></>}
              </button>
            </nav>
            <button className="reserve" onClick={book}>
              Réserver<ArrowUpRight />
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
          {panel === "booking" && <Booking id={id} close={close} setSending={setSending}
            sent={() => { booked.current = true; }} />}
          {panel === "depart" && <Depart close={close} />}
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
