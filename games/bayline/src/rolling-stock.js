import {
  WebGLRenderer,
  Scene,
  OrthographicCamera,
  Group,
  Mesh,
  MeshStandardMaterial,
  HemisphereLight,
  DirectionalLight,
  MeshBasicMaterial,
} from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { colors } from './cities.js';
import { rect } from './chart.js';

// The rails lie in the XY plane. Each car has a recessed window band, a
// colored roof, rubber seals and two sets of lights at different elevations.
function carriage(line, length) {
  const body = new Group();
  function block(x, y, z, w, h, d, r, color, alpha = 1) {
    const material =
      alpha < 1
        ? new MeshBasicMaterial({ color, opacity: alpha, transparent: true })
        : new MeshStandardMaterial({ color, roughness: 0.78 });
    const mesh = new Mesh(new RoundedBoxGeometry(w, h, d, 2, r), material);
    mesh.position.set(x, y, z);
    body.add(mesh);
  }
  const ink = '#172c40';
  block(1, -3, 0, length + 4, 25, 2, 1, '#162943', 0.18);
  block(0, 0, 2, length, 24, 4, 1.95, ink);
  block(0, 0, 5, length - 3, 21, 5, 2.45, colors[line]);
  block(0, 1, 7, length - 5, 16, 3, 1.4, '#fff7dd');
  const n = length > 42 ? 4 : 3;
  const space = (length - 12) / n;
  for (let j = 0; j < n; j++) {
    const x = (j - (n - 1) / 2) * space;
    block(x, 1, 9, space - 2, 11, 2.5, 1.2, ink);
    block(x, 3, 10.4, space - 3, 3, 0.5, 0.21, '#51687b');
  }
  for (const end of [-1, 1]) {
    for (const y of [-5, 6])
      block(end * (length / 2 - 2.9), y, 8, 2.8, 3.3, 2, 0.9, end === 1 ? '#ffffdd' : '#ff7a54');
  }
  return body;
}

export function createRenderer(canvas) {
  let renderer;
  try {
    const gl = canvas.getContext('webgl2', { alpha: true, antialias: true });
    if (!gl) return null;
    renderer = new WebGLRenderer({ canvas, context: gl, alpha: true, antialias: true });
  } catch {
    return null;
  }
  const camera = new OrthographicCamera(0, 1, 1, 0, 0.1, 1500);
  camera.position.set(0, 0, 750);
  const scene = new Scene();
  scene.add(new HemisphereLight(0xfffaff, 0xb3bddd, 1.85));
  const sun = new DirectionalLight(0xfffdf5, 2.0);
  sun.position.set(-3, 5, 8);
  scene.add(sun);
  const models = new Map(),
    pool = [];
  return {
    resize(w, h, dpr) {
      renderer.setPixelRatio(dpr);
      renderer.setSize(w, h, false);
      camera.right = w;
      camera.top = h;
      camera.updateProjectionMatrix();
    },
    draw(cars) {
      for (const car of pool) car.visible = false;
      cars.forEach(({ x, y, angle, k, line, length }, i) => {
        const key = line + '-' + length;
        if (!models.has(key)) models.set(key, carriage(line, length));
        let car = pool[i];
        if (!car || car.name !== key) {
          if (car) scene.remove(car);
          car = models.get(key).clone();
          car.name = key;
          scene.add(car);
          pool[i] = car;
        }
        car.visible = true;
        car.position.set(x, camera.top - y, i * 0.2);
        car.rotation.z = -angle;
        car.scale.setScalar(k);
      });
      renderer.render(scene, camera);
    },
  };
}

// A Canvas renderer keeps the simulation playable on devices without WebGL 2.
export function flatCars(c, cars) {
  for (const { x, y, angle, k, line, length: w } of cars) {
    c.save();
    c.translate(x, y);
    c.rotate(angle);
    c.scale(k, k);
    rect(c, -w / 2, -9, w + 2, 24, 6, '#23364b42');
    rect(c, -w / 2, -12, w, 24, 5, '#172c40');
    rect(c, -w / 2 + 2, -10, w - 4, 20, 4, colors[line]);
    rect(c, -w / 2 + 4, -9, w - 8, 16, 3, '#fff9ec');
    const n = w > 42 ? 4 : 3,
      space = (w - 12) / n;
    for (let j = 0; j < n; j++) {
      rect(c, -w / 2 + 7 + j * space, -6.5, space - 2, 11, 1.7, '#172c40');
      rect(c, -w / 2 + 7 + j * space, -5, space - 2, 3, 1, '#526a7f');
    }
    c.restore();
  }
}
