import * as T from "three";
import { depth, makeLog, profiles } from "./model";
import { light, reduced, pulse } from "./feedback";

export function createScene(
  canvas: HTMLCanvasElement,
  id: number,
  image: HTMLImageElement,
  pick: (i: number) => void,
  onSpread: (open: boolean) => void,
  onReset: () => void,
  leave: () => void,
  travel: boolean,
) {
  const gl = canvas.getContext("webgl2", { alpha: true, antialias: !light });
  if (!gl) return null;
  const renderer = new T.WebGLRenderer({
    canvas,
    context: gl,
    alpha: true,
    antialias: !light,
  });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, light ? 1.2 : 1.9));
  const scene = new T.Scene();
  const camera = new T.OrthographicCamera(-3, 3, 3, -3, 0.1, 60);
  camera.position.z = 20;
  const model = makeLog(id, image);
  const { root, pieces } = model;
  const key = new T.DirectionalLight(0xfffaf4, 1.3);
  key.position.set(3, 6, 3);
  scene.add(root, new T.HemisphereLight(0xfffffa, 0xe4cfc5, 1.9), key);
  const holder = canvas.parentElement!;
  const dialog = canvas.closest("dialog")!;
  const lines = Array.from(
    holder.querySelectorAll<SVGPathElement>(".leaders path"),
  );
  const targets = [
    [
      [0.62, 0.73],
      [-0.86, 0.42],
      [0.94, -0.67],
      [-0.84, -0.91],
    ],
    [
      [0.57, 0.76],
      [-0.96, 0.09],
      [0.94, -0.73],
      [-0.82, -0.94],
    ],
    [
      [0.62, 0.72],
      [-0.97, 0.04],
      [0.94, -0.49],
      [-0.85, -0.91],
    ],
  ][id];
  const start = -0.57;
  let yaw = 0,
    pitch = 0,
    split = 0,
    zoom = 1,
    highlight = -1;
  let targetYaw = start,
    targetPitch = 0.24,
    targetSplit = 0,
    targetZoom = 1;
  let width = 1,
    height = 1,
    frame = 0,
    last = 0,
    dragging = false;
  const forward: number[] = [0, 0, 0, 0];
  let entering = travel && !reduced.matches,
    closing = false,
    transitionStart = 0;
  let returning: {
    yaw: number;
    pitch: number;
    zoom: number;
    split: number;
  } | null = null;
  dialog.dataset.phase = entering ? "pending" : "active";
  const clamp = T.MathUtils.clamp;
  function request() {
    if (!frame) frame = requestAnimationFrame(draw);
  }
  function draw(time: number) {
    frame = 0;
    if (!canvas.clientWidth || !canvas.clientHeight || !width || !height)
      return;
    const dt = last ? clamp((time - last) / 1000, 0.008, 0.05) : 0.008;
    last = time;
    const speed = reduced.matches ? 1 : 1 - Math.exp(-dt * (dragging ? 40 : 9));
    let moving = false,
      progress = 1;
    if (entering || closing) {
      transitionStart ||= time;
      const t = clamp(
        (time - transitionStart) / (light ? 370 : closing ? 510 : 750),
        0,
        1,
      );
      progress = t * t * (3 - 2 * t);
      if (closing) progress = 1 - progress;
      if (t === 1) {
        if (closing) {
          leave();
          return;
        }
        entering = false;
        dialog.dataset.phase = "active";
      } else {
        moving = true;
        dialog.dataset.phase = closing ? "returning" : "lifting";
      }
    }
    const step = (a: number, b: number) => {
      if (Math.abs(b - a) < 0.001 || speed === 1) return b;
      moving = true;
      return a + (b - a) * speed;
    };
    if (entering || closing) {
      // Stay face-on until the drawing has detached from the sheet.
      const k = clamp((progress - 0.22) / 0.78, 0, 1);
      yaw = (returning?.yaw ?? targetYaw) * k;
      pitch = (returning?.pitch ?? targetPitch) * k;
      split = (returning?.split ?? targetSplit) * k * k;
      zoom = 1 + ((returning?.zoom ?? targetZoom) - 1) * k;
    } else {
      yaw = step(yaw, targetYaw);
      pitch = step(pitch, targetPitch);
      split = step(split, targetSplit);
      zoom = step(zoom, targetZoom);
    }
    root.rotation.set(pitch, yaw, 0, "XYZ");

    const lift = [0.91, 0.04, -0.43, -0.93];
    for (const [i, piece] of pieces.entries()) {
      forward[i] = step(forward[i], !closing && highlight === i ? 0.34 : 0);
      piece.position.set(
        0,
        lift[i] * split,
        (i === 1 ? 1.18 * split : 0) + forward[i] * split,
      );
      piece.traverse((obj) => {
        if (obj instanceof T.Mesh)
          for (const m of [obj.material].flat()) {
            const tone =
              highlight === -1 || highlight === i ? 1 : 1 - 0.39 * progress;
            m.color.setScalar(tone);
          }
      });
    }
    root.position.set(0, -0.24, 0);
    root.updateMatrixWorld();
    const aspect = width / height;
    // Fit rotated layers including the lifted mousse and the projecting insert.
    const bounds = new T.Box3();
    for (const [i, piece] of pieces.entries()) {
      const [lo, hi] = [
        [-0.96, 0.97],
        [-0.16, 0.33],
        [-0.74, -0.54],
        [-1, -0.76],
      ][i];
      for (const x of [-1, 1])
        for (const y of [lo, hi])
          for (const z of [-depth / 2, depth / 2]) {
            bounds.expandByPoint(
              new T.Vector3(x, y, z).applyMatrix4(piece.matrixWorld),
            );
          }
    }
    const size = bounds.getSize(new T.Vector3());
    const mid = bounds.getCenter(new T.Vector3());
    const span = Math.max(size.y * 1.52, (size.x / aspect) * 1.18, 2.72) / zoom;
    camera.top = span / 2;
    camera.bottom = -camera.top;
    camera.right = (span * aspect) / 2;
    camera.left = -camera.right;
    camera.position.set(mid.x, mid.y, 20);
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld();
    // The projected 322-pixel front must register with the source JPEG at both ends.
    if (entering || closing) {
      const sheet = image.getBoundingClientRect();
      const box = holder.getBoundingClientRect();
      const pixels = sheet.width / image.naturalWidth;
      const x = sheet.left + 539 * pixels - box.left - box.width / 2;
      const y =
        sheet.top +
        (profiles[id].top + 152) * pixels -
        box.top -
        box.height / 2;
      const startSize =
        (161 * pixels * Math.max(1.97 * 1.52, (2 / aspect) * 1.18, 2.72)) /
        height;
      const amount = 1 - progress;
      canvas.style.transform =
        "translate(" +
        x * amount +
        "px," +
        y * amount +
        "px) scale(" +
        (1 + (startSize - 1) * amount) +
        ")";
      dialog.style.setProperty(
        "--reveal",
        String(clamp(progress * 1.65, 0, 1)),
      );
    } else {
      canvas.style.transform = "";
      dialog.style.setProperty("--reveal", "1");
    }
    renderer.render(scene, camera);
    const points = targets.map(([px, py], i) => {
      const x = px + ([0.4, -0.4, 0.58, -0.5][i] - px) * split;
      const y = py + ([0.58, 0.04, -0.64, -0.83][i] - py) * split;
      const local = new T.Vector3(
        x,
        y,
        (depth / 2 + 0.01) * Math.sign(Math.cos(yaw)),
      );
      const pt = local.applyMatrix4(pieces[i].matrixWorld).project(camera);
      return { x: ((1 + pt.x) * width) / 2, y: ((1 - pt.y) * height) / 2 };
    });
    lines.forEach((path, i) => {
      const right = i % 2 === 0,
        above = i < 2;
      const x = width * (right ? 0.74 : 0.26);
      const y = above ? height * 0.16 : height * 0.84;
      const ex = points[i].x,
        ey = points[i].y;
      const curve = (above ? 1 : -1) * Math.min(35, Math.abs(ey - y) * 0.62);
      const bend = right ? 1 : -1;
      path.setAttribute(
        "d",
        "M" +
          x +
          " " +
          y +
          " C" +
          (x - bend * 8) +
          " " +
          (y + curve) +
          " " +
          (ex + bend * 24) +
          " " +
          (ey - curve * 0.42) +
          " " +
          ex +
          " " +
          ey,
      );
    });
    if (moving) request();
  }
  const observer = new ResizeObserver(() => {
    width = canvas.clientWidth;
    height = canvas.clientHeight;
    if (!width || !height) return;
    renderer.setSize(width, height, false);
    request();
  });
  observer.observe(canvas);
  const ray = new T.Raycaster();

  const contacts = new Map<number, T.Vector2>();
  let mode: "tap" | "turn" | "layers" | "zoom" | "wait" = "tap";
  let anchor = new T.Vector2(),
    baseYaw = 0,
    basePitch = 0,
    baseSplit = 0,
    baseZoom = 1,
    gap = 0;
  let tapTimer = 0,
    previousTap = 0;
  const lastTap = new T.Vector2();
  function distance() {
    const [a, b] = Array.from(contacts.values());
    return a.distanceTo(b);
  }
  function finishEntrance() {
    if (!entering) return;
    entering = false;
    dialog.dataset.phase = "active";
    request();
  }
  canvas.onpointerdown = (e) => {
    if (e.button !== 0 || closing || contacts.size >= 2) return;
    finishEntrance();
    canvas.setPointerCapture(e.pointerId);
    const p = new T.Vector2(e.clientX, e.clientY);
    contacts.set(e.pointerId, p);
    dragging = true;
    if (contacts.size === 2) {
      clearTimeout(tapTimer);
      mode = "zoom";
      gap = Math.max(1, distance());
      baseZoom = zoom;
      return;
    }
    anchor.copy(p);
    mode = "tap";
    baseYaw = yaw;
    basePitch = pitch;
    baseSplit = split;
  };
  canvas.onpointermove = (e) => {
    const point = contacts.get(e.pointerId);
    if (!point || closing) return;
    point.set(e.clientX, e.clientY);
    const dx = e.clientX - anchor.x,
      dy = e.clientY - anchor.y;
    if (mode === "tap" && Math.hypot(dx, dy) > 6) {
      clearTimeout(tapTimer);
      mode = Math.abs(dx) > Math.abs(dy) ? "turn" : "layers";
    }
    if (mode === "zoom" && contacts.size === 2)
      targetZoom = clamp((baseZoom * distance()) / gap, 0.72, 1.58);
    if (mode === "turn") {
      targetYaw = baseYaw + (dx * 5.8) / width;
      targetPitch = clamp(basePitch + (dy * 1.65) / height, -0.75, 0.85);
    }
    if (mode === "layers")
      targetSplit = clamp(baseSplit - dy / (height * 0.4), 0, 1);
    request();
  };
  function release(e: PointerEvent) {
    if (!contacts.delete(e.pointerId)) return;
    if (contacts.size) {
      mode = "wait";
      return;
    }
    dragging = false;
    if (mode === "layers") {
      const expanded = targetSplit > 0.5;
      targetSplit = Number(expanded);
      onSpread(expanded);
      pulse();
      request();
    }
    if (mode !== "tap" || e.type !== "pointerup" || closing) return;
    const now = performance.now();
    if (now - previousTap < 300 && lastTap.distanceTo(anchor) < 36) {
      clearTimeout(tapTimer);
      previousTap = 0;
      onReset();
      pulse();
      return;
    }
    previousTap = now;
    lastTap.copy(anchor);
    const box = canvas.getBoundingClientRect();
    ray.setFromCamera(
      new T.Vector2(
        ((e.clientX - box.left) * 2) / width - 1,
        1 - ((e.clientY - box.top) * 2) / height,
      ),
      camera,
    );
    const layer = ray.intersectObject(root)[0]?.object.parent?.userData.layer;
    if (layer !== undefined) {
      clearTimeout(tapTimer);
      tapTimer = window.setTimeout(() => pick(layer), 300);
    }
  }
  canvas.onpointerup =
    canvas.onpointercancel =
    canvas.onlostpointercapture =
      release;
  canvas.onkeydown = (e) => {
    switch (e.key) {
      case "ArrowLeft":
        targetYaw -= 0.27;
        break;
      case "ArrowRight":
        targetYaw += 0.27;
        break;
      case "ArrowUp":
        targetPitch = Math.max(-0.75, targetPitch - 0.18);
        break;
      case "ArrowDown":
        targetPitch = Math.min(0.85, targetPitch + 0.18);
        break;
      case "+":
      case "=":
        targetZoom = Math.min(1.58, targetZoom + 0.16);
        break;
      case "-":
        targetZoom = Math.max(0.72, targetZoom - 0.16);
        break;
      case "Home":
        onReset();
        break;
      default:
        return;
    }
    e.preventDefault();
    request();
  };
  function orient(angle: number) {
    targetYaw = angle + Math.round((yaw - angle) / (Math.PI * 2)) * Math.PI * 2;
    targetPitch = angle === 0 ? 0 : 0.24;
    request();
  }
  return {
    show(exploded: boolean, layer: number | null) {
      targetSplit = Number(exploded);
      highlight = layer ?? -1;
      if (layer !== null) {
        targetZoom = 1;
        orient(-0.51);
      }
      request();
    },
    front() {
      targetZoom = 1;
      orient(0);
    },
    reset() {
      targetZoom = 1;
      orient(start);
    },
    close() {
      if (closing) return;
      clearTimeout(tapTimer);
      if (reduced.matches || !width) {
        leave();
        return;
      }
      entering = false;
      closing = true;
      transitionStart = 0;
      returning = {
        yaw: Math.atan2(Math.sin(yaw), Math.cos(yaw)),
        pitch,
        split,
        zoom,
      };
      highlight = -1;
      request();
    },
    destroy() {
      cancelAnimationFrame(frame);
      clearTimeout(tapTimer);
      observer.disconnect();
      canvas.onpointerdown =
        canvas.onpointerup =
        canvas.onpointermove =
        canvas.onpointercancel =
        canvas.onlostpointercapture =
        canvas.onkeydown =
          null;
      model.dispose();
      renderer.dispose();
      renderer.forceContextLoss();
    },
  };
}
