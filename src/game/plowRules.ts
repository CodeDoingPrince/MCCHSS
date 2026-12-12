export type UpgradeId = 'blade' | 'engine' | 'chains' | 'salt';

export interface UpgradeSpec {
  id: UpgradeId;
  name: string;
  role: string;
  maxLevel: number;
  baseCost: number;
  costStep: number;
}

export interface UpgradeLevels {
  blade: number;
  engine: number;
  chains: number;
  salt: number;
}

export interface TruckStats {
  maxSpeed: number;
  accel: number;
  turnRate: number;
  plowRadius: number;
  bladeVisualScale: number;
  driftGrip: number;
  coinMultiplier: number;
}

export interface PlowPhysicsState {
  x: number;
  z: number;
  heading: number; // radians, 0 = -Z forward
  speed: number;
  lateralVel: number;
  isDrifting: boolean;
  driftDuration: number;
  comboMultiplier: number;
  comboTimer: number;
}

export interface PlowInput {
  forward: boolean;
  backward: boolean;
  left: boolean;
  right: boolean;
  drift: boolean;
}

export const UPGRADE_CATALOG: UpgradeSpec[] = [
  {
    id: 'blade',
    name: 'Wide Steel Blade',
    role: 'Carves wider swaths through deep drifts',
    maxLevel: 4,
    baseCost: 45,
    costStep: 55,
  },
  {
    id: 'engine',
    name: 'Alpine Turbo Engine',
    role: 'Higher top speed and uphill punch',
    maxLevel: 4,
    baseCost: 50,
    costStep: 60,
  },
  {
    id: 'chains',
    name: 'Drift Tire Chains',
    role: 'Sharper slides and faster combo build',
    maxLevel: 4,
    baseCost: 40,
    costStep: 50,
  },
  {
    id: 'salt',
    name: 'Heated Salt Spreader',
    role: 'Earns bonus coins per cleared snow tile',
    maxLevel: 4,
    baseCost: 60,
    costStep: 70,
  },
];

export const INITIAL_UPGRADES: UpgradeLevels = {
  blade: 0,
  engine: 0,
  chains: 0,
  salt: 0,
};

export function getUpgradeCost(spec: UpgradeSpec, currentLevel: number): number {
  return spec.baseCost + currentLevel * spec.costStep;
}

export function canPurchaseUpgrade(
  coins: number,
  levels: UpgradeLevels,
  id: UpgradeId
): { ok: boolean; cost: number; nextLevel: number } {
  const spec = UPGRADE_CATALOG.find((u) => u.id === id);
  if (!spec) return { ok: false, cost: 0, nextLevel: 0 };
  const current = levels[id];
  if (current >= spec.maxLevel) return { ok: false, cost: 0, nextLevel: current };
  const cost = getUpgradeCost(spec, current);
  return { ok: coins >= cost, cost, nextLevel: current + 1 };
}

export function computeTruckStats(levels: UpgradeLevels): TruckStats {
  return {
    maxSpeed: 12.5 + levels.engine * 2.1,
    accel: 19 + levels.engine * 3.8,
    turnRate: 2.35 + levels.chains * 0.25,
    plowRadius: 2.1 + levels.blade * 0.48,
    bladeVisualScale: 1 + levels.blade * 0.16,
    driftGrip: 3.1 - levels.chains * 0.22,
    coinMultiplier: 1 + levels.salt * 0.35,
  };
}

/**
 * Pure arcade snowplow driving & handbrake drift physics step.
 */
export function stepPlowPhysics(
  state: PlowPhysicsState,
  input: PlowInput,
  stats: TruckStats,
  dt: number,
  worldHalfBound = 29
): PlowPhysicsState {
  const clampedDt = Math.min(Math.max(dt, 0), 0.05);
  let { x, z, heading, speed, lateralVel, isDrifting, driftDuration, comboMultiplier, comboTimer } =
    state;

  const throttle = (input.forward ? 1 : 0) - (input.backward ? 1 : 0);
  const steer = (input.left ? 1 : 0) - (input.right ? 1 : 0);

  if (throttle > 0) {
    speed += stats.accel * clampedDt;
  } else if (throttle < 0) {
    speed -= stats.accel * 0.85 * clampedDt;
  } else {
    const drag = Math.exp(-3.4 * clampedDt);
    speed *= drag;
    if (Math.abs(speed) < 0.08) speed = 0;
  }

  const reverseMax = -stats.maxSpeed * 0.48;
  speed = Math.max(reverseMax, Math.min(stats.maxSpeed, speed));

  const movingEnoughToDrift = Math.abs(speed) > 4.2 && steer !== 0;
  isDrifting = Boolean(input.drift && movingEnoughToDrift);

  const speedTurnFactor = Math.min(Math.abs(speed) / 4.5, 1) * (speed >= 0 ? 1 : -1);
  const effectiveTurn = stats.turnRate * (isDrifting ? 1.48 : 1.0);
  heading += steer * effectiveTurn * speedTurnFactor * clampedDt;

  if (isDrifting) {
    lateralVel += steer * Math.abs(speed) * 1.45 * clampedDt;
    lateralVel = Math.max(-7.5, Math.min(7.5, lateralVel));
    driftDuration += clampedDt;
    // Slight drift speed bleed for authentic corner feel
    speed *= Math.exp(-0.45 * clampedDt);
  } else {
    lateralVel *= Math.exp(-stats.driftGrip * 2.1 * clampedDt);
    driftDuration = Math.max(0, driftDuration - clampedDt * 2.5);
  }

  // Forward direction is (-sin(heading), -cos(heading))
  const fwdX = -Math.sin(heading);
  const fwdZ = -Math.cos(heading);
  const rightX = Math.cos(heading);
  const rightZ = -Math.sin(heading);

  x += (fwdX * speed + rightX * lateralVel) * clampedDt;
  z += (fwdZ * speed + rightZ * lateralVel) * clampedDt;

  // Soft clamp to alpine town perimeter
  if (x < -worldHalfBound) {
    x = -worldHalfBound;
    speed *= 0.4;
  } else if (x > worldHalfBound) {
    x = worldHalfBound;
    speed *= 0.4;
  }
  if (z < -worldHalfBound) {
    z = -worldHalfBound;
    speed *= 0.4;
  } else if (z > worldHalfBound) {
    z = worldHalfBound;
    speed *= 0.4;
  }

  if (comboTimer > 0) {
    comboTimer = Math.max(0, comboTimer - clampedDt);
    if (comboTimer === 0) {
      comboMultiplier = 1;
    }
  }

  return {
    x,
    z,
    heading,
    speed,
    lateralVel,
    isDrifting,
    driftDuration,
    comboMultiplier,
    comboTimer,
  };
}

/**
 * Calculates coin & score reward when clearing `clearedCount` snow patches in one frame.
 */
export function awardSnowClear(
  state: PlowPhysicsState,
  clearedCount: number,
  stats: TruckStats,
  chainsLevel: number
): {
  nextCombo: number;
  nextComboTimer: number;
  scoreGain: number;
  coinGain: number;
  leveledUpCombo: boolean;
} {
  if (clearedCount <= 0) {
    return {
      nextCombo: state.comboMultiplier,
      nextComboTimer: state.comboTimer,
      scoreGain: 0,
      coinGain: 0,
      leveledUpCombo: false,
    };
  }

  let nextCombo = state.comboMultiplier;
  let leveledUpCombo = false;

  if (state.isDrifting) {
    const threshold = Math.max(0.22, 0.55 - chainsLevel * 0.08);
    const targetCombo = Math.min(5, 1 + Math.floor(state.driftDuration / threshold) + 1);
    if (targetCombo > nextCombo) {
      nextCombo = targetCombo;
      leveledUpCombo = true;
    }
  }

  const nextComboTimer = state.isDrifting ? 3.2 : Math.max(state.comboTimer, 1.8);
  const scoreGain = Math.round(clearedCount * 25 * nextCombo);
  const coinGain = Math.max(1, Math.round(clearedCount * 2 * nextCombo * stats.coinMultiplier));

  return {
    nextCombo,
    nextComboTimer,
    scoreGain,
    coinGain,
    leveledUpCombo,
  };
}

export function isShiftComplete(clearedTiles: number, totalTiles: number): boolean {
  if (totalTiles <= 0) return false;
  return clearedTiles / totalTiles >= 0.85;
}
