type Point = readonly [x: number, y: number, z: number];
type Face = { vertices: Point[]; normal: Point; color: Point };

export type Attitude = { roll: number; pitch: number };

const radians = Math.PI / 180;
const dot = (a: Point, b: Point) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const subtract = (a: Point, b: Point): Point => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const cross = (a: Point, b: Point): Point => [
  a[1] * b[2] - a[2] * b[1],
  a[2] * b[0] - a[0] * b[2],
  a[0] * b[1] - a[1] * b[0],
];
const normalize = (p: Point): Point => {
  const length = Math.hypot(...p);
  return [p[0] / length, p[1] / length, p[2] / length];
};
const midpoint = (points: Point[]): Point => {
  const sum = points.reduce<Point>((total, p) => [total[0] + p[0], total[1] + p[1], total[2] + p[2]], [0, 0, 0]);
  return [sum[0] / points.length, sum[1] / points.length, sum[2] / points.length];
};

export function totalTilt({ roll, pitch }: Attitude) {
  const vertical = Math.cos(roll * radians) * Math.cos(pitch * radians);
  return Math.acos(Math.max(-1, Math.min(1, vertical))) / radians;
}

function makeModel() {
  const faces: Face[] = [];
  const rubber: Point = [51, 62, 83];
  const tread: Point = [66, 77, 97];
  const metal: Point = [106, 125, 153];
  const ivory: Point = [240, 226, 197];
  const seams: Point = [177, 162, 141];
  const board: Point = [98, 116, 145];
  const floatStripe: Point = [215, 190, 145];
  const brass: Point = [192, 153, 114];

  function solid(rings: Point[][], colors: Point[]) {
    const center = midpoint(rings.flat());

    function face(vertices: Point[], color: Point) {
      const normal = normalize(cross(subtract(vertices[1], vertices[0]), subtract(vertices[2], vertices[0])));
      const outward = dot(normal, subtract(midpoint(vertices), center)) > 0;
      faces.push({
        vertices,
        normal: outward ? normal : [-normal[0], -normal[1], -normal[2]],
        color,
      });
    }

    face(rings[0], colors[0]);
    for (let level = 1; level < rings.length; level++) {
      const lower = rings[level - 1];
      const upper = rings[level];
      for (let i = 0; i < lower.length; i++) {
        const next = (i + 1) % lower.length;
        face([lower[i], lower[next], upper[next], upper[i]], colors[level - 1]);
      }
    }
    face(rings[rings.length - 1], colors[colors.length - 1]);
  }

  function box(
    [x, y, z]: Point,
    [width, height, length]: Point,
    color: Point,
    bevel: number,
    slope = 0,
  ) {
    const w = width / 2;
    const l = length / 2;
    const h = height / 2;
    const cut = Math.min(bevel, h * .82, w * .45, l * .45);

    function ring(inset: number, level: number): Point[] {
      const side = w - inset;
      const end = l - inset;
      const corner = Math.min(bevel, side * .65, end * .65);
      return [
        [-side, -end + corner], [-side + corner, -end], [side - corner, -end], [side, -end + corner],
        [side, end - corner], [side - corner, end], [-side + corner, end], [-side, end - corner],
      ].map(([dx, dz]) => [x + dx, y + level + dz * slope, z + dz]);
    }

    solid([ring(cut, -h), ring(0, -h + cut), ring(0, h - cut), ring(cut, h)], [color, color, color, color]);
  }

  for (const side of [-1, 1]) {
    const x = side * 1.43;
    const outline = [
      [-.29, -1.67], [.29, -1.67], [.42, -1.45], [.45, .92],
      [.35, 1.4], [.14, 1.72], [-.14, 1.72], [-.35, 1.4], [-.45, .92], [-.42, -1.45],
    ];
    const floatRings: Point[][] = [
      { height: -.48, width: .73, length: .96 },
      { height: -.35, width: .97, length: 1 },
      { height: -.25, width: 1, length: 1 },
      { height: -.13, width: .98, length: 1 },
      { height: -.08, width: .83, length: .96 },
    ].map(({ height, width, length }) => outline.map(([dx, z]) => [x + dx * width, height, z * length]));
    solid(floatRings, [rubber, floatStripe, rubber, rubber, tread]);

    box([x, -.03, -.24], [.35, .13, 1.85], metal, .04);
    box([side * 1.07, .2, -.05], [.16, .38, 1.52], ivory, .035);
    box([side * 1.07, .09, 1.12], [.12, .13, 1.66], metal, .026, -.40);
    box([side * 1.18, .4, .44], [.22, .32, .36], metal, .04);
    box([side * 1.18, .59, .44], [.22, .1, .34], ivory, .024);
    for (let bar = 0; bar < 5; bar++) {
      box([side * 1.29, .31 + bar * .045, .44], [.026, .015, .31], tread, .006);
    }
    for (const z of [-1.19, .26]) {
      box([side * .9, .95, z], [.078, .026, .078], seams, .01);
    }
  }

  box([0, .8, -.49], [2.08, .25, 1.75], ivory, .12);
  box([0, .27, -.51], [1.93, .18, 1.61], metal, .065);
  box([0, .52, -1.28], [1.91, .58, .18], ivory, .045);
  for (const side of [-1, 1]) {
    box([side * .9, .54, -.51], [.19, .56, 1.56], ivory, .045);
    box([side * .98, .43, .27], [.12, .47, .20], ivory, .025);
  }
  box([0, .53, -.47], [1.48, .22, 1.17], rubber, .06);
  box([0, .985, -.81], [1.04, .15, .64], board, .045);
  box([0, 1.085, -.81], [1.04, .065, .65], ivory, .035);
  box([.14, 1.127, -.81], [.37, .025, .25], seams, .013);
  for (const x of [-.37, -.22, -.07]) {
    box([x, 1.13, -.64], [.077, .035, .11], brass, .012);
  }
  for (const x of [-.43, .43]) {
    box([x, 1.135, -1.01], [.075, .055, .08], rubber, .014);
  }

  for (const x of [-.88, .88]) {
    box([x, .14, 1.21], [.13, .15, 1.55], rubber, .026, -.40);
  }
  for (let row = 0; row < 12; row++) {
    const z = .47 + row * .133;
    for (const x of [-.585, 0, .585]) {
      box([x, .255 - (z - 1.21) * .4, z], [.555, .058, .111], tread, .016, -.40);
    }
  }
  for (const z of [.53, 1.9]) {
    box([0, .13 - (z - 1.21) * .4, z], [2.14, .096, .11], metal, .036);
    for (const x of [-1.075, 1.075]) {
      box([x, .13 - (z - 1.21) * .4, z], [.145, .14, .14], brass, .04);
    }
  }
  return faces;
}

const model = makeModel();
const azimuth = -.52;
const elevation = .49;
const right: Point = [Math.cos(azimuth), 0, -Math.sin(azimuth)];
const up: Point = [-Math.sin(azimuth) * Math.sin(elevation), Math.cos(elevation), -Math.cos(azimuth) * Math.sin(elevation)];
const eye = cross(right, up);
const keyLight = normalize([-.64, .84, .67]);

export function drawRobotAttitude(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  { roll, pitch }: Attitude,
  hasReading: boolean,
) {
  const scale = Math.min(width / 4.95, height / 2.97);
  const cx = width * .5;
  const cy = height * .54;
  const cosRoll = Math.cos(roll * radians);
  const sinRoll = Math.sin(roll * radians);
  const cosPitch = Math.cos(pitch * radians);
  const sinPitch = Math.sin(pitch * radians);

  // Positive roll lowers the starboard side. Positive pitch lifts the bow (+Z).
  function rotate([x, y, z]: Point): Point {
    const rolledY = -x * sinRoll + y * cosRoll;
    return [x * cosRoll + y * sinRoll, rolledY * cosPitch + z * sinPitch, z * cosPitch - rolledY * sinPitch];
  }

  function project(point: Point): [number, number] {
    return [cx + dot(point, right) * scale, cy - dot(point, up) * scale];
  }

  ctx.clearRect(0, 0, width, height);

  const [, floor] = project([0, -.58, 0]);
  ctx.save();
  ctx.translate(cx, floor + scale * .04);
  ctx.scale(1, .43);
  const shadow = ctx.createRadialGradient(0, 0, scale * .35, 0, 0, scale * 2.2);
  shadow.addColorStop(0, "rgba(3,7,17,.78)");
  shadow.addColorStop(.55, "rgba(3,7,17,.52)");
  shadow.addColorStop(1, "rgba(3,7,17,0)");
  ctx.fillStyle = shadow;
  ctx.fillRect(-scale * 2.2, -scale * 2.2, scale * 4.4, scale * 4.4);
  ctx.restore();

  ctx.save();
  const horizon = height * .54;
  ctx.setLineDash([4, 6]);
  ctx.strokeStyle = "rgba(242,223,183,.6)";
  ctx.beginPath();
  ctx.moveTo(12, horizon);
  ctx.lineTo(width - 36, horizon);
  ctx.stroke();
  ctx.restore();

  const visible = model.flatMap((face) => {
    const normal = rotate(face.normal);
    if (dot(normal, eye) <= 0) return [];
    const points = face.vertices.map(rotate);
    const depth = dot(midpoint(points), eye);
    const shade = .57 + .41 * Math.max(dot(normal, keyLight), 0) + .12 * Math.max(normal[1], 0);
    const color = face.color.map((channel) => Math.min(255, Math.round(channel * shade)));
    return [{ points, depth, fill: `rgb(${color.join(",")})` }];
  });
  visible.sort((a, b) => a.depth - b.depth);

  ctx.globalAlpha = hasReading ? 1 : .83;
  ctx.lineWidth = .9;
  for (const face of visible) {
    ctx.beginPath();
    ctx.moveTo(...project(face.points[0]));
    for (const point of face.points.slice(1)) ctx.lineTo(...project(point));
    ctx.closePath();
    ctx.fillStyle = face.fill;
    ctx.strokeStyle = face.fill;
    ctx.stroke();
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}
