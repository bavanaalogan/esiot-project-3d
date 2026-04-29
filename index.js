import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';

// Scene setup
const scene = new THREE.Scene();
scene.background = new THREE.Color(0xf0e6f6);
scene.fog = new THREE.FogExp2(0xf0e6f6, 0.015);

const camera = new THREE.PerspectiveCamera(45, window.innerWidth / window.innerHeight, 0.1, 1000);
camera.position.set(25, 25, 25);
camera.lookAt(0, 0, 0);

const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.2;
const root = document.getElementById('root') ?? document.body;
root.appendChild(renderer.domElement);

const controls = new OrbitControls(camera, renderer.domElement);
controls.enableDamping = true;
controls.dampingFactor = 0.05;
controls.maxPolarAngle = Math.PI / 2.5;
controls.minDistance = 15;
controls.maxDistance = 50;
controls.target.set(0, 0, 0);

// Pastel palette
const COLORS = {
  pink: 0xf8b4c8,
  mint: 0xa8e6cf,
  skyBlue: 0x87ceeb,
  lavender: 0xc3aed6,
  peach: 0xffd5b4,
  cream: 0xfff5e6,
  softWhite: 0xfafafa,
  ground: 0xe8dff0,
  road: 0xd4c5e0,
  slotGreen: 0x7fdbaa,
  slotRed: 0xf0a0a0,
  gateGlow: 0xffe0a0,
  sensorGlow: 0xb0e0ff,
};

const carColors = [COLORS.pink, COLORS.mint, COLORS.skyBlue, COLORS.lavender, COLORS.peach];

// ---- Billing constants ----
// 1 simulation second = SIM_TO_MINUTES virtual minutes (for billing & display)
const SIM_TO_MINUTES = 5;
const BASE_FEE = 20;        // ₹20 for first 60 virtual minutes
const BASE_MINUTES = 60;
const EXTRA_RATE = 2;       // ₹2 per virtual minute beyond 60

function calcBilling(parkTime) {
  const virtualMinutes = parkTime * SIM_TO_MINUTES;
  if (virtualMinutes <= BASE_MINUTES) return BASE_FEE;
  return Math.round(BASE_FEE + (virtualMinutes - BASE_MINUTES) * EXTRA_RATE);
}

function formatVirtualTime(parkTime) {
  const totalMins = Math.floor(parkTime * SIM_TO_MINUTES);
  const h = Math.floor(totalMins / 60);
  const m = totalMins % 60;
  return h > 0 ? `${h}h ${m}m` : `${m}m`;
}

// ---- Materials ----
function pastelMat(color, emissive = 0x000000, emissiveIntensity = 0) {
  return new THREE.MeshStandardMaterial({
    color, emissive, emissiveIntensity,
    roughness: 0.7, metalness: 0.05,
  });
}

// ---- Ground ----
const groundGeo = new THREE.BoxGeometry(40, 0.3, 30, 1, 1, 1);
groundGeo.translate(0, -0.15, 0);
const ground = new THREE.Mesh(groundGeo, pastelMat(COLORS.ground));
ground.receiveShadow = true;
ground.name = 'ground';
scene.add(ground);

// ---- Road surface ----
function createRoad(x, z, w, d) {
  const geo = new THREE.BoxGeometry(w, 0.05, d);
  const mesh = new THREE.Mesh(geo, pastelMat(COLORS.road));
  mesh.position.set(x, 0.03, z);
  mesh.receiveShadow = true;
  return mesh;
}

const roads = new THREE.Group();
roads.name = 'roads';
roads.add(createRoad(0, -4, 36, 4));
roads.add(createRoad(-14, 2, 4, 16));
roads.add(createRoad(0, 8, 36, 3));
roads.add(createRoad(14, 2, 4, 16));
scene.add(roads);

// ---- Parking Slots ----
const SLOT_ROWS = 2;
const SLOT_COLS = 5;
const SLOT_W = 3.2;
const SLOT_D = 4.5;
const SLOT_GAP = 0.6;
const slots = [];

function createSlotGlow(color) {
  const shape = new THREE.Shape();
  const w = SLOT_W / 2 - 0.15, d = SLOT_D / 2 - 0.15, r = 0.3;
  shape.moveTo(-w + r, -d);
  shape.lineTo(w - r, -d);
  shape.quadraticCurveTo(w, -d, w, -d + r);
  shape.lineTo(w, d - r);
  shape.quadraticCurveTo(w, d, w - r, d);
  shape.lineTo(-w + r, d);
  shape.quadraticCurveTo(-w, d, -w, d - r);
  shape.lineTo(-w, -d + r);
  shape.quadraticCurveTo(-w, -d, -w + r, -d);

  const points = shape.getPoints(32);
  const geo = new THREE.BufferGeometry().setFromPoints(points.map(p => new THREE.Vector3(p.x, 0, p.y)));
  const mat = new THREE.LineBasicMaterial({ color, transparent: true, opacity: 0.8 });
  return new THREE.LineLoop(geo, mat);
}

function createSensor() {
  const group = new THREE.Group();
  const capsule = new THREE.Mesh(
    new THREE.CapsuleGeometry(0.15, 0.3, 8, 8),
    new THREE.MeshStandardMaterial({ color: COLORS.sensorGlow, emissive: COLORS.sensorGlow, emissiveIntensity: 0.3, transparent: true, opacity: 0.8, roughness: 0.3 })
  );
  capsule.position.y = 0.25;
  group.add(capsule);
  return group;
}

for (let row = 0; row < SLOT_ROWS; row++) {
  for (let col = 0; col < SLOT_COLS; col++) {
    const x = (col - (SLOT_COLS - 1) / 2) * (SLOT_W + SLOT_GAP);
    const z = row === 0 ? -0.5 : 3.5;
    const slotGroup = new THREE.Group();
    slotGroup.position.set(x, 0.05, z);
    slotGroup.name = `slot_${row}_${col}`;

    const floorGeo = new THREE.BoxGeometry(SLOT_W - 0.3, 0.04, SLOT_D - 0.3);
    const floorMat = pastelMat(COLORS.softWhite);
    const floor = new THREE.Mesh(floorGeo, floorMat);
    floor.receiveShadow = true;
    slotGroup.add(floor);

    const glow = createSlotGlow(COLORS.slotGreen);
    glow.position.y = 0.04;
    slotGroup.add(glow);

    const sensor = createSensor();
    sensor.position.set(SLOT_W / 2 + 0.3, 0, 0);
    slotGroup.add(sensor);

    scene.add(slotGroup);
    slots.push({
      group: slotGroup,
      glow,
      sensor,
      floor,
      occupied: false,
      car: null,
      row, col,
      worldPos: new THREE.Vector3(x, 0.05, z),
      timer: 0,
      billing: 0,
    });
  }
}

// ---- Cute Car Builder ----
function createCar(color) {
  const group = new THREE.Group();

  const bodyGeo = new THREE.BoxGeometry(1.8, 0.7, 3.0);
  bodyGeo.translate(0, 0.55, 0);
  const body = new THREE.Mesh(bodyGeo, pastelMat(color));
  body.castShadow = true;
  group.add(body);

  const cabinGeo = new THREE.BoxGeometry(1.4, 0.55, 1.6);
  cabinGeo.translate(0, 1.1, -0.15);
  const cabin = new THREE.Mesh(cabinGeo, new THREE.MeshStandardMaterial({
    color: 0xffffff, roughness: 0.2, metalness: 0.1, transparent: true, opacity: 0.6
  }));
  cabin.castShadow = true;
  group.add(cabin);

  const wheelGeo = new THREE.CylinderGeometry(0.25, 0.25, 0.15, 12);
  const wheelMat = pastelMat(0x666666);
  const wheelPositions = [
    [-0.85, 0.25, 0.85], [0.85, 0.25, 0.85],
    [-0.85, 0.25, -0.85], [0.85, 0.25, -0.85]
  ];
  wheelPositions.forEach(([x, y, z]) => {
    const wheel = new THREE.Mesh(wheelGeo, wheelMat);
    wheel.rotation.z = Math.PI / 2;
    wheel.position.set(x, y, z);
    group.add(wheel);
  });

  const lightGeo = new THREE.SphereGeometry(0.12, 8, 8);
  const lightMat = new THREE.MeshStandardMaterial({ color: 0xffffcc, emissive: 0xffffcc, emissiveIntensity: 0.5 });
  [-0.6, 0.6].forEach(x => {
    const hl = new THREE.Mesh(lightGeo, lightMat);
    hl.position.set(x, 0.55, -1.5);
    group.add(hl);
  });

  group.scale.set(0.75, 0.75, 0.75);
  return group;
}

// ---- Gate ----
const gateGroup = new THREE.Group();
gateGroup.name = 'gate';
gateGroup.position.set(-14, 0, -4);

const postGeo = new THREE.CylinderGeometry(0.25, 0.3, 3.5, 12);
const postMat = pastelMat(COLORS.cream, COLORS.gateGlow, 0.15);
const leftPost = new THREE.Mesh(postGeo, postMat);
leftPost.position.set(-2, 1.75, 0);
leftPost.castShadow = true;
gateGroup.add(leftPost);
const rightPost = new THREE.Mesh(postGeo, postMat);
rightPost.position.set(2, 1.75, 0);
rightPost.castShadow = true;
gateGroup.add(rightPost);

const archCurve = new THREE.CatmullRomCurve3([
  new THREE.Vector3(-2, 3.5, 0),
  new THREE.Vector3(-1, 4.2, 0),
  new THREE.Vector3(0, 4.5, 0),
  new THREE.Vector3(1, 4.2, 0),
  new THREE.Vector3(2, 3.5, 0),
]);
const archGeo = new THREE.TubeGeometry(archCurve, 20, 0.15, 8, false);
const archMat = new THREE.MeshStandardMaterial({ color: COLORS.gateGlow, emissive: COLORS.gateGlow, emissiveIntensity: 0.4, roughness: 0.3 });
const arch = new THREE.Mesh(archGeo, archMat);
gateGroup.add(arch);

const gateLight = new THREE.PointLight(0xffe0a0, 2, 8);
gateLight.position.set(0, 4.5, 0);
gateGroup.add(gateLight);

const signGeo = new THREE.BoxGeometry(2.5, 0.5, 0.1);
const signMat = pastelMat(0xfff5e6, COLORS.gateGlow, 0.2);
const sign = new THREE.Mesh(signGeo, signMat);
sign.position.set(0, 4.8, 0);
gateGroup.add(sign);

scene.add(gateGroup);

// ---- Barrier arm ----
const barrierPivot = new THREE.Group();
barrierPivot.position.set(2.2, 2.8, 0);
const barrierArm = new THREE.Mesh(
  new THREE.BoxGeometry(0.12, 0.12, 3.5),
  pastelMat(COLORS.pink, COLORS.pink, 0.2)
);
barrierArm.position.z = 1.75;
barrierPivot.add(barrierArm);
gateGroup.add(barrierPivot);

// ---- Decorative Trees ----
function createTree(x, z) {
  const group = new THREE.Group();
  group.position.set(x, 0, z);

  const trunk = new THREE.Mesh(
    new THREE.CylinderGeometry(0.15, 0.2, 1.0, 8),
    pastelMat(0xd4a574)
  );
  trunk.position.y = 0.5;
  trunk.castShadow = true;
  group.add(trunk);

  const foliage = new THREE.Mesh(
    new THREE.SphereGeometry(0.7, 12, 12),
    pastelMat(COLORS.mint, COLORS.mint, 0.1)
  );
  foliage.position.y = 1.5;
  foliage.castShadow = true;
  group.add(foliage);

  return group;
}

const trees = new THREE.Group();
trees.name = 'trees';
const treePositions = [
  [-18, -8], [-18, 0], [-18, 8],
  [18, -8], [18, 0], [18, 8],
  [-8, 10], [0, 10], [8, 10],
  [-8, -8], [0, -8], [8, -8],
  [-5, 10.5], [5, 10.5],
];
treePositions.forEach(([x, z], i) => {
  const tree = createTree(x, z);
  tree.name = `tree_${i}`;
  trees.add(tree);
});
scene.add(trees);

// ---- Street Lights ----
function createStreetLight(x, z) {
  const group = new THREE.Group();
  group.position.set(x, 0, z);

  const pole = new THREE.Mesh(
    new THREE.CylinderGeometry(0.06, 0.08, 3, 8),
    pastelMat(COLORS.cream)
  );
  pole.position.y = 1.5;
  group.add(pole);

  const lampShade = new THREE.Mesh(
    new THREE.SphereGeometry(0.25, 12, 12),
    new THREE.MeshStandardMaterial({
      color: 0xffffee, emissive: 0xffffcc, emissiveIntensity: 0.6,
      transparent: true, opacity: 0.9, roughness: 0.2
    })
  );
  lampShade.position.y = 3.2;
  group.add(lampShade);

  const light = new THREE.PointLight(0xffffcc, 0.8, 6);
  light.position.y = 3.2;
  group.add(light);

  return group;
}

const lights = new THREE.Group();
lights.name = 'streetLights';
[[-10, -6.5], [10, -6.5], [-10, 9.5], [10, 9.5]].forEach(([x, z], i) => {
  const sl = createStreetLight(x, z);
  sl.name = `streetLight_${i}`;
  lights.add(sl);
});
scene.add(lights);

// ---- Lighting ----
const ambientLight = new THREE.AmbientLight(0xf0e0ff, 0.6);
ambientLight.name = 'ambientLight';
scene.add(ambientLight);

const dirLight = new THREE.DirectionalLight(0xfff5ee, 1.0);
dirLight.position.set(15, 20, 10);
dirLight.castShadow = true;
dirLight.shadow.mapSize.width = 2048;
dirLight.shadow.mapSize.height = 2048;
dirLight.shadow.camera.left = -25;
dirLight.shadow.camera.right = 25;
dirLight.shadow.camera.top = 20;
dirLight.shadow.camera.bottom = -20;
dirLight.shadow.bias = -0.001;
dirLight.shadow.normalBias = 0.02;
dirLight.name = 'dirLight';
scene.add(dirLight);

const fillLight = new THREE.DirectionalLight(0xe0d0ff, 0.3);
fillLight.position.set(-10, 10, -5);
fillLight.name = 'fillLight';
scene.add(fillLight);

// ---- Car Management & Animation ----
const activeCars = [];
let carIdCounter = 0;
const availableSlots = () => slots.filter(s => !s.occupied && !s.reserved);

// ---- Collision Avoidance ----
// Minimum distance cars must keep from each other (in world units)
const CAR_SAFE_DIST = 2.4;
const PARKING_CLEARANCE = 2.25;
const LOWER_AISLE_Z = -4;
const UPPER_AISLE_Z = 8;
const ENTRY_X = -14;
const EXIT_X = 14;
const MAX_ACTIVE_TRAFFIC = 2;
const ROUTE_ZONES = {
  ENTRY: 'entry',
  LOWER: 'lower',
  UPPER: 'upper',
};

function isTrafficActive(carData) {
  return carData.state !== 'parked' && carData.state !== 'removed';
}

function activeTrafficCount() {
  return activeCars.filter(isTrafficActive).length;
}

function getTrafficLane(carData) {
  return carData.slot?.row ?? 0;
}

function getRouteZonesForSlot(slot, direction = 'entering') {
  if (slot.row === 0) {
    return direction === 'leaving'
      ? [ROUTE_ZONES.LOWER]
      : [ROUTE_ZONES.ENTRY, ROUTE_ZONES.LOWER];
  }

  return direction === 'leaving'
    ? [ROUTE_ZONES.UPPER]
    : [ROUTE_ZONES.ENTRY, ROUTE_ZONES.UPPER];
}

function routesConflict(aZones, bZones) {
  return aZones.some(zone => bZones.includes(zone));
}

function isRouteBusy(routeZones, except = null) {
  return activeCars.some(c =>
    c !== except &&
    isTrafficActive(c) &&
    routesConflict(routeZones, c.routeZones ?? getRouteZonesForSlot(c.slot, c.state))
  );
}

/**
 * Returns true if another moving car is within CAR_SAFE_DIST directly ahead of carData.
 */
function isBlockedAhead(carData) {
  const myPos = carData.mesh.position;
  const wpIdx = carData.waypointIndex;
  if (wpIdx >= carData.waypoints.length) return false;

  // Forward direction toward current waypoint
  const fwd = carData.waypoints[wpIdx].clone().sub(myPos);
  const fwdLen = fwd.length();
  if (fwdLen < 0.001) return false;
  fwd.divideScalar(fwdLen);

  for (const other of activeCars) {
    if (other === carData) continue;
    if (other.state === 'parked' || other.state === 'removed') continue;

    const toOther = other.mesh.position.clone().sub(myPos);
    const dist = toOther.length();
    if (dist < 0.001 || dist > CAR_SAFE_DIST) continue;

    toOther.divideScalar(dist);
    // Only block if the other car is roughly ahead (dot > 0.4 ≈ within ~66° cone)
    if (fwd.dot(toOther) > 0.4) return true;
  }
  return false;
}

function isPositionClear(carData, position, clearance = PARKING_CLEARANCE) {
  return !activeCars.some(other => {
    if (other === carData || other.state === 'removed') return false;
    return other.mesh.position.distanceTo(position) < clearance;
  });
}

// Car states: 'entering', 'driving_to_slot', 'parked', 'leaving'
function spawnCar() {
  const freeSlots = availableSlots().filter(slot => !isRouteBusy(getRouteZonesForSlot(slot, 'entering')));
  if (freeSlots.length === 0 || activeTrafficCount() >= MAX_ACTIVE_TRAFFIC) return false;

  const slot = freeSlots[Math.floor(Math.random() * freeSlots.length)];
  slot.reserved = true;

  const color = carColors[Math.floor(Math.random() * carColors.length)];
  const car = createCar(color);
  const id = carIdCounter++;
  car.name = `car_${id}`;

  car.position.set(-18, 0.05, -4);
  car.rotation.y = 0;
  scene.add(car);

  const plateSprite = createPlateSprite(generatePlate());
  plateSprite.position.y = 3;
  plateSprite.visible = false;
  car.add(plateSprite);

  const slotPos = slot.worldPos;
  const waypoints = [
    new THREE.Vector3(ENTRY_X, 0.05, LOWER_AISLE_Z),
  ];

  if (slot.row === 0) {
    waypoints.push(new THREE.Vector3(-12, 0.05, LOWER_AISLE_Z));
    waypoints.push(new THREE.Vector3(slotPos.x, 0.05, LOWER_AISLE_Z));
  } else {
    waypoints.push(new THREE.Vector3(ENTRY_X, 0.05, UPPER_AISLE_Z));
    waypoints.push(new THREE.Vector3(slotPos.x, 0.05, UPPER_AISLE_Z));
  }
  waypoints.push(new THREE.Vector3(slotPos.x, 0.05, slotPos.z));

  const carData = {
    mesh: car,
    slot,
    state: 'entering',
    waypoints,
    waypointIndex: 0,
    speed: 4.5 + Math.random() * 1.2,
    id,
    plateSprite,
    parkTime: 0,
    maxParkTime: 10 + Math.random() * 14,
    highlighted: false,
    highlightTime: 0,
    billing: 0,
    highlightRing: null,
    routeZones: getRouteZonesForSlot(slot, 'entering'),
  };
  activeCars.push(carData);
  return true;
}

function generatePlate() {
  const letters = 'ABCDEFGHJKLMNPQRSTUVWXYZ';
  const nums = '0123456789';
  let plate = 'KA ';
  plate += nums[Math.floor(Math.random() * 10)] + nums[Math.floor(Math.random() * 10)] + ' ';
  plate += letters[Math.floor(Math.random() * letters.length)] + letters[Math.floor(Math.random() * letters.length)] + ' ';
  plate += nums[Math.floor(Math.random() * 10)] + nums[Math.floor(Math.random() * 10)] + nums[Math.floor(Math.random() * 10)] + nums[Math.floor(Math.random() * 10)];
  return plate;
}

function createPlateSprite(text) {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 80;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  ctx.beginPath();
  roundRect(ctx, 4, 4, 248, 72, 16);
  ctx.fill();
  ctx.strokeStyle = 'rgba(180,160,200,0.5)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  roundRect(ctx, 4, 4, 248, 72, 16);
  ctx.stroke();
  ctx.fillStyle = '#7a6a8a';
  ctx.font = 'bold 26px "Inter", Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, 128, 42);

  const tex = new THREE.CanvasTexture(canvas);
  const mat = new THREE.SpriteMaterial({ map: tex, transparent: true, opacity: 0.9 });
  const sprite = new THREE.Sprite(mat);
  sprite.scale.set(2.5, 0.8, 1);
  return sprite;
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
}

function createHighlightRing(car) {
  const geo = new THREE.RingGeometry(1.2, 1.4, 32);
  geo.rotateX(-Math.PI / 2);
  const mat = new THREE.MeshBasicMaterial({ color: COLORS.gateGlow, transparent: true, opacity: 0.6, side: THREE.DoubleSide });
  const ring = new THREE.Mesh(geo, mat);
  ring.position.y = 0.1;
  car.add(ring);
  return ring;
}

// ---- Leaving path ----
function createLeavePath(carData) {
  const pos = carData.mesh.position.clone();
  if (carData.slot.row === 1) {
    return [
      new THREE.Vector3(pos.x, 0.05, UPPER_AISLE_Z),
      new THREE.Vector3(-18, 0.05, UPPER_AISLE_Z),
    ];
  }

  return [
    new THREE.Vector3(pos.x, 0.05, LOWER_AISLE_Z),
    new THREE.Vector3(EXIT_X, 0.05, LOWER_AISLE_Z),
    new THREE.Vector3(18, 0.05, LOWER_AISLE_Z),
  ];
}

// ---- Dashboard HTML Overlay ----
const dashDiv = document.createElement('div');
dashDiv.id = 'dashboard';
dashDiv.innerHTML = `
  <div class="dash-title">🅿️ Smart Parking</div>
  <div class="dash-row">
    <span class="dash-label">Available</span>
    <span class="dash-value" id="dashAvail">10</span>
  </div>
  <div class="dash-row">
    <span class="dash-label">Occupied</span>
    <span class="dash-value" id="dashOccupied">0</span>
  </div>
  <div class="dash-divider"></div>
  <div class="dash-row">
    <span class="dash-label">Total Revenue</span>
    <span class="dash-value" id="dashBilling">₹ 0</span>
  </div>
  <div class="dash-divider"></div>
  <div class="dash-sub-title">Parked Cars</div>
  <div id="parkedList" class="parked-list"></div>
  <div class="dash-divider"></div>
  <div class="dash-sub-title" style="font-size:9px;opacity:0.7;">₹20 base (≤60min) · +₹2/min after</div>
`;
document.body.appendChild(dashDiv);

const style = document.createElement('style');
style.textContent = `
  @import url('https://fonts.googleapis.com/css2?family=Inter:wght@300;400;600;700&display=swap');
  body { margin: 0; overflow: hidden; font-family: 'Inter', sans-serif; }
  #dashboard {
    position: fixed; top: 16px; right: 16px;
    width: 220px;
    background: rgba(255,255,255,0.82);
    backdrop-filter: blur(16px);
    border: 1px solid rgba(200,180,220,0.3);
    border-radius: 18px;
    padding: 18px;
    color: #5a4a6a;
    z-index: 100;
    box-sizing: border-box;
    max-height: calc(100vh - 32px);
    overflow-y: auto;
  }
  .dash-title {
    font-size: 16px; font-weight: 700; margin-bottom: 14px;
    color: #7a6a8a; text-align: center; letter-spacing: 0.5px;
  }
  .dash-row {
    display: flex; justify-content: space-between; align-items: center;
    margin-bottom: 8px;
  }
  .dash-label { font-size: 12px; font-weight: 400; color: #8a7a9a; }
  .dash-value { font-size: 18px; font-weight: 700; color: #6a5a7a; }
  .dash-divider {
    height: 1px; background: rgba(180,160,200,0.2);
    margin: 10px 0;
  }
  .dash-sub-title {
    font-size: 11px; font-weight: 600; color: #9a8aaa;
    text-transform: uppercase; letter-spacing: 1px; margin-bottom: 8px;
  }
  .parked-list { max-height: 200px; overflow-y: auto; }
  .parked-item {
    display: flex; justify-content: space-between; align-items: center;
    padding: 5px 8px; margin-bottom: 4px;
    background: rgba(200,180,220,0.1);
    border-radius: 8px; font-size: 10px;
  }
  .parked-item .plate { font-weight: 600; color: #6a5a7a; }
  .parked-item .time { color: #9a8aaa; }
  .parked-item .cost { color: #e09070; font-weight: 600; }
  #dashboard::-webkit-scrollbar { width: 4px; }
  #dashboard::-webkit-scrollbar-thumb { background: rgba(180,160,200,0.3); border-radius: 2px; }
`;
document.head.appendChild(style);

// ---- Animation Loop ----
const clock = new THREE.Clock();
let totalRevenue = 0;
let spawnTimer = 0;
const SPAWN_INTERVAL = 1.5;

function updateCar(carData, dt) {
  const car = carData.mesh;

  if (carData.state === 'entering' || carData.state === 'driving_to_slot') {
    if (carData.state === 'entering') {
      carData.state = 'driving_to_slot';
      carData.plateSprite.visible = true;
      carData.highlightRing = createHighlightRing(car);
    }

    if (carData.waypointIndex < carData.waypoints.length) {
      const target = carData.waypoints[carData.waypointIndex];
      const dir = target.clone().sub(car.position);
      const dist = dir.length();

      if (dist < 0.1) {
        carData.waypointIndex++;
      } else {
        // ---- Collision avoidance: stop if another car is too close ahead ----
        if (!isBlockedAhead(carData)) {
          dir.normalize();
          const move = Math.min(carData.speed * dt, dist);
          const nextPosition = car.position.clone().add(dir.clone().multiplyScalar(move));

          if (isPositionClear(carData, nextPosition, 2.35)) {
            car.position.copy(nextPosition);

            // Face direction of travel
            const angle = Math.atan2(dir.x, dir.z);
            car.rotation.y = THREE.MathUtils.lerp(car.rotation.y, angle, 0.1);
          }
        }
        // When blocked, car simply waits (no position change, no rotation jitter)
      }

      const distToGate = car.position.distanceTo(new THREE.Vector3(-14, 0.05, -4));
      if (distToGate < 5) {
        barrierPivot.rotation.x = THREE.MathUtils.lerp(barrierPivot.rotation.x, -Math.PI / 2.5, 0.05);
      }
    } else {
      // Arrived at slot
      carData.state = 'parked';
      carData.slot.occupied = true;
      carData.slot.car = carData;
      carData.plateSprite.visible = false;
      if (carData.highlightRing) {
        car.remove(carData.highlightRing);
        carData.highlightRing.geometry.dispose();
        carData.highlightRing.material.dispose();
        carData.highlightRing = null;
      }
      barrierPivot.rotation.x = THREE.MathUtils.lerp(barrierPivot.rotation.x, 0, 0.05);
    }
  } else if (carData.state === 'parked') {
    carData.parkTime = Math.min(carData.parkTime + dt, carData.maxParkTime);

    // ---- Fixed billing: ₹20 base (≤60 virtual min), +₹2/min beyond ----
    carData.billing = calcBilling(carData.parkTime);

    const leavePath = createLeavePath(carData);
    const leaveZones = getRouteZonesForSlot(carData.slot, 'leaving');
    if (
      carData.parkTime >= carData.maxParkTime &&
      activeTrafficCount() < MAX_ACTIVE_TRAFFIC &&
      !isRouteBusy(leaveZones, carData) &&
      isPositionClear(carData, leavePath[0], 2.6)
    ) {
      carData.state = 'leaving';
      carData.slot.occupied = false;
      carData.slot.reserved = false;
      carData.slot.car = null;
      carData.waypoints = leavePath;
      carData.waypointIndex = 0;
      carData.routeZones = leaveZones;
      totalRevenue += carData.billing;
    }
  } else if (carData.state === 'leaving') {
    if (carData.waypointIndex < carData.waypoints.length) {
      const target = carData.waypoints[carData.waypointIndex];
      const dir = target.clone().sub(car.position);
      const dist = dir.length();

      if (dist < 0.1) {
        carData.waypointIndex++;
      } else {
        // ---- Collision avoidance on exit road too ----
        if (!isBlockedAhead(carData)) {
          dir.normalize();
          const move = Math.min((carData.speed + 1) * dt, dist);
          const nextPosition = car.position.clone().add(dir.clone().multiplyScalar(move));

          if (isPositionClear(carData, nextPosition, 2.35)) {
            car.position.copy(nextPosition);
            const angle = Math.atan2(dir.x, dir.z);
            car.rotation.y = THREE.MathUtils.lerp(car.rotation.y, angle, 0.1);
          }
        }
      }
    } else {
      scene.remove(car);
      car.traverse(c => {
        if (c.geometry) c.geometry.dispose();
        if (c.material) {
          if (c.material.map) c.material.map.dispose();
          c.material.dispose();
        }
      });
      carData.state = 'removed';
    }
  }
}

function updateSlots(time) {
  slots.forEach(slot => {
    const glowColor = slot.occupied ? COLORS.slotRed : COLORS.slotGreen;
    const pulse = 0.6 + 0.4 * Math.sin(time * 2 + slot.col * 0.5);
    slot.glow.material.color.setHex(glowColor);
    slot.glow.material.opacity = slot.occupied ? 0.6 + 0.2 * Math.sin(time * 3) : pulse * 0.7;

    const sensorMesh = slot.sensor.children[0];
    if (slot.occupied) {
      sensorMesh.material.emissiveIntensity = 0.6 + 0.3 * Math.sin(time * 4);
      sensorMesh.material.color.setHex(COLORS.slotRed);
      sensorMesh.material.emissive.setHex(COLORS.slotRed);
    } else {
      sensorMesh.material.emissiveIntensity = 0.2 + 0.1 * Math.sin(time * 2);
      sensorMesh.material.color.setHex(COLORS.sensorGlow);
      sensorMesh.material.emissive.setHex(COLORS.sensorGlow);
    }
  });
}

function updateDashboard() {
  const occupied = slots.filter(s => s.occupied).length;
  const avail = slots.length - occupied;

  document.getElementById('dashAvail').textContent = avail;
  document.getElementById('dashOccupied').textContent = occupied;

  // Live revenue = finalized + currently accumulating
  const liveTotal = totalRevenue + activeCars
    .filter(c => c.state === 'parked')
    .reduce((s, c) => s + c.billing, 0);
  document.getElementById('dashBilling').textContent = `₹ ${liveTotal}`;

  const listDiv = document.getElementById('parkedList');
  const parkedCars = activeCars.filter(c => c.state === 'parked');
  listDiv.innerHTML = parkedCars.map(c => {
    const timeStr = formatVirtualTime(c.parkTime);
    const bill = calcBilling(c.parkTime);
    return `<div class="parked-item">
      <span class="plate">Slot ${c.slot.row * 5 + c.slot.col + 1}</span>
      <span class="time">${timeStr}</span>
      <span class="cost">₹${bill}</span>
    </div>`;
  }).join('');
}

function animateTrees(time) {
  trees.children.forEach((tree, i) => {
    const foliage = tree.children[1];
    if (foliage) {
      foliage.position.x = Math.sin(time * 0.8 + i * 1.3) * 0.05;
      foliage.position.z = Math.cos(time * 0.6 + i * 0.9) * 0.03;
    }
  });
}

function animate() {
  const dt = Math.min(clock.getDelta(), 0.05);
  const time = clock.getElapsedTime();

  controls.update();

  spawnTimer += dt;
  if (
    spawnTimer > SPAWN_INTERVAL &&
    availableSlots().length > 0 &&
    activeTrafficCount() < MAX_ACTIVE_TRAFFIC
  ) {
    if (spawnCar()) spawnTimer = 0;
  }

  activeCars.forEach(c => {
    if (c.state !== 'removed') updateCar(c, dt);
  });

  for (let i = activeCars.length - 1; i >= 0; i--) {
    if (activeCars[i].state === 'removed') activeCars.splice(i, 1);
  }

  const anyNearGate = activeCars.some(c =>
    c.state === 'driving_to_slot' &&
    c.mesh.position.distanceTo(new THREE.Vector3(-14, 0.05, -4)) < 5
  );
  if (!anyNearGate) {
    barrierPivot.rotation.x = THREE.MathUtils.lerp(barrierPivot.rotation.x, 0, 0.03);
  }

  updateSlots(time);
  animateTrees(time);
  updateDashboard();

  gateLight.intensity = 1.5 + 0.5 * Math.sin(time * 2);

  renderer.render(scene, camera);
}

renderer.setAnimationLoop(animate);

setTimeout(() => {
  spawnCar();
}, 500);
setTimeout(() => {
  spawnCar();
}, 1200);

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});
