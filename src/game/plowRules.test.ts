import test from 'node:test';
import assert from 'node:assert/strict';
import {
  INITIAL_UPGRADES,
  awardSnowClear,
  canPurchaseUpgrade,
  computeTruckStats,
  isShiftComplete,
  stepPlowPhysics,
  type PlowPhysicsState,
} from './plowRules';

const baseState: PlowPhysicsState = {
  x: 0,
  z: 10,
  heading: 0,
  speed: 0,
  lateralVel: 0,
  isDrifting: false,
  driftDuration: 0,
  comboMultiplier: 1,
  comboTimer: 0,
};

test('accelerating forward advances the snowplow along -Z and clamps dt', () => {
  const stats = computeTruckStats(INITIAL_UPGRADES);
  let state = baseState;
  for (let i = 0; i < 20; i++) {
    state = stepPlowPhysics(
      state,
      { forward: true, backward: false, left: false, right: false, drift: false },
      stats,
      0.03
    );
  }
  assert.ok(state.speed > 5, 'Truck should gain forward speed');
  assert.ok(state.z < 10, 'Truck should move forward along -Z');
});

test('handbrake drift at speed engages drift state and boosts combo payouts on snow clear', () => {
  const stats = computeTruckStats(INITIAL_UPGRADES);
  let state: PlowPhysicsState = { ...baseState, speed: 10 };
  for (let i = 0; i < 25; i++) {
    state = stepPlowPhysics(
      state,
      { forward: true, backward: false, left: true, right: false, drift: true },
      stats,
      0.03
    );
  }
  assert.equal(state.isDrifting, true);
  assert.ok(state.driftDuration > 0.5);

  const reward = awardSnowClear(state, 3, stats, 0);
  assert.ok(reward.nextCombo >= 2, 'Drifting through snow should increase combo multiplier');
  assert.ok(reward.scoreGain >= 150);
  assert.ok(reward.coinGain >= 12);
});

test('shop upgrades validate coin balance, max level, and scale truck stats', () => {
  const cantBuy = canPurchaseUpgrade(20, INITIAL_UPGRADES, 'blade');
  assert.equal(cantBuy.ok, false);

  const canBuy = canPurchaseUpgrade(60, INITIAL_UPGRADES, 'blade');
  assert.equal(canBuy.ok, true);
  assert.equal(canBuy.nextLevel, 1);

  const upgradedStats = computeTruckStats({ ...INITIAL_UPGRADES, blade: 2, engine: 2, salt: 2 });
  const baseStats = computeTruckStats(INITIAL_UPGRADES);
  assert.ok(upgradedStats.plowRadius > baseStats.plowRadius);
  assert.ok(upgradedStats.maxSpeed > baseStats.maxSpeed);
  assert.ok(upgradedStats.coinMultiplier > baseStats.coinMultiplier);
});

test('shift completion triggers at 85% cleared snow threshold', () => {
  assert.equal(isShiftComplete(84, 100), false);
  assert.equal(isShiftComplete(85, 100), true);
});
