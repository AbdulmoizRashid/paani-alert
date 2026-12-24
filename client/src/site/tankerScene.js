// 3D scene: a tanker unloads into an underground tank while an ultrasonic sensor measures the level.
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

export const DURATION = 18; // seconds for one full delivery

const clamp = (v) => Math.min(1, Math.max(0, v));
const span = (v, a, b) => clamp((v - a) / (b - a));
const ease = (x) => x * x * (3 - 2 * x);

/** What the sensor would read at progress p (0..1). Demonstration values. */
export function readings(p) {
  const fill = ease(span(p, 0.34, 0.8));
  return {
    fill,
    litres: Math.round(fill * 3785), // 1000 gallons
    distance: Math.round(185 - fill * 140),
    stage: p < 0.32 ? 0 : p < 0.82 ? 1 : 2,
    pouring: p > 0.34 && p < 0.8,
  };
}

const std = (color, extra) => new THREE.MeshStandardMaterial({ color, roughness: 0.65, ...extra });
const gloss = (color, extra) => new THREE.MeshPhysicalMaterial({ color, roughness: 0.3, metalness: 0.25, clearcoat: 1, clearcoatRoughness: 0.15, ...extra });

function add(parent, geometry, material, x = 0, y = 0, z = 0) {
  const mesh = new THREE.Mesh(geometry, material);
  mesh.position.set(x, y, z);
  mesh.castShadow = !material.transparent;
  mesh.receiveShadow = true;
  parent.add(mesh);
  return mesh;
}
const box = (parent, material, [x0, x1], [y0, y1], [z0, z1]) =>
  add(parent, new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0), material, (x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);

function canvasTexture(width, height, paint) {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  paint(canvas.getContext('2d'));
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 8;
  return texture;
}

const sign = (text, color, background) => canvasTexture(512, 128, (c) => {
  c.fillStyle = background;
  c.fillRect(0, 0, 512, 128);
  c.fillStyle = color;
  c.font = '700 66px sans-serif';
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  c.fillText(text, 256, 68);
});

const stripes = () => {
  const texture = canvasTexture(64, 8, (c) => {
    c.fillStyle = '#000';
    c.fillRect(0, 0, 64, 8);
    c.fillStyle = '#fff';
    c.fillRect(0, 0, 30, 8);
  });
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  return texture;
};

function ground(scene) {
  const soil = std(0x7a5f49, { roughness: 1 });
  const road = std(0x3f4754, { roughness: 0.92 });
  for (const [x, z] of [[[-16, 2.2], [-9, 1]], [[5.4, 16], [-9, 1]], [[2.2, 5.4], [-9, -1.2]]]) {
    box(scene, soil, x, [-3.2, -0.14], z);
    box(scene, road, x, [-0.14, 0], z);
  }
  box(scene, soil, [2.2, 5.4], [-3.2, -2.4], [-1.2, 1]);
  const paint = std(0xf1f5f9);
  for (let x = -13; x < 1; x += 1.8) box(scene, paint, [x, x + 0.9], [0.001, 0.006], [-2.1, -2]);
}

function tank(scene) {
  const concrete = std(0xb9bec6, { roughness: 0.95 });
  box(scene, concrete, [2.2, 2.34], [-2.4, -0.14], [-1.2, 1]);
  box(scene, concrete, [5.26, 5.4], [-2.4, -0.14], [-1.2, 1]);
  box(scene, concrete, [2.34, 5.26], [-2.4, -2.26], [-1.2, 1]);
  box(scene, concrete, [2.34, 5.26], [-2.26, -0.14], [-1.2, -1.06]);
  box(scene, concrete, [2.2, 2.75], [-0.14, 0.03], [-1.2, 1]);
  box(scene, concrete, [3.55, 5.4], [-0.14, 0.03], [-1.2, 1]);
  box(scene, concrete, [2.75, 3.55], [-0.14, 0.03], [-1.2, -0.25]);
  const lid = box(scene, std(0x4b5563, { metalness: 0.7 }), [-0.4, 0.4], [-0.03, 0.03], [-0.55, 0.55]);
  lid.position.set(3.15, 0.55, -0.55);
  lid.rotation.x = 1.15;
  const mark = std(0x64748b);
  for (let i = 0; i < 9; i += 1) box(scene, mark, [4.85, i % 2 ? 5.02 : 5.14], [-2.05 + i * 0.2, -2.035 + i * 0.2], [-1.06, -1.05]);

  const water = add(scene, new THREE.BoxGeometry(2.9, 1, 2.04), new THREE.MeshStandardMaterial({ color: 0x1679c9, transparent: true, opacity: 0.66, roughness: 0.12, metalness: 0.2, depthWrite: false }), 3.8, 0, -0.04);
  const surface = add(scene, new THREE.PlaneGeometry(2.9, 2.04, 60, 40), new THREE.MeshStandardMaterial({ color: 0x55bdf5, transparent: true, opacity: 0.88, roughness: 0.06, metalness: 0.45 }), 3.8, 0, -0.04);
  surface.rotation.x = -Math.PI / 2;
  return { water, surface };
}

function sensor(scene) {
  add(scene, new RoundedBoxGeometry(0.42, 0.14, 0.42, 4, 0.04), gloss(0x111827), 4.45, -0.21, 0.35);
  add(scene, new THREE.CylinderGeometry(0.12, 0.12, 0.09, 40), std(0xdbe2ea, { metalness: 1, roughness: 0.25 }), 4.45, -0.32, 0.35);
  const rings = Array.from({ length: 5 }, () => {
    const ring = add(scene, new THREE.TorusGeometry(1, 0.035, 10, 64), new THREE.MeshBasicMaterial({ color: 0x22e0ff, transparent: true, depthWrite: false }), 4.45, 0, 0.35);
    ring.rotation.x = Math.PI / 2;
    return ring;
  });

  const curve = new THREE.CatmullRomCurve3([[4.45, -0.15, 0.35], [5.0, -0.06, 0.55], [5.75, 0.06, 0.6], [6.0, 0.5, 0.6], [6.0, 1.05, 0.6]].map((p) => new THREE.Vector3(...p)));
  add(scene, new THREE.TubeGeometry(curve, 48, 0.025, 8), std(0x0f172a));
  add(scene, new THREE.CylinderGeometry(0.055, 0.055, 1.2, 16), std(0x94a3b8, { metalness: 0.9, roughness: 0.35 }), 6.0, 0.6, 0.5);
  add(scene, new RoundedBoxGeometry(0.8, 0.55, 0.3, 4, 0.06), gloss(0xf8fafc), 6.0, 1.45, 0.55);
  const label = add(scene, new THREE.PlaneGeometry(0.62, 0.155), new THREE.MeshBasicMaterial({ map: sign('ESP32', '#14245C', '#f8fafc') }), 5.96, 1.38, 0.705);
  label.castShadow = false;
  const led = add(scene, new THREE.SphereGeometry(0.04, 20, 20), new THREE.MeshStandardMaterial({ color: 0x22c55e, emissive: 0x22c55e, emissiveIntensity: 2 }), 6.25, 1.6, 0.71);
  add(scene, new THREE.CylinderGeometry(0.018, 0.018, 0.45, 8), std(0x111827), 5.75, 1.93, 0.55);
  const waves = [0.22, 0.36, 0.5].map((radius) => {
    const arc = add(scene, new THREE.TorusGeometry(radius, 0.018, 8, 40, Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0x0ea5e9, transparent: true, depthWrite: false }), 5.75, 2.15, 0.55);
    arc.rotation.z = Math.PI / 4;
    return arc;
  });
  return { rings, led, waves };
}

function wheel(parent, x, z) {
  const group = new THREE.Group();
  group.position.set(x, 0.45, z);
  parent.add(group);
  const rubber = std(0x14171c, { roughness: 0.95 });
  const steel = std(0xc3ccd6, { metalness: 1, roughness: 0.3 });
  add(group, new THREE.TorusGeometry(0.33, 0.12, 20, 48), rubber);
  add(group, new THREE.CylinderGeometry(0.27, 0.27, 0.22, 40), steel).rotation.x = Math.PI / 2;
  add(group, new THREE.CylinderGeometry(0.1, 0.1, 0.3, 24), std(0x475569, { metalness: 0.9 })).rotation.x = Math.PI / 2;
  for (let i = 0; i < 8; i += 1) {
    const angle = (i / 8) * Math.PI * 2;
    add(group, new THREE.SphereGeometry(0.025, 10, 10), rubber, Math.cos(angle) * 0.18, Math.sin(angle) * 0.18, Math.sign(z) * 0.12);
  }
  return group;
}

function truck(scene) {
  const group = new THREE.Group();
  group.position.z = -0.35;
  scene.add(group);
  const dark = std(0x1b2230, { metalness: 0.6, roughness: 0.5 });
  const steel = std(0xd5dde6, { metalness: 1, roughness: 0.24 });
  const paint = gloss(0x1b3a8f);
  const glass = gloss(0x0b1220, { metalness: 0.8, roughness: 0.05 });

  box(group, dark, [-2.6, 2.4], [0.55, 0.78], [-0.45, 0.45]);
  add(group, new THREE.CylinderGeometry(0.74, 0.74, 3.0, 64), steel, -0.9, 1.56).rotation.z = Math.PI / 2;
  for (const x of [-2.4, 0.6]) add(group, new THREE.SphereGeometry(0.74, 64, 32), steel, x, 1.56).scale.x = 0.34;
  for (const x of [-2.05, -0.9, 0.25]) add(group, new THREE.TorusGeometry(0.745, 0.028, 10, 72), dark, x, 1.56).rotation.y = Math.PI / 2;
  for (const x of [-1.85, -0.05]) box(group, dark, [x - 0.12, x + 0.12], [0.75, 0.98], [-0.62, 0.62]);
  add(group, new THREE.CylinderGeometry(0.22, 0.25, 0.14, 32), steel, -0.9, 2.34);
  box(group, dark, [-2.2, 0.4], [2.3, 2.33], [-0.18, 0.18]);
  add(group, new THREE.PlaneGeometry(1.45, 0.36), new THREE.MeshStandardMaterial({ map: sign('PAANI ALERT', '#ffffff', '#1b3a8f'), roughness: 0.4 }), -1.48, 1.56, 0.778);

  const profile = new THREE.Shape();
  profile.moveTo(1.02, 0.66);
  profile.lineTo(2.52, 0.66);
  profile.lineTo(2.58, 1.34);
  profile.quadraticCurveTo(2.56, 1.52, 2.43, 1.62);
  profile.lineTo(2.16, 2.32);
  profile.quadraticCurveTo(2.08, 2.46, 1.9, 2.46);
  profile.lineTo(1.16, 2.46);
  profile.quadraticCurveTo(1.02, 2.46, 1.02, 2.3);
  profile.closePath();
  add(group, new THREE.ExtrudeGeometry(profile, { depth: 1.42, bevelSize: 0.06, bevelThickness: 0.07, bevelSegments: 5, curveSegments: 24 }), paint, 0, 0, -0.71);
  const pane = new THREE.Shape([[1.5, 1.62], [2.34, 1.62], [2.1, 2.27], [1.5, 2.29]].map((p) => new THREE.Vector2(...p)));
  for (const z of [0.785, -0.805]) add(group, new THREE.ExtrudeGeometry(pane, { depth: 0.02, bevelEnabled: false }), glass, 0, 0, z);
  const screen = add(group, new THREE.BoxGeometry(0.03, 0.66, 1.28), glass, 2.36, 1.97);
  screen.rotation.z = 0.37;
  box(group, dark, [1.45, 1.47], [0.8, 2.34], [0.782, 0.792]);
  box(group, steel, [1.55, 1.75], [1.45, 1.5], [0.785, 0.82]);
  box(group, dark, [2.45, 2.72], [0.55, 0.85], [-0.8, 0.8]);
  const lamp = new THREE.MeshStandardMaterial({ color: 0xfff7d6, emissive: 0xffe9a3, emissiveIntensity: 1.4 });
  for (const z of [-0.52, 0.52]) add(group, new RoundedBoxGeometry(0.08, 0.14, 0.24, 3, 0.03), lamp, 2.69, 0.98, z);
  box(group, dark, [2.3, 2.38], [1.6, 2.1], [0.92, 1.0]);

  const wheels = [-2.0, -1.05, 1.82].flatMap((x) => [wheel(group, x, 0.72), wheel(group, x, -0.72)]);
  for (const x of [-2.0, -1.05, 1.82]) {
    const guard = add(group, new THREE.TorusGeometry(0.53, 0.045, 10, 40, Math.PI), dark, x, 0.45, 0.72);
    guard.scale.z = 3.5;
  }
  add(group, new THREE.CylinderGeometry(0.09, 0.09, 0.3, 20), steel, -0.2, 0.84, 0.72).rotation.x = Math.PI / 2;
  add(group, new THREE.TorusGeometry(0.13, 0.025, 8, 32), gloss(0xdc2626), -0.2, 0.84, 0.9);
  return { group, wheels };
}

function surroundings(scene) {
  const wall = std(0xe6dcc9);
  const trim = std(0xcbbd9f);
  const glass = gloss(0x1e3a5f, { metalness: 0.7 });
  box(scene, wall, [5.0, 8.8], [0, 2.9], [-6, -3.8]);
  box(scene, trim, [4.9, 8.9], [2.9, 3.08], [-6.1, -3.7]);
  for (const x of [5.45, 6.6, 7.75]) for (const y of [0.55, 1.85]) box(scene, glass, [x, x + 0.65], [y, y + 0.7], [-3.8, -3.77]);
  add(scene, new THREE.CylinderGeometry(0.42, 0.42, 0.75, 32), std(0x2563eb, { roughness: 0.45 }), 7.9, 3.47, -4.8);
  box(scene, trim, [-14, 1.8], [0, 0.75], [-5.2, -5]);
  const palette = [0xaebfd4, 0x9db0c9, 0xc3d0df];
  for (let i = 0; i < 16; i += 1) {
    const x = -17 + i * 2.2;
    const height = 1.8 + ((i * 37) % 11) * 0.28;
    box(scene, std(palette[i % 3]), [x, x + 1.7], [0, height], [-12 - (i % 3), -11 - (i % 3)]);
  }
}

const VIEWS = [
  [0, [-4.5, 3.0, 15.5], [-1.6, 0.5, 0]],
  [0.3, [1.2, 2.6, 13.0], [1.2, 0.2, 0]],
  [0.5, [4.6, 1.5, 9.6], [3.5, -0.35, 0]],
  [0.74, [5.6, 1.2, 9.0], [4.1, -0.35, 0]],
  [0.9, [0.6, 3.1, 14.5], [1.0, 0.4, 0]],
  [1, [0.6, 3.1, 14.5], [1.0, 0.4, 0]],
];

export function createScene(canvas) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.75));
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0xdbe8f5);
  scene.fog = new THREE.Fog(0xdbe8f5, 19, 36);
  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environmentIntensity = 0.55;
  scene.add(new THREE.HemisphereLight(0xffffff, 0x8796ab, 0.55));
  const sun = new THREE.DirectionalLight(0xfff1dc, 2.3);
  sun.position.set(-5, 10, 8);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  sun.shadow.bias = -0.0004;
  Object.assign(sun.shadow.camera, { left: -11, right: 11, top: 9, bottom: -7 });
  scene.add(sun);

  ground(scene);
  surroundings(scene);
  const { water, surface } = tank(scene);
  const { rings, led, waves } = sensor(scene);
  const tanker = truck(scene);

  const path = new THREE.CatmullRomCurve3([[-1.15, 0.84, 0.6], [-0.9, 0.25, 0.95], [0.6, 0.1, 1.05], [2.0, 0.12, 0.8], [2.75, 0.55, 0.45], [3.1, 0.35, 0.25], [3.15, -0.3, 0.2]].map((p) => new THREE.Vector3(...p)));
  const flow = stripes();
  flow.repeat.set(26, 1);
  const hose = add(scene, new THREE.TubeGeometry(path, 160, 0.085, 18), new THREE.MeshStandardMaterial({ color: 0x1f2937, roughness: 0.55, emissive: 0x1597e5, emissiveMap: flow }));
  const hoseCount = hose.geometry.index.count;

  const fall = stripes();
  fall.rotation = Math.PI / 2;
  fall.repeat.set(7, 1);
  const stream = add(scene, new THREE.CylinderGeometry(0.055, 0.075, 1, 20, 1, true), new THREE.MeshStandardMaterial({ color: 0x8fd6ff, transparent: true, opacity: 0.85, emissive: 0x2b9be0, emissiveMap: fall }), 3.15, 0, 0.2);
  const drops = new THREE.Points(new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(new Float32Array(90 * 3), 3)), new THREE.PointsMaterial({ color: 0xd9f3ff, size: 0.045, transparent: true, opacity: 0.9 }));
  scene.add(drops);

  const camera = new THREE.PerspectiveCamera(32, 16 / 9, 0.1, 80);
  const from = new THREE.Vector3();
  const to = new THREE.Vector3();
  const look = new THREE.Vector3();

  function view(p) {
    const next = Math.max(1, VIEWS.findIndex(([at]) => at >= p));
    const [a, b] = [VIEWS[next - 1], VIEWS[next]];
    const k = ease(span(p, a[0], b[0]));
    camera.position.copy(from.set(...a[1]).lerp(to.set(...b[1]), k));
    look.set(...a[2]).lerp(to.set(...b[2]), k);
    const narrow = Math.min(2.2, Math.max(1, 1.6 / camera.aspect)); // step back on tall screens
    camera.position.sub(look).multiplyScalar(narrow).add(look);
    camera.lookAt(look);
    scene.fog.near = 19 * narrow;
    scene.fog.far = 36 * narrow;
  }

  function render(p, time) {
    const { fill, pouring } = readings(p);
    const arrive = 1 - (1 - span(p, 0.02, 0.27)) ** 3;
    const leave = ease(span(p, 0.93, 1));
    const x = -15 + arrive * 14.05 - leave * 3;
    tanker.group.position.x = x;
    tanker.wheels.forEach((w) => { w.rotation.z = -x / 0.45; });

    const deploy = ease(span(p, 0.27, 0.34)) * (1 - ease(span(p, 0.83, 0.9)));
    hose.geometry.setDrawRange(0, Math.floor((hoseCount * deploy) / 3) * 3);
    hose.material.emissiveIntensity = pouring ? 0.75 : 0;
    flow.offset.x = -time * 3;
    fall.offset.x = -time * 3.5;

    const height = 0.16 + fill * 1.45;
    const level = -2.26 + height;
    water.scale.y = height;
    water.position.y = -2.26 + height / 2;
    surface.position.y = level + 0.004;
    const positions = surface.geometry.attributes.position;
    const strength = pouring ? 0.035 : 0.006;
    for (let i = 0; i < positions.count; i += 1) {
      const px = positions.getX(i) + 0.65;
      const py = positions.getY(i) + 0.24;
      const d = Math.hypot(px, py);
      positions.setZ(i, Math.sin(d * 14 - time * 9) * strength * Math.exp(-d * 1.2) + Math.sin(px * 5 + time * 2) * 0.006);
    }
    positions.needsUpdate = true;
    surface.geometry.computeVertexNormals();

    stream.visible = drops.visible = pouring;
    stream.scale.y = -0.3 - level;
    stream.position.y = (level - 0.3) / 2;
    const spray = drops.geometry.attributes.position;
    for (let i = 0; i < spray.count; i += 1) {
      const life = (time * 2.2 + i * 0.137) % 1;
      const angle = i * 2.4;
      const reach = (0.12 + (i % 7) * 0.035) * life;
      spray.setXYZ(i, 3.15 + Math.cos(angle) * reach, level + Math.sin(life * Math.PI) * (0.08 + (i % 5) * 0.03), 0.2 + Math.sin(angle) * reach);
    }
    spray.needsUpdate = true;

    const measuring = p > 0.3 && p < 0.9;
    rings.forEach((ring, i) => {
      const travel = (time * 0.7 + i / rings.length) % 1;
      ring.visible = measuring;
      ring.position.y = -0.38 + (level + 0.38) * travel;
      ring.scale.setScalar(0.12 + travel * 0.55);
      ring.material.opacity = 0.95 * (1 - travel * 0.75);
    });
    led.material.emissiveIntensity = measuring && Math.sin(time * 8) > 0 ? 3 : 0.4;
    waves.forEach((arc, i) => {
      arc.visible = measuring;
      arc.material.opacity = Math.max(0.1, Math.sin(time * 5 - i * 1.1));
    });

    view(p);
    renderer.render(scene, camera);
  }

  return {
    render,
    resize(width, height) {
      renderer.setSize(width, height, false);
      camera.aspect = width / height;
      camera.updateProjectionMatrix();
    },
    dispose() {
      scene.traverse((o) => {
        o.geometry?.dispose();
        o.material?.map?.dispose();
        o.material?.dispose();
      });
      pmrem.dispose();
      renderer.dispose();
    },
  };
}
