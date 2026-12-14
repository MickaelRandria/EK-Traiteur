import { useLayoutEffect, useRef, useState, type RefObject } from "react";
import {
  ArrowUpRight,
  ChevronLeft,
  ChevronRight,
  Layers,
  RotateCcw,
  Scan,
  X,
  CircleHelp,
} from "lucide-react";
import { recipes } from "./recipes";
import { createScene } from "./scene";
import { pulse } from "./feedback";
import "./viewer.css";
import croquis from "./assets/croquis.jpg";
import carte from "./assets/carte.jpg";

type Props = {
  id: number;
  initial: number | null;
  change: (i: number) => void;
  book: () => void;
  leave: () => void;
  exit: RefObject<(() => void) | null>;
};
// Tight viewports onto the handwritten notes. The original scan is also
// the source for the drawn arrowheads on the 3D cross-section.
const notes = [
  [
    [672, 494, 214, 74],
    [170, 550, 185, 42],
    [702, 665, 215, 108],
    [152, 772, 211, 63],
  ],
  [
    [678, 927, 238, 55],
    [151, 991, 244, 108],
    [705, 1097, 212, 113],
    [151, 1218, 209, 71],
  ],
  [
    [651, 1384, 252, 40],
    [151, 1494, 218, 76],
    [722, 1578, 162, 69],
    [151, 1682, 210, 74],
  ],
];
export function Viewer({ id, initial, change, book, leave, exit }: Props) {
  const [selected, setSelected] = useState(initial);
  const [exploded, setExploded] = useState(initial !== null);
  const [fallback, setFallback] = useState(false);
  const [help, setHelp] = useState(false);
  const scene = useRef<ReturnType<typeof createScene>>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const r = recipes[id];
  function spread(on: boolean) {
    setHelp(false);
    setSelected(null);
    setExploded(on);
  }
  function reset() {
    spread(false);
    scene.current?.reset();
  }
  function select(i: number) {
    pulse();
    setHelp(false);
    setSelected((current) => (current === i ? null : i));
    setExploded(true);
  }
  useLayoutEffect(() => {
    const element = canvas.current!;
    const dialog = element.closest("dialog")!;
    const first = !dialog.dataset.phase;
    const lost = () => {
      dialog.dataset.phase = "active";
      dialog.style.setProperty("--reveal", "1");
      setFallback(true);
      exit.current = leave;
    };
    try {
      scene.current = createScene(
        element,
        id,
        document.querySelectorAll<HTMLImageElement>("main .sheet img")[1],
        select,
        spread,
        reset,
        leave,
        first,
      );
    } catch {
      scene.current = null;
    }
    if (!scene.current) lost();
    else exit.current = () => scene.current?.close();
    element.addEventListener("webglcontextlost", lost);
    return () => {
      exit.current = null;
      element.removeEventListener("webglcontextlost", lost);
      scene.current?.destroy();
      scene.current = null;
    };
  }, [id]);
  useLayoutEffect(
    () => scene.current?.show(exploded, selected),
    [exploded, selected],
  );
  const layer = selected === null ? null : r.layers[selected];
  return (
    <>
      <div className="viewer-head fade">
        <button
          className="circle"
          aria-label="Bûche précédente"
          onClick={() => change((id + 2) % 3)}
        >
          <ChevronLeft />
        </button>
        <h2 id="modal-title">
          <span className="sr">{r.name}</span>
          <svg
            aria-hidden="true"
            viewBox={"321 " + [840, 1044, 1245][id] + " 510 130"}
          >
            <image href={carte} width="1152" height="2048" />
          </svg>
        </h2>
        <button
          className="circle"
          aria-label="Bûche suivante"
          onClick={() => change((id + 1) % 3)}
        >
          <ChevronRight />
        </button>
      </div>
      <div className="viewer-grid">
        <div className="stage">
          {fallback ? (
            <div className="fallback">
              <svg
                className="backup"
                viewBox={"152 " + [488, 925, 1383][id] + " 766 379"}
              >
                <image href={croquis} width="1080" height="1920" />
              </svg>
              <p>3D indisponible sur cet appareil</p>
              <ol>
                {r.layers.map((l, i) => (
                  <li key={i}>
                    <button
                      onClick={() => select(i)}
                      aria-pressed={i === selected}
                    >
                      {l.title}
                    </button>
                  </li>
                ))}
              </ol>
            </div>
          ) : (
            <>
              <div className="space">
                <canvas
                  ref={canvas}
                  tabIndex={0}
                  aria-label={
                    "Croquis en 3D de " +
                    r.name +
                    ". Flèches pour tourner, plus et moins pour zoomer, début pour réinitialiser."
                  }
                  onContextMenu={(e) => e.preventDefault()}
                />
                <svg
                  className="leaders fade"
                  width="100%"
                  height="100%"
                  aria-hidden="true"
                >
                  {r.layers.map((_, i) => (
                    <path
                      key={i}
                      pathLength="1"
                      className={
                        selected === null || selected === i ? "" : "quiet"
                      }
                    />
                  ))}
                </svg>
                {r.layers.map((l, i) => (
                  <button
                    className={"pin fade pin" + i}
                    key={i}
                    aria-label={l.title}
                    aria-pressed={i === selected}
                    onClick={() => select(i)}
                  >
                    <svg aria-hidden="true" viewBox={notes[id][i].join(" ")}>
                      <defs>
                        <clipPath id={"ink" + i}>
                          {id === 1 && i === 1 ? (
                            <path d="M151 991H395V1064H345V1099H151Z" />
                          ) : id === 1 && i === 3 ? (
                            <path d="M151 1218H360V1262H314V1289H151Z" />
                          ) : id === 0 && i === 3 ? (
                            <path d="M152 772H363V806H315V835H152Z" />
                          ) : (
                            <rect
                              x={notes[id][i][0]}
                              y={notes[id][i][1]}
                              width={notes[id][i][2]}
                              height={notes[id][i][3]}
                            />
                          )}
                        </clipPath>
                      </defs>
                      <image
                        href={croquis}
                        width="1080"
                        height="1920"
                        clipPath={"url(#ink" + i + ")"}
                      />
                    </svg>
                  </button>
                ))}
              </div>
              <div className="gesture fade">
                ↔ Tourner · ↕ Séparer · Pincer pour zoomer
              </div>
              <div className="tools fade">
                <button
                  aria-pressed={exploded}
                  onClick={() => {
                    spread(!exploded);
                    pulse();
                  }}
                >
                  <Layers />
                  {exploded ? "Réassembler" : "Séparer"}
                </button>
                <button
                  onClick={() => {
                    spread(false);
                    scene.current?.front();
                  }}
                >
                  <Scan />
                  De face
                </button>
                <button aria-label="Réinitialiser la vue" onClick={reset}>
                  <RotateCcw />
                </button>
                <button
                  aria-label="Aide aux gestes"
                  aria-pressed={help}
                  onClick={() => setHelp((v) => !v)}
                >
                  <CircleHelp />
                </button>
              </div>
            </>
          )}
        </div>
        <div className="details fade">
          <div
            key={help ? "help" : (selected ?? "all")}
            aria-live="polite"
            className="note-sheet"
          >
            {help ? (
              <>
                <strong>Manipuler le croquis</strong>
                <p>
                  Glissez de côté pour tourner, vers le haut pour séparer, vers
                  le bas pour réunir. Pincez pour zoomer. Deux appuis
                  réinitialisent la vue.
                </p>
              </>
            ) : layer ? (
              <>
                <strong>{layer.title}</strong>
                <p>{layer.note}</p>
              </>
            ) : (
              <>
                <strong>{r.flavours.join(" · ")}</strong>
                <p>{r.intro}</p>
                <small>Touchez un ingrédient pour en savoir plus.</small>
              </>
            )}
            {(help || layer) && (
              <button
                aria-label="Fermer la fiche"
                onClick={() => {
                  if (help) setHelp(false);
                  else setSelected(null);
                }}
              >
                <X />
              </button>
            )}
          </div>
          <div className="buy">
            <span>40 € · 8 parts</span>
            <button className="primary" onClick={book}>
              Réserver
              <ArrowUpRight />
            </button>
          </div>
        </div>
      </div>
    </>
  );
}
