import * as T from "three";
import { reduced, pulse, rustle, unlockSound, light } from "./feedback";

// Bend the sheet around a cylinder whose axis depends on the finger height.
// Texture coordinates stay on the paper, including the underside of the curl.
function makePaper(canvas: HTMLCanvasElement, images: HTMLImageElement[]) {
  const gl = canvas.getContext("webgl2", { alpha: true, antialias: !light });
  if (!gl) return null;
  const renderer = new T.WebGLRenderer({
    canvas,
    context: gl,
    alpha: true,
    antialias: !light,
  });
  renderer.setPixelRatio(Math.min(devicePixelRatio, light ? 1.15 : 1.75));
  const h = 16 / 9;
  const camera = new T.OrthographicCamera(-0.5, 0.5, h / 2, -h / 2, 0.01, 8);
  camera.position.z = 3;
  const scene = new T.Scene();
  const mesh = new T.PlaneGeometry(1, h, light ? 54 : 108, light ? 14 : 32);
  const { position, uv } = mesh.attributes;
  const shades = new T.BufferAttribute(new Float32Array(position.count * 3), 3);
  mesh.setAttribute("color", shades);
  const textures = images.map((img) => {
    const t = new T.Texture(img);
    t.colorSpace = T.SRGBColorSpace;
    t.needsUpdate = true;
    return t;
  });
  const mat = new T.MeshBasicMaterial({
    map: textures[0],
    vertexColors: true,
    side: T.DoubleSide,
  });
  // The reverse is muted so the ink only shows faintly through the fold.
  mat.onBeforeCompile = (shader) => {
    shader.fragmentShader = shader.fragmentShader.replace(
      "#include <opaque_fragment>",
      `
    if(!gl_FrontFacing){
      outgoingLight=mix(vec3(.46,.51,.59)*vColor.rgb, outgoingLight, .16);
    }
    #include <opaque_fragment>
   `,
    );
  };
  const leaf = new T.Mesh(mesh, mat);
  leaf.frustumCulled = false;
  scene.add(leaf);
  let width = 0;
  function paint(page: number, amount: number, grab: number) {
    const w = canvas.clientWidth;
    if (width !== w) {
      width = w;
      renderer.setSize(w, canvas.clientHeight, false);
    }
    mat.map = textures[page];
    const dir = page === 0 ? 1 : -1;
    const radius = 0.093 * Math.sin(amount * Math.PI) + 0.022;
    const angle = (grab - 0.5) * 0.49 * Math.sin(amount * Math.PI);
    const ax = Math.cos(angle),
      ay = Math.sin(angle);
    const centre = 0.5 - 1.11 * amount;
    for (let i = 0; i < position.count; i++) {
      const x = dir * (uv.getX(i) - 0.5),
        y = (uv.getY(i) - 0.5) * h;
      const d = Math.max(0, x * ax + y * ay - centre);
      const a = Math.min(Math.PI, d / radius);
      const roll = radius * Math.sin(a) - Math.max(0, d - Math.PI * radius) - d;
      const z = radius * (1 - Math.cos(a));
      position.setXYZ(i, dir * (x + ax * roll), y + ay * roll, z);
      const shade =
        1 +
        0.22 * Math.sin(2 * a) -
        0.28 * Math.sin(a) -
        0.17 * (1 - Math.cos(a));
      shades.setXYZ(i, shade, shade, shade);
    }
    shades.needsUpdate = true;
    position.needsUpdate = true;
    renderer.render(scene, camera);
  }
  return {
    paint,
    dispose() {
      mesh.dispose();
      mat.dispose();
      textures.forEach((t) => t.dispose());
      renderer.dispose();
      renderer.forceContextLoss();
    },
  };
}

export function bindPaper(
  rail: HTMLDivElement,
  changed: (page: number) => void,
) {
  const canvas = rail.querySelector("canvas")!;
  const pages = Array.from(rail.querySelectorAll("section"));
  const images = pages.map((s) => s.querySelector("img")!);
  const wide = matchMedia("(min-width:740px) and (min-aspect-ratio:9/10)");
  let paper: ReturnType<typeof makePaper> | undefined;
  let side = 0,
    progress = 0,
    grab = 0.5,
    x = 0,
    y = 0,
    pointer = -1,
    drag = false,
    ignore = false,
    raf = 0,
    settling = false;
  let startTime = 0;
  function sync() {
    pages.forEach((s, i) => {
      s.inert = !wide.matches && i !== side;
      s.classList.toggle("current", i === side);
      s.style.opacity = "";
      s.style.transform = "";
    });
    canvas.style.display = "none";
    rail.classList.remove("turning");
    rail.style.removeProperty("--shade");
  }
  function reset() {
    cancelAnimationFrame(raf);
    raf = 0;
    progress = 0;
    drag = settling = false;
    pointer = -1;
    sync();
  }
  function paint() {
    if (wide.matches) return;
    const p = progress;
    rail.classList.add("turning");
    const front = pages[side],
      under = pages[1 - side];
    under.style.opacity = "1";
    if (!reduced.matches && paper === undefined) {
      try {
        paper = makePaper(canvas, images);
      } catch {
        paper = null;
      }
    }
    if (!paper || reduced.matches) {
      front.style.opacity = String(1 - p);
      if (!reduced.matches)
        front.style.transform =
          "perspective(1000px) rotateY(" + (side ? 1 : -1) * p * 86 + "deg)";
      return;
    }
    canvas.style.display = "block";
    front.style.opacity = "0";
    rail.style.setProperty("--shade", String(0.32 * Math.sin(Math.PI * p)));
    paper.paint(side, p, grab);
  }
  function settle(commit: boolean, done?: () => void) {
    if (settling) return;
    cancelAnimationFrame(raf);
    settling = true;
    drag = false;
    pointer = -1;
    const from = progress,
      to = commit ? 1 : 0;
    const duration =
      reduced.matches || wide.matches
        ? 0
        : Math.max(130, Math.abs(to - from) * (light ? 310 : 440));
    const start = performance.now();
    if (commit && from === 0) rustle();
    const tick = (now: number) => {
      const t = duration
        ? Math.min(1, Math.max(0, (now - start) / duration))
        : 1;
      progress =
        from +
        (to - from) * (from === 0 ? t * t * (3 - 2 * t) : 1 - (1 - t) ** 3);
      if (t < 1) {
        paint();
        raf = requestAnimationFrame(tick);
        return;
      }
      if (commit) {
        side = 1 - side;
        changed(side);
        pulse(10);
      }
      reset();
      done?.();
    };
    tick(start);
  }
  function turn(next: number, done?: () => void) {
    if (settling) return;
    if (drag) reset();
    if (next === side || wide.matches) {
      done?.();
      return;
    }
    unlockSound();
    grab = 0.86;
    settle(true, done);
  }
  function down(e: PointerEvent) {
    if (wide.matches || settling || e.button !== 0 || !e.isPrimary) return;
    ignore = false;
    pointer = e.pointerId;
    x = e.clientX;
    y = e.clientY;
    startTime = e.timeStamp;
    const r = rail.getBoundingClientRect();
    grab = (y - r.top) / r.height;
    unlockSound();
  }
  const distance = (e: PointerEvent) => (x - e.clientX) * (side ? -1 : 1);
  function move(e: PointerEvent) {
    if (e.pointerId !== pointer || settling) return;
    const dx = distance(e);
    if (!drag) {
      const dy = Math.abs(e.clientY - y);
      if (dy > 20 && dy > Math.abs(dx) * 1.5) {
        pointer = -1;
        return;
      }
      if (dx < 9 || dx < dy) return;
      drag = true;
      ignore = true;
      rail.setPointerCapture(pointer);
      rustle();
    }
    progress = T.MathUtils.clamp(dx / (rail.clientWidth * 0.8), 0, 1);
    if (!raf)
      raf = requestAnimationFrame(() => {
        raf = 0;
        paint();
      });
  }
  function up(e: PointerEvent) {
    if (e.type === "lostpointercapture" && e.target !== rail) return;
    if (e.pointerId !== pointer) return;
    pointer = -1;
    // A quick flick may finish between two frames. Use the actual release point.
    const dx = distance(e);
    const threshold = Math.min(48, rail.clientWidth * 0.13);
    const commit = e.type === "pointerup" &&
      (drag || dx > Math.abs(e.clientY - y)) &&
      (dx >= threshold || (dx >= 22 && e.timeStamp - startTime <= 300));
    if (commit) ignore = true;
    if (drag || commit) settle(commit);
  }
  function click(e: MouseEvent) {
    if (settling || (ignore && e.detail)) {
      e.preventDefault();
      e.stopPropagation();
    }
    ignore = false;
  }
  rail.addEventListener("pointerdown", down);
  rail.addEventListener("pointermove", move);
  rail.addEventListener("pointerup", up);
  rail.addEventListener("pointercancel", up);
  rail.addEventListener("lostpointercapture", up);
  rail.addEventListener("click", click, true);
  wide.addEventListener("change", reset);
  sync();
  return {
    turn,
    destroy() {
      reset();
      paper?.dispose();
      wide.removeEventListener("change", reset);
      rail.removeEventListener("pointerdown", down);
      rail.removeEventListener("pointermove", move);
      rail.removeEventListener("pointerup", up);
      rail.removeEventListener("pointercancel", up);
      rail.removeEventListener("lostpointercapture", up);
      rail.removeEventListener("click", click, true);
    },
  };
}
