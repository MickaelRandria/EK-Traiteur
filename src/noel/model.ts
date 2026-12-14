import * as T from "three";

// All measurements are in pixels of Ena's 1080 × 1920 sheet.
// Each shared boundary is used twice, once in each direction.
type Pair = [number, number];
type Profile = {
  top: number;
  insert: Pair[];
  crisp: Pair[];
  cake: Pair[];
  bottom: Pair[];
  washes: Pair[][];
};
export const profiles: Profile[] = [
  {
    top: 518,
    insert: [
      [458, 642],
      [462, 638],
      [472, 637],
      [559, 637],
      [608, 636],
      [615, 638],
      [618, 642],
      [620, 683],
      [618, 690],
      [614, 693],
      [571, 694],
      [544, 693],
      [516, 695],
      [463, 693],
      [459, 690],
      [457, 674],
    ],
    crisp: [
      [390, 742],
      [402, 740],
      [429, 742],
      [445, 739],
      [486, 742],
      [526, 743],
      [563, 741],
      [595, 742],
      [627, 739],
      [651, 742],
      [675, 740],
      [688, 741],
    ],
    cake: [
      [390, 782],
      [409, 783],
      [433, 781],
      [459, 784],
      [479, 782],
      [498, 784],
      [542, 782],
      [570, 783],
      [598, 784],
      [634, 782],
      [665, 783],
      [688, 781],
    ],
    bottom: [
      [390, 817],
      [420, 816],
      [459, 818],
      [490, 816],
      [525, 819],
      [576, 817],
      [614, 817],
      [664, 816],
      [688, 817],
    ],
    washes: [
      [
        [487, 562],
        [575, 629],
      ],
      [
        [513, 643],
        [611, 688],
      ],
      [
        [418, 745],
        [639, 779],
      ],
      [
        [421, 788],
        [666, 812],
      ],
    ],
  },
  {
    top: 957,
    insert: [
      [464, 1113],
      [467, 1102],
      [476, 1091],
      [490, 1081],
      [504, 1075],
      [519, 1070],
      [535, 1068],
      [554, 1069],
      [573, 1073],
      [587, 1079],
      [601, 1089],
      [609, 1100],
      [614, 1113],
      [613, 1124],
      [606, 1133],
      [596, 1138],
      [580, 1141],
      [547, 1143],
      [500, 1141],
      [481, 1138],
      [471, 1132],
      [465, 1124],
    ],
    crisp: [
      [389, 1188],
      [421, 1185],
      [447, 1188],
      [475, 1185],
      [498, 1186],
      [519, 1188],
      [547, 1185],
      [569, 1188],
      [595, 1186],
      [624, 1184],
      [650, 1187],
      [672, 1185],
      [689, 1186],
    ],
    cake: [
      [389, 1227],
      [414, 1229],
      [450, 1227],
      [472, 1229],
      [503, 1228],
      [526, 1230],
      [557, 1228],
      [582, 1226],
      [606, 1229],
      [638, 1227],
      [661, 1229],
      [689, 1227],
    ],
    bottom: [
      [389, 1263],
      [421, 1262],
      [474, 1263],
      [530, 1264],
      [566, 1262],
      [601, 1263],
      [635, 1262],
      [689, 1262],
    ],
    washes: [
      [
        [477, 1015],
        [567, 1060],
      ],
      [
        [514, 1090],
        [584, 1135],
      ],
      [
        [407, 1192],
        [647, 1222],
      ],
      [
        [429, 1234],
        [682, 1257],
      ],
    ],
  },
  {
    top: 1414,
    insert: [
      [459, 1544],
      [461, 1539],
      [467, 1535],
      [493, 1535],
      [530, 1536],
      [558, 1534],
      [611, 1534],
      [618, 1538],
      [620, 1544],
      [621, 1581],
      [618, 1588],
      [613, 1592],
      [551, 1594],
      [525, 1593],
      [469, 1595],
      [461, 1592],
      [458, 1587],
    ],
    crisp: [
      [389, 1645],
      [407, 1641],
      [428, 1644],
      [452, 1641],
      [482, 1644],
      [518, 1642],
      [548, 1644],
      [578, 1640],
      [603, 1643],
      [629, 1640],
      [648, 1643],
      [675, 1640],
      [689, 1643],
    ],
    cake: [
      [389, 1684],
      [411, 1683],
      [435, 1686],
      [467, 1682],
      [487, 1685],
      [511, 1683],
      [539, 1686],
      [570, 1683],
      [597, 1685],
      [634, 1682],
      [669, 1684],
      [689, 1682],
    ],
    bottom: [
      [389, 1718],
      [451, 1719],
      [488, 1718],
      [556, 1719],
      [606, 1717],
      [653, 1719],
      [689, 1718],
    ],
    washes: [
      [
        [488, 1465],
        [582, 1528],
      ],
      [
        [494, 1541],
        [612, 1587],
      ],
      [
        [404, 1648],
        [654, 1678],
      ],
      [
        [435, 1690],
        [679, 1713],
      ],
    ],
  },
];
export const depth = 2.35;
const scale = 161;
export function makeLog(id: number, image: HTMLImageElement) {
  const p = profiles[id];
  const cy = p.top + 152;
  const point = ([x, y]: Pair) =>
    new T.Vector2((x - 539) / scale, (cy - y) / scale);
  const between = (a: Pair[], b: Pair[]) =>
    new T.Shape([...a, ...b.slice().reverse()].map(point));
  const insert = new T.Shape(p.insert.map(point));
  const [lx, ly] = p.crisp[0],
    [rx, ry] = p.crisp.at(-1)!;
  const l = id === 0 ? 379 : 378,
    r = id === 0 ? 698 : 700;
  const bottom = p.bottom[0][1];
  const outline = new T.Shape([point([l, bottom]), point([l, p.top + 178])]);
  const curve = (a: Pair, b: Pair, c: Pair) =>
    outline.bezierCurveTo(
      ...point(a).toArray(),
      ...point(b).toArray(),
      ...point(c).toArray(),
    );
  curve([l, p.top + 70], [445, p.top], [539, p.top]);
  curve([632, p.top], [r, p.top + 68], [r, p.top + 178]);
  const line = (xy: Pair) => outline.lineTo(...point(xy).toArray());
  line([r, bottom - 1]);
  line([rx, bottom - 1]);
  line([rx, ry]);
  p.crisp.slice(0, -1).reverse().forEach(line);
  line([lx, bottom]);
  outline.closePath();
  outline.holes.push(insert);
  const shapes = [
    outline,
    insert,
    between(p.crisp, p.cake),
    between(p.cake, p.bottom),
  ];
  const scan = new T.Texture(image);
  scan.colorSpace = T.SRGBColorSpace;
  scan.anisotropy = 4;
  scan.needsUpdate = true;
  const root = new T.Group();
  const ink = new T.LineBasicMaterial({
    color: 0x451f23,
    transparent: true,
    opacity: 0.8,
  });
  const pieces = shapes.map((shape, i) => {
    const piece = new T.Group();
    piece.userData.layer = i;
    const geometry = new T.ExtrudeGeometry(shape, {
      depth,
      bevelEnabled: false,
      curveSegments: 44,
      steps: 8,
    });
    const { position, uv, normal } = geometry.attributes;
    const edges = geometry.groups[1].start;
    const [[u0, v0], [u1, v1]] = p.washes[i];
    // The two visible cuts use the original pixels directly. Only the new
    // depth needs UVs: sample the matching pigment inside each preparation.
    for (let j = 0; j < position.count; j++) {
      let u = 539 + position.getX(j) * scale;
      let v = cy - position.getY(j) * scale;
      if (j >= edges) {
        const z = position.getZ(j) / depth;
        const min = [
          p.top,
          Math.min(...p.insert.map((q) => q[1])),
          ly,
          p.cake[0][1],
        ][i];
        const max = [
          bottom,
          Math.max(...p.insert.map((q) => q[1])),
          p.cake[0][1],
          bottom,
        ][i];
        // Mirror the small samples across broad planes instead of stretching
        // the biscuit and nut fragments across the entire depth.
        if (i !== 0 && Math.abs(normal.getY(j)) > 0.8) {
          const x = position.getX(j);
          u = u0 + (u1 - u0) * (0.5 + x * (i === 1 ? 0.83 : 0.5));
          v = v0 + (v1 - v0) * (Math.round(z * 8) % 2);
        } else {
          const t =
            i === 0
              ? ((v - min) / (max - min)) * 0.82 + ((u - l) / (r - l)) * 0.18
              : (v - min) / (max - min);
          u =
            u0 + (u1 - u0) * (i === 0 || i === 1 ? 1 - Math.abs(2 * z - 1) : z);
          v = v0 + (v1 - v0) * T.MathUtils.clamp(t, 0, 1);
        }
        if (
          i === 0 &&
          v < v1 &&
          position.getY(j) > 0 &&
          Math.abs(normal.getZ(j)) < 0.01
        ) {
          const nx = position.getX(j),
            ny = position.getY(j);
          const d = Math.hypot(nx, ny);
          if (d > 0.88) normal.setXYZ(j, nx / d, ny / d, 0);
        }
      }
      uv.setXY(j, u / image.naturalWidth, 1 - v / image.naturalHeight);
    }
    geometry.translate(0, 0, -depth / 2);
    const face = new T.MeshBasicMaterial({ map: scan });
    const wash = new T.MeshLambertMaterial({ map: scan });
    const mesh = new T.Mesh(geometry, [face, wash]);
    piece.add(mesh);
    const contour = new T.LineSegments(new T.EdgesGeometry(geometry, 52), ink);
    contour.raycast = () => {};
    piece.add(contour);
    root.add(piece);
    return piece;
  });
  function dispose() {
    for (const g of pieces)
      g.traverse((obj) => {
        if (obj instanceof T.Mesh) {
          obj.geometry.dispose();
          obj.material.forEach((m: T.Material) => m.dispose());
        }
        if (obj instanceof T.LineSegments) obj.geometry.dispose();
      });
    ink.dispose();
    scan.dispose();
  }
  return { root, pieces, dispose };
}
