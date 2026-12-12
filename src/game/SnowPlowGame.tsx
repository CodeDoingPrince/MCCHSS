import { useCallback, useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import {
  ArrowLeft,
  Pause,
  Play,
  RotateCcw,
  ShoppingBag,
  Volume2,
  VolumeX,
  Wrench,
} from 'lucide-react';
import {
  INITIAL_UPGRADES,
  UPGRADE_CATALOG,
  awardSnowClear,
  canPurchaseUpgrade,
  computeTruckStats,
  getUpgradeCost,
  isShiftComplete,
  stepPlowPhysics,
  type PlowInput,
  type PlowPhysicsState,
  type UpgradeId,
  type UpgradeLevels,
} from './plowRules';
import { PlowAudioEngine } from './plowAudio';

type GamePhase = 'title' | 'playing' | 'paused' | 'shop' | 'victory';

interface SnowPlowGameProps {
  onExit: () => void;
  autoStart?: boolean;
}

interface HudSnapshot {
  score: number;
  bestScore: number;
  coins: number;
  clearedPct: number;
  combo: number;
  shift: number;
  speedKmh: number;
  isDrifting: boolean;
}

interface BuildingCollider {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
}

interface SnowPatch {
  x: number;
  z: number;
  depth: number; // 1 = unplowed, 0 = cleared
  scaleY: number;
  cleared: boolean;
}

interface SprayParticle {
  active: boolean;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  life: number;
  maxLife: number;
  size: number;
}

const SAVE_KEY = 'alpine_plow_save_v1';

// Reusable scratch math objects outside the animation loop (Zero-GC discipline)
const _dummy = new THREE.Object3D();
const _targetCamPos = new THREE.Vector3();
const _targetLook = new THREE.Vector3();
const _currentLook = new THREE.Vector3(0, 0, 0);
const _colorTmp = new THREE.Color();

function createProceduralRoadTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#384152';
  ctx.fillRect(0, 0, 256, 256);

  // Subtle cobblestone & asphalt grit
  for (let i = 0; i < 1400; i++) {
    const x = Math.random() * 256;
    const y = Math.random() * 256;
    const v = 46 + Math.floor(Math.random() * 28);
    ctx.fillStyle = `rgb(${v}, ${v + 6}, ${v + 15})`;
    ctx.fillRect(x, y, 2, 2);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(8, 8);
  return tex;
}

function createProceduralSnowBumpTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#d8d8d8';
  ctx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 900; i++) {
    const x = Math.random() * 256;
    const y = Math.random() * 256;
    const shade = 185 + Math.floor(Math.random() * 65);
    ctx.fillStyle = `rgb(${shade},${shade},${shade})`;
    ctx.beginPath();
    ctx.arc(x, y, 2 + Math.random() * 6, 0, Math.PI * 2);
    ctx.fill();
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(6, 6);
  return tex;
}

function createContactShadowTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d')!;
  const grad = ctx.createRadialGradient(64, 64, 12, 64, 64, 62);
  grad.addColorStop(0, 'rgba(15, 23, 42, 0.55)');
  grad.addColorStop(0.6, 'rgba(15, 23, 42, 0.22)');
  grad.addColorStop(1, 'rgba(15, 23, 42, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 128, 128);
  return new THREE.CanvasTexture(canvas);
}

/**
 * Composite 11-part procedural snowplow truck pivoted at bottom-center (y = 0).
 */
function buildSnowplowTruck(shadowTex: THREE.CanvasTexture): {
  group: THREE.Group;
  bladeGroup: THREE.Group;
  beaconLight: THREE.Mesh;
  wheels: THREE.Mesh[];
} {
  const group = new THREE.Group();

  const redPaint = new THREE.MeshStandardMaterial({
    color: 0xd94826,
    roughness: 0.42,
    metalness: 0.18,
  });
  const darkChassis = new THREE.MeshStandardMaterial({
    color: 0x1e293b,
    roughness: 0.78,
    metalness: 0.35,
  });
  const glassMat = new THREE.MeshStandardMaterial({
    color: 0x8ec5e8,
    roughness: 0.14,
    metalness: 0.25,
  });
  const chromeMat = new THREE.MeshStandardMaterial({
    color: 0xe2e8f0,
    roughness: 0.2,
    metalness: 0.88,
  });
  const steelBladeMat = new THREE.MeshStandardMaterial({
    color: 0xf59e0b,
    roughness: 0.32,
    metalness: 0.62,
  });
  const rubberMat = new THREE.MeshStandardMaterial({
    color: 0x111827,
    roughness: 0.92,
    metalness: 0.05,
  });
  const headlampMat = new THREE.MeshStandardMaterial({
    color: 0xfef3c7,
    emissive: 0xfde68a,
    emissiveIntensity: 1.5,
    roughness: 0.2,
  });

  // Soft contact shadow disc
  const shadowDisc = new THREE.Mesh(
    new THREE.PlaneGeometry(3.8, 5.2),
    new THREE.MeshBasicMaterial({
      map: shadowTex,
      transparent: true,
      depthWrite: false,
      opacity: 0.65,
    })
  );
  shadowDisc.rotation.x = -Math.PI / 2;
  shadowDisc.position.y = 0.03;
  group.add(shadowDisc);

  // 1. Chassis frame
  const chassis = new THREE.Mesh(new THREE.BoxGeometry(1.75, 0.36, 3.6), darkChassis);
  chassis.position.set(0, 0.56, 0.1);
  chassis.castShadow = true;
  group.add(chassis);

  // 2. Engine hood (front -Z)
  const hood = new THREE.Mesh(new THREE.BoxGeometry(1.55, 0.62, 1.05), redPaint);
  hood.position.set(0, 0.95, -0.95);
  hood.castShadow = true;
  group.add(hood);

  // 3. Main cab
  const cab = new THREE.Mesh(new THREE.BoxGeometry(1.68, 1.15, 1.25), redPaint);
  cab.position.set(0, 1.32, 0.05);
  cab.castShadow = true;
  group.add(cab);

  // 4. Glossy windshield & side windows band
  const windshield = new THREE.Mesh(new THREE.BoxGeometry(1.72, 0.46, 0.92), glassMat);
  windshield.position.set(0, 1.5, -0.02);
  group.add(windshield);

  // 5. Roof cap + amber rotating beacon
  const roofCap = new THREE.Mesh(new THREE.BoxGeometry(1.56, 0.12, 1.12), chromeMat);
  roofCap.position.set(0, 1.94, 0.05);
  group.add(roofCap);

  const beaconMat = new THREE.MeshStandardMaterial({
    color: 0xf59e0b,
    emissive: 0xf59e0b,
    emissiveIntensity: 1.8,
    roughness: 0.2,
  });
  const beaconLight = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.18, 0.24, 14), beaconMat);
  beaconLight.position.set(0, 2.12, 0.05);
  group.add(beaconLight);

  // 6. Salt hopper bed (rear +Z)
  const hopper = new THREE.Mesh(new THREE.BoxGeometry(1.58, 0.72, 1.35), darkChassis);
  hopper.position.set(0, 1.05, 1.28);
  hopper.castShadow = true;
  group.add(hopper);

  const saltMound = new THREE.Mesh(
    new THREE.ConeGeometry(0.68, 0.35, 6),
    new THREE.MeshStandardMaterial({ color: 0xf1f5f9, roughness: 0.9 })
  );
  saltMound.position.set(0, 1.54, 1.28);
  group.add(saltMound);

  // 7. Chrome exhaust stack
  const exhaust = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.08, 1.35, 10), chromeMat);
  exhaust.position.set(0.88, 1.48, 0.62);
  group.add(exhaust);

  // 8. Headlights
  const leftLamp = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.18, 0.08), headlampMat);
  leftLamp.position.set(-0.54, 0.92, -1.49);
  const rightLamp = leftLamp.clone();
  rightLamp.position.x = 0.54;
  group.add(leftLamp, rightLamp);

  // 9. Four rugged wheels with metallic rims
  const wheelGeo = new THREE.CylinderGeometry(0.42, 0.42, 0.34, 16);
  wheelGeo.rotateZ(Math.PI / 2);
  const hubGeo = new THREE.CylinderGeometry(0.18, 0.18, 0.37, 10);
  hubGeo.rotateZ(Math.PI / 2);

  const wheelPositions: [number, number][] = [
    [-0.92, -0.95],
    [0.92, -0.95],
    [-0.92, 1.18],
    [0.92, 1.18],
  ];
  const wheels: THREE.Mesh[] = [];
  for (const [wx, wz] of wheelPositions) {
    const w = new THREE.Mesh(wheelGeo, rubberMat);
    w.position.set(wx, 0.42, wz);
    w.castShadow = true;
    const hub = new THREE.Mesh(hubGeo, chromeMat);
    w.add(hub);
    group.add(w);
    wheels.push(w);
  }

  // 10 & 11. Hydraulic A-frame + Curved Angled Steel Plow Blade
  const bladeGroup = new THREE.Group();
  bladeGroup.position.set(0, 0.56, -1.95);

  const armL = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.12, 0.85), darkChassis);
  armL.position.set(-0.45, -0.04, 0.36);
  const armR = armL.clone();
  armR.position.x = 0.45;
  bladeGroup.add(armL, armR);

  // Extruded curved steel scoop blade
  const bladeShape = new THREE.Shape();
  bladeShape.moveTo(0, 0);
  bladeShape.quadraticCurveTo(-0.32, 0.45, -0.08, 0.95);
  bladeShape.lineTo(0.08, 0.95);
  bladeShape.quadraticCurveTo(-0.16, 0.45, 0.14, 0);
  bladeShape.closePath();

  const bladeExtrude = new THREE.ExtrudeGeometry(bladeShape, {
    depth: 2.7,
    bevelEnabled: true,
    bevelThickness: 0.04,
    bevelSize: 0.03,
    bevelSegments: 2,
  });
  bladeExtrude.center();
  bladeExtrude.rotateY(Math.PI / 2);
  const bladeMesh = new THREE.Mesh(bladeExtrude, steelBladeMat);
  bladeMesh.position.set(0, 0.04, -0.05);
  bladeMesh.rotation.y = 0.12; // Slight natural plow throw angle
  bladeMesh.castShadow = true;
  bladeGroup.add(bladeMesh);

  // Steel bottom scraper lip
  const scraperLip = new THREE.Mesh(new THREE.BoxGeometry(2.74, 0.12, 0.14), chromeMat);
  scraperLip.position.set(0, -0.44, -0.14);
  scraperLip.rotation.y = 0.12;
  bladeGroup.add(scraperLip);

  group.add(bladeGroup);

  return { group, bladeGroup, beaconLight, wheels };
}

/**
 * Composite 7-part cozy alpine chalet cabin grounded at y = 0.
 */
function buildAlpineCabin(
  width: number,
  depth: number,
  wallHex: number,
  roofHex: number
): THREE.Group {
  const cabin = new THREE.Group();

  const stoneMat = new THREE.MeshStandardMaterial({ color: 0x64748b, roughness: 0.9 });
  const wallMat = new THREE.MeshStandardMaterial({ color: wallHex, roughness: 0.78 });
  const roofMat = new THREE.MeshStandardMaterial({ color: roofHex, roughness: 0.65 });
  const snowRoofMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.85 });
  const windowMat = new THREE.MeshStandardMaterial({
    color: 0xffd27d,
    emissive: 0xffa73b,
    emissiveIntensity: 1.25,
    roughness: 0.25,
  });

  // 1. Stone foundation
  const foundation = new THREE.Mesh(new THREE.BoxGeometry(width + 0.3, 0.45, depth + 0.3), stoneMat);
  foundation.position.y = 0.225;
  foundation.receiveShadow = true;
  cabin.add(foundation);

  // 2. Timber walls
  const wallH = 2.6;
  const walls = new THREE.Mesh(new THREE.BoxGeometry(width, wallH, depth), wallMat);
  walls.position.y = 0.45 + wallH / 2;
  walls.castShadow = true;
  walls.receiveShadow = true;
  cabin.add(walls);

  // 3. Pitched roof + snow cap
  const roofH = 1.9;
  const roofShape = new THREE.Shape();
  roofShape.moveTo(-width * 0.58, 0);
  roofShape.lineTo(0, roofH);
  roofShape.lineTo(width * 0.58, 0);
  roofShape.closePath();

  const roofGeo = new THREE.ExtrudeGeometry(roofShape, {
    depth: depth + 0.7,
    bevelEnabled: false,
  });
  roofGeo.translate(0, 0, -(depth + 0.7) / 2);
  const roof = new THREE.Mesh(roofGeo, roofMat);
  roof.position.y = 0.45 + wallH - 0.05;
  roof.castShadow = true;
  cabin.add(roof);

  // 4. Thick snow blanket resting on roof ridge
  const snowCap = new THREE.Mesh(roofGeo, snowRoofMat);
  snowCap.scale.set(1.02, 0.95, 0.99);
  snowCap.position.y = 0.45 + wallH + 0.12;
  cabin.add(snowCap);

  // 5. Stone chimney
  const chimney = new THREE.Mesh(new THREE.BoxGeometry(0.65, 1.9, 0.65), stoneMat);
  chimney.position.set(width * 0.26, 0.45 + wallH + 1.0, -depth * 0.15);
  chimney.castShadow = true;
  cabin.add(chimney);

  // 6. Warm glowing windows on front and side
  const winGeo = new THREE.BoxGeometry(0.72, 0.78, 0.08);
  const win1 = new THREE.Mesh(winGeo, windowMat);
  win1.position.set(-width * 0.24, 1.85, depth / 2 + 0.02);
  const win2 = win1.clone();
  win2.position.x = width * 0.24;
  cabin.add(win1, win2);

  // 7. Timber door
  const door = new THREE.Mesh(
    new THREE.BoxGeometry(0.75, 1.45, 0.1),
    new THREE.MeshStandardMaterial({ color: 0x451a03, roughness: 0.8 })
  );
  door.position.set(0, 1.18, depth / 2 + 0.02);
  cabin.add(door);

  return cabin;
}

/**
 * Tall Alpine Village Clocktower Landmark centered on the northern plaza (visible on spawn).
 */
function buildClockTower(): THREE.Group {
  const tower = new THREE.Group();
  const stoneMat = new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.85 });
  const timberMat = new THREE.MeshStandardMaterial({ color: 0x7c2d12, roughness: 0.75 });
  const spireMat = new THREE.MeshStandardMaterial({ color: 0x1e3a5f, roughness: 0.45, metalness: 0.25 });
  const faceMat = new THREE.MeshStandardMaterial({
    color: 0xfef9c3,
    emissive: 0xfde047,
    emissiveIntensity: 0.85,
    roughness: 0.25,
  });

  const base = new THREE.Mesh(new THREE.BoxGeometry(3.4, 1.4, 3.4), stoneMat);
  base.position.y = 0.7;
  base.castShadow = true;
  tower.add(base);

  const shaft = new THREE.Mesh(new THREE.BoxGeometry(2.5, 5.4, 2.5), timberMat);
  shaft.position.y = 4.1;
  shaft.castShadow = true;
  tower.add(shaft);

  const belfry = new THREE.Mesh(new THREE.BoxGeometry(2.9, 1.8, 2.9), stoneMat);
  belfry.position.y = 7.6;
  belfry.castShadow = true;
  tower.add(belfry);

  const clockFace = new THREE.Mesh(new THREE.CylinderGeometry(0.78, 0.78, 0.14, 20), faceMat);
  clockFace.rotation.x = Math.PI / 2;
  clockFace.position.set(0, 7.6, 1.44);
  tower.add(clockFace);

  const spire = new THREE.Mesh(new THREE.ConeGeometry(2.15, 3.4, 4), spireMat);
  spire.rotation.y = Math.PI / 4;
  spire.position.y = 10.2;
  spire.castShadow = true;
  tower.add(spire);

  return tower;
}

export function SnowPlowGame({ onExit, autoStart = false }: SnowPlowGameProps) {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const audioRef = useRef<PlowAudioEngine | null>(null);

  const [phase, setPhase] = useState<GamePhase>(autoStart ? 'playing' : 'title');
  const phaseRef = useRef<GamePhase>(phase);

  const [muted, setMuted] = useState(false);
  const [upgrades, setUpgrades] = useState<UpgradeLevels>(() => {
    try {
      const saved = window.localStorage.getItem(SAVE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved) as { upgrades?: UpgradeLevels };
        if (parsed.upgrades) return parsed.upgrades;
      }
    } catch {
      // ignore
    }
    return INITIAL_UPGRADES;
  });
  const upgradesRef = useRef<UpgradeLevels>(upgrades);

  const [hud, setHud] = useState<HudSnapshot>(() => {
    let bestScore = 0;
    let coins = 0;
    try {
      const saved = window.localStorage.getItem(SAVE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved) as { bestScore?: number; coins?: number };
        bestScore = parsed.bestScore ?? 0;
        coins = parsed.coins ?? 0;
      }
    } catch {
      // ignore
    }
    return {
      score: 0,
      bestScore,
      coins,
      clearedPct: 0,
      combo: 1,
      shift: 1,
      speedKmh: 0,
      isDrifting: false,
    };
  });

  // Mutable simulation state stored in refs so 60Hz loop never triggers React remounts
  const simRef = useRef<{
    physics: PlowPhysicsState;
    score: number;
    bestScore: number;
    coins: number;
    shift: number;
    clearedCount: number;
    totalPatches: number;
    hitstop: number;
    trauma: number;
    resetRequested: boolean;
    nextShiftRequested: boolean;
  }>({
    physics: {
      x: 0,
      z: 14,
      heading: 0,
      speed: 0,
      lateralVel: 0,
      isDrifting: false,
      driftDuration: 0,
      comboMultiplier: 1,
      comboTimer: 0,
    },
    score: 0,
    bestScore: hud.bestScore,
    coins: hud.coins,
    shift: 1,
    clearedCount: 0,
    totalPatches: 1,
    hitstop: 0,
    trauma: 0,
    resetRequested: false,
    nextShiftRequested: false,
  });

  const keysRef = useRef<Set<string>>(new Set());

  const persistProgress = useCallback((nextCoins: number, nextBest: number, nextUpgrades: UpgradeLevels) => {
    try {
      window.localStorage.setItem(
        SAVE_KEY,
        JSON.stringify({ coins: nextCoins, bestScore: nextBest, upgrades: nextUpgrades })
      );
    } catch {
      // ignore
    }
  }, []);

  // Sync phase to body dataset for state observability
  useEffect(() => {
    phaseRef.current = phase;
    const mapped =
      phase === 'victory' ? 'gameover' : phase === 'shop' ? 'paused' : phase;
    document.body.dataset.state = mapped;
    return () => {
      delete document.body.dataset.state;
    };
  }, [phase]);

  useEffect(() => {
    upgradesRef.current = upgrades;
  }, [upgrades]);

  const startPlaying = useCallback(() => {
    if (document.activeElement instanceof HTMLElement) {
      document.activeElement.blur();
    }
    keysRef.current.clear();
    setPhase('playing');
  }, []);

  const handleRestartShift = useCallback(() => {
    simRef.current.resetRequested = true;
    keysRef.current.clear();
    setPhase('playing');
  }, []);

  const handleNextShift = useCallback(() => {
    simRef.current.nextShiftRequested = true;
    keysRef.current.clear();
    setPhase('playing');
  }, []);

  const toggleMute = useCallback(() => {
    setMuted((prev) => {
      const next = !prev;
      audioRef.current?.setMuted(next);
      return next;
    });
  }, []);

  const handleBuyUpgrade = useCallback(
    (id: UpgradeId) => {
      const check = canPurchaseUpgrade(simRef.current.coins, upgradesRef.current, id);
      if (!check.ok) return;

      const nextCoins = simRef.current.coins - check.cost;
      const nextUpgrades: UpgradeLevels = {
        ...upgradesRef.current,
        [id]: check.nextLevel,
      };
      simRef.current.coins = nextCoins;
      upgradesRef.current = nextUpgrades;
      setUpgrades(nextUpgrades);
      setHud((prev) => ({ ...prev, coins: nextCoins }));
      persistProgress(nextCoins, simRef.current.bestScore, nextUpgrades);
      audioRef.current?.playUpgradeFanfare();
    },
    [persistProgress]
  );

  // Unified keyboard listener on window
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const code = e.code;
      if (
        code === 'ArrowUp' ||
        code === 'ArrowDown' ||
        code === 'ArrowLeft' ||
        code === 'ArrowRight' ||
        code === 'Space'
      ) {
        e.preventDefault();
      }

      if (phaseRef.current === 'title' && (code === 'Enter' || code === 'Space')) {
        startPlaying();
        return;
      }

      if (code === 'KeyM') {
        toggleMute();
        return;
      }

      if (code === 'Escape' || code === 'KeyP') {
        if (phaseRef.current === 'playing') {
          keysRef.current.clear();
          setPhase('paused');
        } else if (phaseRef.current === 'paused' || phaseRef.current === 'shop') {
          keysRef.current.clear();
          setPhase('playing');
        }
        return;
      }

      if (code === 'KeyB') {
        if (phaseRef.current === 'playing') {
          keysRef.current.clear();
          setPhase('shop');
        } else if (phaseRef.current === 'shop') {
          keysRef.current.clear();
          setPhase('playing');
        }
        return;
      }

      keysRef.current.add(code);
    };

    const onKeyUp = (e: KeyboardEvent) => {
      keysRef.current.delete(e.code);
    };

    const clearKeys = () => {
      keysRef.current.clear();
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('blur', clearKeys);
    document.addEventListener('visibilitychange', clearKeys);

    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', clearKeys);
      document.removeEventListener('visibilitychange', clearKeys);
    };
  }, [startPlaying, toggleMute]);

  // Mount Three.js WebGL scene ONCE (`useEffect(..., [])`)
  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const audio = new PlowAudioEngine();
    audioRef.current = audio;

    // Software WebGL detection (from GPU renderer string, never userAgent)
    const isSoftwareGl = (() => {
      const probe = document.createElement('canvas').getContext('webgl2');
      if (!probe) return true;
      const ext = probe.getExtension('WEBGL_debug_renderer_info');
      const param = ext ? ext.UNMASKED_RENDERER_WEBGL : probe.RENDERER;
      const gpu = String(probe.getParameter(param));
      probe.getExtension('WEBGL_lose_context')?.loseContext();
      return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
    })();

    const renderer = new THREE.WebGLRenderer({
      antialias: !isSoftwareGl,
      powerPreference: 'high-performance',
    });
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.1;
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.setSize(container.clientWidth || window.innerWidth, container.clientHeight || window.innerHeight);
    container.innerHTML = '';
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    const skyColor = new THREE.Color(0xd6e6f5);
    scene.background = skyColor;
    scene.fog = new THREE.FogExp2(0xd6e6f5, 0.0085);

    // Mandatory Studio PBR RoomEnvironment reflections
    const pmrem = new THREE.PMREMGenerator(renderer);
    scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    pmrem.dispose();

    // True Isometric Orthographic Camera
    const frustumSize = 24;
    const getAspect = () =>
      (container.clientWidth || window.innerWidth) /
      Math.max(1, container.clientHeight || window.innerHeight);
    const aspect0 = getAspect();
    const camera = new THREE.OrthographicCamera(
      (-frustumSize * aspect0) / 2,
      (frustumSize * aspect0) / 2,
      frustumSize / 2,
      -frustumSize / 2,
      0.1,
      200
    );
    camera.position.set(22, 24, 34);
    camera.lookAt(0, 0, 10);

    // Warm winter sun key light + cool sky/ground HemisphereLight fill
    const hemi = new THREE.HemisphereLight(0xcfe5ff, 0x6b7c93, 0.85);
    scene.add(hemi);

    const sun = new THREE.DirectionalLight(0xfff1d6, 1.65);
    sun.position.set(26, 42, 22);
    sun.castShadow = !isSoftwareGl;
    sun.shadow.mapSize.set(1024, 1024);
    sun.shadow.camera.near = 5;
    sun.shadow.camera.far = 110;
    const d = 34;
    sun.shadow.camera.left = -d;
    sun.shadow.camera.right = d;
    sun.shadow.camera.top = d;
    sun.shadow.camera.bottom = -d;
    sun.shadow.bias = -0.0005;
    sun.shadow.normalBias = 0.02;
    scene.add(sun);

    // Textures
    const roadTex = createProceduralRoadTexture();
    const snowBumpTex = createProceduralSnowBumpTexture();
    const shadowTex = createContactShadowTexture();
    const maxAniso = renderer.capabilities.getMaxAnisotropy();
    roadTex.anisotropy = maxAniso;

    // Extended outer snow valley floor (never boxed inside walls!)
    const valleyFloor = new THREE.Mesh(
      new THREE.PlaneGeometry(240, 240),
      new THREE.MeshStandardMaterial({
        color: 0xeef5fc,
        roughness: 0.88,
        bumpMap: snowBumpTex,
        bumpScale: 0.08,
      })
    );
    valleyFloor.rotation.x = -Math.PI / 2;
    valleyFloor.receiveShadow = true;
    scene.add(valleyFloor);

    // Village road network (disjoint Y = +0.025 so zero Z-fighting)
    const roadMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: roadTex,
      roughness: 0.82,
      metalness: 0.05,
    });

    const addRoadStrip = (w: number, l: number, x: number, z: number) => {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(w, l), roadMat);
      m.rotation.x = -Math.PI / 2;
      m.position.set(x, 0.025, z);
      m.receiveShadow = true;
      scene.add(m);
    };

    // Wide village loop + central cross avenue (all corridors >= 7.5m wide!)
    addRoadStrip(8.5, 48, 0, 0); // North-South Main Street
    addRoadStrip(48, 8.5, 0, 0); // East-West Market Street
    addRoadStrip(48, 7.5, 0, 20); // South Ring Road
    addRoadStrip(48, 7.5, 0, -20); // North Ring Road
    addRoadStrip(7.5, 48, -20, 0); // West Ring Road
    addRoadStrip(7.5, 48, 20, 0); // East Ring Road

    // Cozy Alpine Village Cabins + Clocktower Landmark + Colliders
    const colliders: BuildingCollider[] = [];

    const placeCabin = (
      x: number,
      z: number,
      w: number,
      dep: number,
      wallHex: number,
      roofHex: number,
      rotY: number
    ) => {
      const c = buildAlpineCabin(w, dep, wallHex, roofHex);
      c.position.set(x, 0, z);
      c.rotation.y = rotY;
      scene.add(c);
      const halfW = (rotY % Math.PI === 0 ? w : dep) / 2 + 0.9;
      const halfD = (rotY % Math.PI === 0 ? dep : w) / 2 + 0.9;
      colliders.push({ minX: x - halfW, maxX: x + halfW, minZ: z - halfD, maxZ: z + halfD });
    };

    // Four cozy residential/shop quadrants around the central crossroad
    placeCabin(-10.5, -10.5, 5.4, 4.4, 0xd4a373, 0x7f1d1d, 0);
    placeCabin(10.5, -10.5, 5.2, 4.6, 0xcbd5e1, 0x1e3a5f, 0);
    placeCabin(-10.5, 10.5, 5.5, 4.5, 0xe6ccb2, 0x14532d, Math.PI);
    placeCabin(10.5, 10.5, 5.0, 4.4, 0xf1f5f9, 0x9a3412, Math.PI);

    // Tall Clocktower Landmark directly ahead on the northern edge (-Z = -27)
    const clockTower = buildClockTower();
    clockTower.position.set(0, 0, -27.5);
    scene.add(clockTower);
    colliders.push({ minX: -2.5, maxX: 2.5, minZ: -30, maxZ: -25 });

    // Warm Village Streetlamps along Main Street
    const postMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.6, metalness: 0.5 });
    const lanternMat = new THREE.MeshStandardMaterial({
      color: 0xfef08a,
      emissive: 0xfbbf24,
      emissiveIntensity: 1.8,
    });
    const lampCoords: [number, number][] = [
      [-5.2, -14],
      [5.2, -14],
      [-5.2, 14],
      [5.2, 14],
      [-14, -5.2],
      [14, 5.2],
    ];
    for (const [lx, lz] of lampCoords) {
      const lamp = new THREE.Group();
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.12, 3.4, 8), postMat);
      post.position.y = 1.7;
      const head = new THREE.Mesh(new THREE.SphereGeometry(0.24, 10, 10), lanternMat);
      head.position.y = 3.5;
      lamp.add(post, head);
      lamp.position.set(lx, 0, lz);
      scene.add(lamp);
    }

    // Perimeter Alpine Pine Groves (InstancedMesh with scale & tint variation)
    const pinePositions: [number, number][] = [];
    for (let i = 0; i < 68; i++) {
      const angle = (i / 68) * Math.PI * 2 + (i % 3) * 0.08;
      const radius = 32 + (i % 5) * 4.8;
      pinePositions.push([Math.cos(angle) * radius, Math.sin(angle) * radius]);
    }
    const trunkGeo = new THREE.CylinderGeometry(0.25, 0.36, 1.4, 7);
    const coneGeo = new THREE.ConeGeometry(1.65, 4.2, 7);
    const snowTopGeo = new THREE.ConeGeometry(1.1, 2.2, 7);

    const trunks = new THREE.InstancedMesh(
      trunkGeo,
      new THREE.MeshStandardMaterial({ color: 0x5c4033, roughness: 0.9 }),
      pinePositions.length
    );
    const foliage = new THREE.InstancedMesh(
      coneGeo,
      new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.85 }),
      pinePositions.length
    );
    const pineSnow = new THREE.InstancedMesh(
      snowTopGeo,
      new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.85 }),
      pinePositions.length
    );

    pinePositions.forEach(([px, pz], idx) => {
      const s = 0.85 + ((idx * 37) % 100) / 280;
      _dummy.position.set(px, 0.7 * s, pz);
      _dummy.rotation.set(0, idx * 0.7, 0);
      _dummy.scale.setScalar(s);
      _dummy.updateMatrix();
      trunks.setMatrixAt(idx, _dummy.matrix);

      _dummy.position.set(px, 2.9 * s, pz);
      _dummy.updateMatrix();
      foliage.setMatrixAt(idx, _dummy.matrix);
      _colorTmp.setHex(idx % 2 === 0 ? 0x1e4d3b : 0x265d46);
      foliage.setColorAt(idx, _colorTmp);

      _dummy.position.set(px, 4.1 * s, pz);
      _dummy.updateMatrix();
      pineSnow.setMatrixAt(idx, _dummy.matrix);
    });
    trunks.instanceMatrix.needsUpdate = true;
    foliage.instanceMatrix.needsUpdate = true;
    if (foliage.instanceColor) foliage.instanceColor.needsUpdate = true;
    pineSnow.instanceMatrix.needsUpdate = true;
    trunks.computeBoundingSphere();
    foliage.computeBoundingSphere();
    pineSnow.computeBoundingSphere();
    scene.add(trunks, foliage, pineSnow);

    // Snowdrifts covering the navigable road network (InstancedMesh)
    const snowPatches: SnowPatch[] = [];
    const isOnRoad = (x: number, z: number): boolean => {
      const onNS = Math.abs(x) <= 3.6 && Math.abs(z) <= 22.5;
      const onEW = Math.abs(z) <= 3.6 && Math.abs(x) <= 22.5;
      const onOuterRing =
        (Math.abs(Math.abs(x) - 20) <= 3.0 && Math.abs(z) <= 22.5) ||
        (Math.abs(Math.abs(z) - 20) <= 3.0 && Math.abs(x) <= 22.5);
      return onNS || onEW || onOuterRing;
    };

    for (let gx = -22; gx <= 22; gx += 2.0) {
      for (let gz = -22; gz <= 22; gz += 2.0) {
        if (!isOnRoad(gx, gz)) continue;
        // Keep spawn spot clear right under the truck
        if (Math.hypot(gx, gz - 14) < 2.2) continue;
        const depth = 0.55 + ((Math.abs(gx * 7 + gz * 13) % 10) / 18);
        snowPatches.push({ x: gx, z: gz, depth, scaleY: depth, cleared: false });
      }
    }
    simRef.current.totalPatches = snowPatches.length;

    const snowPatchGeo = new THREE.BoxGeometry(1.92, 0.58, 1.92);
    const snowPatchMat = new THREE.MeshStandardMaterial({
      color: 0xf4f9ff,
      roughness: 0.72,
      metalness: 0.04,
      bumpMap: snowBumpTex,
      bumpScale: 0.05,
    });
    const snowMesh = new THREE.InstancedMesh(snowPatchGeo, snowPatchMat, snowPatches.length);
    snowMesh.receiveShadow = true;
    snowMesh.frustumCulled = false;

    const refreshAllSnowInstances = (deepMultiplier = 1) => {
      let cleared = 0;
      for (let i = 0; i < snowPatches.length; i++) {
        const p = snowPatches[i];
        p.cleared = false;
        p.scaleY = p.depth * deepMultiplier;
        _dummy.position.set(p.x, 0.03 + 0.28 * p.scaleY, p.z);
        _dummy.rotation.set(0, ((i % 4) - 1.5) * 0.04, 0);
        _dummy.scale.set(1, p.scaleY, 1);
        _dummy.updateMatrix();
        snowMesh.setMatrixAt(i, _dummy.matrix);
      }
      snowMesh.instanceMatrix.needsUpdate = true;
      simRef.current.clearedCount = cleared;
    };
    refreshAllSnowInstances(1);
    scene.add(snowMesh);

    // Zero-GC Pooled Snow Spray Particle Ring Buffer (InstancedMesh)
    const SPRAY_POOL_SIZE = 72;
    const sprayParticles: SprayParticle[] = Array.from({ length: SPRAY_POOL_SIZE }, () => ({
      active: false,
      x: 0,
      y: -10,
      z: 0,
      vx: 0,
      vy: 0,
      vz: 0,
      life: 0,
      maxLife: 0.5,
      size: 0.2,
    }));
    let sprayCursor = 0;
    const sprayMesh = new THREE.InstancedMesh(
      new THREE.DodecahedronGeometry(0.22, 0),
      new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.8 }),
      SPRAY_POOL_SIZE
    );
    sprayMesh.frustumCulled = false;
    scene.add(sprayMesh);

    const spawnSprayBurst = (px: number, pz: number, heading: number, count: number) => {
      const rightX = Math.cos(heading);
      const rightZ = -Math.sin(heading);
      for (let i = 0; i < count; i++) {
        const p = sprayParticles[sprayCursor];
        sprayCursor = (sprayCursor + 1) % SPRAY_POOL_SIZE;
        const side = i % 2 === 0 ? 1 : -0.45;
        p.active = true;
        p.x = px + (Math.random() - 0.5) * 1.4;
        p.y = 0.45;
        p.z = pz + (Math.random() - 0.5) * 1.4;
        p.vx = rightX * side * (3.5 + Math.random() * 3.5) + (Math.random() - 0.5) * 1.6;
        p.vy = 3.2 + Math.random() * 2.8;
        p.vz = rightZ * side * (3.5 + Math.random() * 3.5) + (Math.random() - 0.5) * 1.6;
        p.life = 0;
        p.maxLife = 0.35 + Math.random() * 0.25;
        p.size = 0.65 + Math.random() * 0.7;
      }
    };

    // Hero 11-Part Composite Snowplow Truck
    const truck = buildSnowplowTruck(shadowTex);
    truck.group.position.set(0, 0, 14);
    scene.add(truck.group);

    // Pre-warm shaders on GPU devices only
    if (!isSoftwareGl) {
      renderer.compile(scene, camera);
    }

    const onResize = () => {
      if (!container) return;
      const w = container.clientWidth || window.innerWidth;
      const h = Math.max(1, container.clientHeight || window.innerHeight);
      const asp = w / h;
      camera.left = (-frustumSize * asp) / 2;
      camera.right = (frustumSize * asp) / 2;
      camera.top = frustumSize / 2;
      camera.bottom = -frustumSize / 2;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };
    window.addEventListener('resize', onResize);

    // Software-WebGL-safe loop pacing
    let frameId = 0;
    let disposed = false;
    let lastNow = performance.now();
    let hudAccumulator = 0;
    let orbitAngle = 0.72;

    const afterDraw = (cb: () => void) => {
      const gl = renderer.getContext() as WebGL2RenderingContext;
      const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush();
      const poll = () => {
        if (disposed) return;
        const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
        if (state === gl.UNSIGNALED) {
          frameId = window.setTimeout(poll, 5);
        } else {
          if (sync) gl.deleteSync(sync);
          frameId = window.setTimeout(cb, 80);
        }
      };
      frameId = window.setTimeout(poll, 5);
    };

    const tick = () => {
      if (disposed) return;
      const now = performance.now();
      const rawDt = (now - lastNow) / 1000;
      lastNow = now;
      const dt = Math.min(Math.max(rawDt, 0.001), 0.05);

      const sim = simRef.current;
      const stats = computeTruckStats(upgradesRef.current);

      // Handle shift reset or next shift
      if (sim.resetRequested || sim.nextShiftRequested) {
        const isNext = sim.nextShiftRequested;
        sim.resetRequested = false;
        sim.nextShiftRequested = false;
        if (isNext) {
          sim.shift += 1;
        } else {
          sim.score = 0;
        }
        sim.physics = {
          x: 0,
          z: 14,
          heading: 0,
          speed: 0,
          lateralVel: 0,
          isDrifting: false,
          driftDuration: 0,
          comboMultiplier: 1,
          comboTimer: 0,
        };
        refreshAllSnowInstances(1 + Math.min(sim.shift - 1, 3) * 0.15);
      }

      // Scale plow blade width visually with Blade upgrade level
      truck.bladeGroup.scale.x = stats.bladeVisualScale;
      truck.beaconLight.rotation.y += dt * 7;

      const currentPhase = phaseRef.current;

      if (currentPhase === 'title') {
        // Live atmospheric isometric flyover of the snowy village
        orbitAngle += dt * 0.16;
        const r = 34;
        camera.position.set(Math.sin(orbitAngle) * r, 24, Math.cos(orbitAngle) * r + 4);
        camera.lookAt(0, 1.2, 2);
      } else if (currentPhase === 'playing') {
        if (sim.hitstop > 0) {
          sim.hitstop = Math.max(0, sim.hitstop - dt);
        } else {
          const keys = keysRef.current;
          const input: PlowInput = {
            forward: keys.has('KeyW') || keys.has('ArrowUp'),
            backward: keys.has('KeyS') || keys.has('ArrowDown'),
            left: keys.has('KeyA') || keys.has('ArrowLeft'),
            right: keys.has('KeyD') || keys.has('ArrowRight'),
            drift: keys.has('Space') || keys.has('ShiftLeft') || keys.has('ShiftRight'),
          };

          const prevX = sim.physics.x;
          const prevZ = sim.physics.z;
          const nextPhys = stepPlowPhysics(sim.physics, input, stats, dt, 26.5);

          // Resolve cabin/clocktower AABB collisions cleanly
          let blocked = false;
          for (const box of colliders) {
            if (
              nextPhys.x > box.minX &&
              nextPhys.x < box.maxX &&
              nextPhys.z > box.minZ &&
              nextPhys.z < box.maxZ
            ) {
              blocked = true;
              break;
            }
          }
          if (blocked) {
            nextPhys.x = prevX;
            nextPhys.z = prevZ;
            nextPhys.speed *= -0.3;
            sim.trauma = Math.min(1, sim.trauma + 0.35);
          }

          sim.physics = nextPhys;

          // Update truck visual transform + wheel roll + drift body roll
          truck.group.position.set(nextPhys.x, 0, nextPhys.z);
          truck.group.rotation.y = nextPhys.heading;
          truck.group.rotation.z = THREE.MathUtils.damp(
            truck.group.rotation.z,
            nextPhys.isDrifting ? -Math.sign(nextPhys.lateralVel) * 0.08 : 0,
            10,
            dt
          );
          for (const w of truck.wheels) {
            w.rotation.x -= nextPhys.speed * dt * 2.1;
          }

          // Check plow blade sweep against snow patches
          const bladeX = nextPhys.x - Math.sin(nextPhys.heading) * 2.1;
          const bladeZ = nextPhys.z - Math.cos(nextPhys.heading) * 2.1;
          const rSq = stats.plowRadius * stats.plowRadius;

          let newlyCleared = 0;
          let matrixDirty = false;
          for (let i = 0; i < snowPatches.length; i++) {
            const p = snowPatches[i];
            if (p.cleared) continue;
            const dx = p.x - bladeX;
            const dz = p.z - bladeZ;
            if (dx * dx + dz * dz <= rSq) {
              p.cleared = true;
              newlyCleared++;
              sim.clearedCount++;
              matrixDirty = true;
              _dummy.position.set(p.x, -5, p.z);
              _dummy.scale.set(0.001, 0.001, 0.001);
              _dummy.updateMatrix();
              snowMesh.setMatrixAt(i, _dummy.matrix);
            }
          }
          if (matrixDirty) {
            snowMesh.instanceMatrix.needsUpdate = true;
          }

          if (newlyCleared > 0) {
            const payout = awardSnowClear(
              sim.physics,
              newlyCleared,
              stats,
              upgradesRef.current.chains
            );
            sim.physics.comboMultiplier = payout.nextCombo;
            sim.physics.comboTimer = payout.nextComboTimer;
            sim.score += payout.scoreGain;
            sim.coins += payout.coinGain;
            if (sim.score > sim.bestScore) sim.bestScore = sim.score;

            spawnSprayBurst(bladeX, bladeZ, nextPhys.heading, Math.min(12, 3 + newlyCleared * 2));
            audio.playSnowScrape(payout.nextCombo, newlyCleared);

            if (payout.leveledUpCombo) {
              audio.playComboChime(payout.nextCombo);
              sim.trauma = Math.min(1, sim.trauma + 0.28);
              sim.hitstop = 0.032;
            }

            if (isShiftComplete(sim.clearedCount, sim.totalPatches)) {
              const bonus = 60 + sim.shift * 25;
              sim.coins += bonus;
              sim.score += bonus * 5;
              if (sim.score > sim.bestScore) sim.bestScore = sim.score;
              persistProgress(sim.coins, sim.bestScore, upgradesRef.current);
              audio.playShiftVictory();
              keysRef.current.clear();
              setPhase('victory');
            }
          }
        }

        // Exponentially damped isometric follow camera + decaying trauma shake
        sim.trauma = Math.max(0, sim.trauma - dt * 1.9);
        const shakeAmt = sim.trauma * sim.trauma * 0.45;
        const shakeX = (Math.random() - 0.5) * shakeAmt;
        const shakeY = (Math.random() - 0.5) * shakeAmt;

        _targetCamPos.set(sim.physics.x + 20 + shakeX, 23 + shakeY, sim.physics.z + 20);
        const dampAlpha = 1 - Math.exp(-5.5 * dt);
        camera.position.lerp(_targetCamPos, dampAlpha);
        _targetLook.set(sim.physics.x, 0.8, sim.physics.z);
        _currentLook.lerp(_targetLook, dampAlpha);
        camera.lookAt(_currentLook);
      }

      // Update pooled snow spray particles
      let sprayDirty = false;
      for (let i = 0; i < SPRAY_POOL_SIZE; i++) {
        const sp = sprayParticles[i];
        if (!sp.active) continue;
        sp.life += dt;
        if (sp.life >= sp.maxLife) {
          sp.active = false;
          _dummy.position.set(0, -10, 0);
          _dummy.scale.set(0.001, 0.001, 0.001);
        } else {
          sp.vy -= 11.5 * dt;
          sp.x += sp.vx * dt;
          sp.y = Math.max(0.08, sp.y + sp.vy * dt);
          sp.z += sp.vz * dt;
          const t = 1 - sp.life / sp.maxLife;
          _dummy.position.set(sp.x, sp.y, sp.z);
          _dummy.rotation.set(sp.life * 5, sp.life * 4, 0);
          _dummy.scale.setScalar(sp.size * t);
        }
        _dummy.updateMatrix();
        sprayMesh.setMatrixAt(i, _dummy.matrix);
        sprayDirty = true;
      }
      if (sprayDirty) {
        sprayMesh.instanceMatrix.needsUpdate = true;
      }

      // Throttled HUD sync (<= 10Hz) so React never reconciles at 60Hz
      hudAccumulator += dt;
      if (hudAccumulator >= 0.1) {
        hudAccumulator = 0;
        const clearedPct = Math.min(
          100,
          Math.round((sim.clearedCount / Math.max(1, sim.totalPatches)) * 100)
        );
        setHud({
          score: sim.score,
          bestScore: sim.bestScore,
          coins: sim.coins,
          clearedPct,
          combo: sim.physics.comboMultiplier,
          shift: sim.shift,
          speedKmh: Math.round(Math.abs(sim.physics.speed) * 3.6),
          isDrifting: sim.physics.isDrifting,
        });
      }

      renderer.render(scene, camera);

      if (isSoftwareGl) {
        afterDraw(tick);
      } else {
        frameId = window.requestAnimationFrame(tick);
      }
    };

    tick();

    return () => {
      disposed = true;
      window.cancelAnimationFrame(frameId);
      window.clearTimeout(frameId);
      window.removeEventListener('resize', onResize);
      audio.dispose();
      roadTex.dispose();
      snowBumpTex.dispose();
      shadowTex.dispose();
      renderer.dispose();
    };
  }, [persistProgress]);

  return (
    <div className="relative h-screen w-screen overflow-hidden bg-[#d6e6f5] select-none">
      {/* Isolated WebGL Canvas Mount */}
      <div
        ref={mountRef}
        data-testid="snowplow-canvas-mount"
        className="absolute inset-0 h-full w-full"
      />

      {/* TITLE SCREEN OVERLAY (Negative-space composition, bespoke SVG emblem, zero website chrome) */}
      {phase === 'title' && (
        <div className="pointer-events-none fixed inset-0 z-20 flex flex-col justify-between p-6 sm:p-10">
          <div className="flex items-start justify-between">
            <div className="pointer-events-auto max-w-md">
              {/* Bespoke Inline SVG Title Emblem */}
              <svg
                viewBox="0 0 460 112"
                className="w-80 sm:w-[420px] h-auto drop-shadow-[0_6px_18px_rgba(15,23,42,0.28)]"
                role="img"
                aria-label="Alpine Plow 3D"
              >
                <rect x="2" y="4" width="456" height="104" rx="16" fill="#1E293B" fillOpacity="0.92" stroke="#F59E0B" strokeWidth="3" />
                <path d="M26 78 L54 34 L76 62 L92 42 L114 78 Z" fill="#E2E8F0" />
                <path d="M44 50 L54 34 L64 47 L57 45 L51 51 Z" fill="#FFFFFF" />
                <path d="M20 82 L120 82" stroke="#F59E0B" strokeWidth="4" strokeLinecap="round" />
                <text
                  x="136"
                  y="56"
                  fill="#FFFFFF"
                  fontFamily="Fraunces, Georgia, serif"
                  fontSize="34"
                  fontWeight="700"
                  letterSpacing="1"
                >
                  ALPINE PLOW
                </text>
                <text
                  x="138"
                  y="80"
                  fill="#FDE68A"
                  fontFamily="Plus Jakarta Sans, sans-serif"
                  fontSize="12"
                  fontWeight="600"
                  letterSpacing="2.4"
                >
                  MOUNTAIN TOWN SNOW DRIFT
                </text>
              </svg>

              <div className="mt-6 flex flex-wrap items-center gap-3">
                <button
                  type="button"
                  data-start="true"
                  onClick={startPlaying}
                  className="inline-flex items-center gap-2 rounded-xl bg-[#D94826] px-7 py-3.5 text-sm font-bold text-white shadow-lg transition-transform hover:scale-[1.02] active:scale-[0.98]"
                >
                  <Play className="h-4 w-4 fill-current" aria-hidden="true" />
                  Start Shift
                </button>
                <button
                  type="button"
                  onClick={onExit}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-slate-900/85 px-4 py-3.5 text-xs font-semibold text-slate-100 hover:bg-slate-900"
                >
                  <ArrowLeft className="h-4 w-4" aria-hidden="true" />
                  Exit to MCCHSS
                </button>
              </div>
            </div>
          </div>

          {/* Single flat borderless control-hint line */}
          <p className="text-center text-xs font-semibold tracking-wide text-slate-900/90 drop-shadow-[0_1px_2px_rgba(255,255,255,0.9)]">
            WASD / Arrows Drive · Space Handbrake Drift · B Upgrade Shop · M Mute · Esc Pause
          </p>
        </div>
      )}

      {/* ACTIVE PLAYING HUD (World-matched, low-occlusion, zero backdrop-filter) */}
      {phase === 'playing' && (
        <div className="pointer-events-none fixed inset-0 z-20 flex flex-col justify-between p-4 sm:p-6">
          <div className="flex items-start justify-between gap-4">
            {/* Top-Left World-Matched Timber/Slate Cluster */}
            <div className="flex items-center gap-5 rounded-xl border-2 border-[#f59e0b]/80 bg-[#1e293b]/92 px-4 py-2.5 text-white shadow-lg">
              <div>
                <p className="text-[10px] font-semibold tracking-widest text-amber-300 uppercase">
                  SHIFT {hud.shift} CLEARED
                </p>
                <p
                  data-testid="hud-cleared"
                  className="font-mono text-2xl font-bold leading-none tabular-nums"
                >
                  {hud.clearedPct}%
                </p>
              </div>
              <div className="h-8 w-px bg-white/15" />
              <div>
                <p className="text-[10px] font-semibold tracking-widest text-sky-300 uppercase">
                  COINS
                </p>
                <p
                  data-testid="hud-coins"
                  className="font-mono text-2xl font-bold leading-none tabular-nums text-amber-300"
                >
                  {hud.coins}
                </p>
              </div>
              <div className="h-8 w-px bg-white/15" />
              <div>
                <p className="text-[10px] font-semibold tracking-widest text-slate-300 uppercase">
                  SCORE
                </p>
                <p
                  data-testid="hud-score"
                  className="font-mono text-2xl font-bold leading-none tabular-nums"
                >
                  {hud.score}
                </p>
              </div>
            </div>

            {/* Active Drift Combo Indicator */}
            {hud.combo > 1 && (
              <div className="rounded-xl border-2 border-amber-300 bg-[#d94826] px-4 py-2 text-center text-white shadow-lg">
                <p className="text-[10px] font-bold tracking-widest uppercase">
                  {hud.isDrifting ? 'DRIFT CARVE' : 'COMBO ACTIVE'}
                </p>
                <p className="font-mono text-2xl font-extrabold leading-none tabular-nums">
                  x{hud.combo}
                </p>
              </div>
            )}

            {/* Top-Right Compact Utility Controls */}
            <div className="pointer-events-auto flex items-center gap-2">
              <button
                type="button"
                tabIndex={-1}
                aria-label="Open Garage Shop (B)"
                onClick={(e) => {
                  e.currentTarget.blur();
                  keysRef.current.clear();
                  setPhase('shop');
                }}
                className="inline-flex h-10 items-center gap-1.5 rounded-lg border border-amber-400/70 bg-[#1e293b]/92 px-3 text-xs font-bold text-amber-200 hover:bg-slate-800"
              >
                <ShoppingBag className="h-4 w-4" aria-hidden="true" />
                <span>Shop [B]</span>
              </button>
              <button
                type="button"
                tabIndex={-1}
                aria-label={muted ? 'Unmute Sound (M)' : 'Mute Sound (M)'}
                onClick={(e) => {
                  e.currentTarget.blur();
                  toggleMute();
                }}
                className="flex h-10 w-10 items-center justify-center rounded-lg border border-white/20 bg-[#1e293b]/92 text-white hover:bg-slate-800"
              >
                {muted ? <VolumeX className="h-4 w-4" /> : <Volume2 className="h-4 w-4" />}
              </button>
              <button
                type="button"
                tabIndex={-1}
                aria-label="Pause Game (Esc)"
                onClick={(e) => {
                  e.currentTarget.blur();
                  keysRef.current.clear();
                  setPhase('paused');
                }}
                className="flex h-10 w-10 items-center justify-center rounded-lg border border-white/20 bg-[#1e293b]/92 text-white hover:bg-slate-800"
              >
                <Pause className="h-4 w-4" />
              </button>
            </div>
          </div>

          {/* Minimal bottom speed & touch hint */}
          <div className="flex items-end justify-between">
            <div className="rounded-lg bg-[#1e293b]/85 px-3 py-1.5 font-mono text-xs font-semibold text-slate-100 tabular-nums">
              {hud.speedKmh} KM/H · Clear 85% to complete shift
            </div>
            <span className="hidden text-xs font-semibold text-slate-900/80 sm:inline">
              WASD Drive · Space Drift · B Shop
            </span>
          </div>
        </div>
      )}

      {/* GARAGE UPGRADE SHOP MODAL */}
      {phase === 'shop' && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="shop-modal-title"
          className="fixed inset-0 z-30 flex items-center justify-center bg-slate-950/70 p-4"
        >
          <div className="w-full max-w-lg rounded-2xl border-2 border-amber-400/70 bg-[#1e293b] p-6 text-white shadow-2xl">
            <div className="flex items-center justify-between border-b border-white/15 pb-4">
              <div className="flex items-center gap-2.5">
                <Wrench className="h-5 w-5 text-amber-400" aria-hidden="true" />
                <h2 id="shop-modal-title" className="font-display text-2xl font-semibold">
                  Alpine Garage Upgrades
                </h2>
              </div>
              <div className="font-mono text-sm font-bold text-amber-300 tabular-nums">
                {hud.coins} Coins
              </div>
            </div>

            <div className="mt-5 space-y-3">
              {UPGRADE_CATALOG.map((spec) => {
                const lvl = upgrades[spec.id];
                const maxed = lvl >= spec.maxLevel;
                const cost = getUpgradeCost(spec, lvl);
                const affordable = !maxed && hud.coins >= cost;
                return (
                  <div
                    key={spec.id}
                    className="flex items-center justify-between gap-4 rounded-xl border border-white/15 bg-slate-900/80 p-3.5"
                  >
                    <div>
                      <p className="text-sm font-bold text-white">
                        {spec.name}{' '}
                        <span className="ml-1 font-mono text-xs text-amber-300">
                          Lv.{lvl}/{spec.maxLevel}
                        </span>
                      </p>
                      <p className="mt-0.5 text-xs text-slate-300">{spec.role}</p>
                    </div>
                    <button
                      type="button"
                      disabled={!affordable}
                      onClick={() => handleBuyUpgrade(spec.id)}
                      className="rounded-lg bg-amber-500 px-3.5 py-2 font-mono text-xs font-bold text-slate-950 whitespace-nowrap transition-opacity hover:opacity-90 disabled:bg-slate-700 disabled:text-slate-400"
                    >
                      {maxed ? 'MAXED' : `${cost} Coins`}
                    </button>
                  </div>
                );
              })}
            </div>

            <div className="mt-6 flex justify-end">
              <button
                type="button"
                onClick={startPlaying}
                className="rounded-lg bg-[#d94826] px-6 py-2.5 text-xs font-bold text-white hover:opacity-90"
              >
                Back to Roads
              </button>
            </div>
          </div>
        </div>
      )}

      {/* PAUSE MODAL */}
      {phase === 'paused' && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="pause-modal-title"
          className="fixed inset-0 z-30 flex items-center justify-center bg-slate-950/70 p-4"
        >
          <div className="w-full max-w-sm rounded-2xl border-2 border-amber-400/70 bg-[#1e293b] p-6 text-white shadow-2xl">
            <h2 id="pause-modal-title" className="font-display text-2xl font-semibold">
              Shift Paused
            </h2>
            <div className="mt-4 grid grid-cols-2 gap-3 rounded-xl bg-slate-900/80 p-3 text-center">
              <div>
                <p className="text-[10px] text-slate-400 uppercase">Cleared</p>
                <p className="font-mono text-xl font-bold tabular-nums">{hud.clearedPct}%</p>
              </div>
              <div>
                <p className="text-[10px] text-slate-400 uppercase">Score</p>
                <p className="font-mono text-xl font-bold tabular-nums">{hud.score}</p>
              </div>
            </div>
            <div className="mt-6 flex flex-col gap-2.5">
              <button
                type="button"
                onClick={startPlaying}
                className="w-full rounded-lg bg-[#d94826] py-2.5 text-sm font-bold text-white hover:opacity-90"
              >
                Resume Shift
              </button>
              <button
                type="button"
                onClick={() => setPhase('shop')}
                className="w-full rounded-lg border border-amber-400/60 bg-slate-900 py-2.5 text-xs font-bold text-amber-200 hover:bg-slate-800"
              >
                Open Garage Shop
              </button>
              <button
                type="button"
                onClick={handleRestartShift}
                className="inline-flex w-full items-center justify-center gap-1.5 rounded-lg border border-white/20 py-2.5 text-xs font-semibold text-slate-200 hover:bg-slate-800"
              >
                <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                Restart Shift
              </button>
              <button
                type="button"
                onClick={onExit}
                className="w-full py-2 text-xs font-medium text-slate-400 hover:text-white"
              >
                Return to MCCHSS Portal
              </button>
            </div>
          </div>
        </div>
      )}

      {/* VICTORY / SHIFT COMPLETE MODAL */}
      {phase === 'victory' && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="victory-modal-title"
          className="fixed inset-0 z-30 flex items-center justify-center bg-slate-950/75 p-4"
        >
          <div className="w-full max-w-md rounded-2xl border-2 border-amber-400 bg-[#1e293b] p-7 text-white shadow-2xl">
            <p className="text-xs font-bold tracking-widest text-amber-300 uppercase">
              Town Roads Open!
            </p>
            <h2 id="victory-modal-title" className="mt-1 font-display text-3xl font-semibold">
              Shift {hud.shift} Complete
            </h2>
            <div className="mt-5 grid grid-cols-3 gap-3 rounded-xl bg-slate-900/80 p-4 text-center">
              <div>
                <p className="text-[10px] text-slate-400 uppercase">Score</p>
                <p className="font-mono text-xl font-bold tabular-nums">{hud.score}</p>
              </div>
              <div>
                <p className="text-[10px] text-slate-400 uppercase">Best</p>
                <p className="font-mono text-xl font-bold tabular-nums text-sky-300">
                  {hud.bestScore}
                </p>
              </div>
              <div>
                <p className="text-[10px] text-slate-400 uppercase">Coins</p>
                <p className="font-mono text-xl font-bold tabular-nums text-amber-300">
                  {hud.coins}
                </p>
              </div>
            </div>
            <div className="mt-6 flex flex-col gap-2.5">
              <button
                type="button"
                data-start="true"
                onClick={handleNextShift}
                className="w-full rounded-lg bg-[#d94826] py-3 text-sm font-bold text-white hover:opacity-90"
              >
                Start Next Snowstorm Shift
              </button>
              <button
                type="button"
                onClick={() => setPhase('shop')}
                className="w-full rounded-lg border border-amber-400/70 bg-slate-900 py-2.5 text-xs font-bold text-amber-200 hover:bg-slate-800"
              >
                Spend Coins in Garage Shop
              </button>
              <button
                type="button"
                onClick={onExit}
                className="w-full py-2 text-xs font-medium text-slate-400 hover:text-white"
              >
                Return to MCCHSS Portal
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
