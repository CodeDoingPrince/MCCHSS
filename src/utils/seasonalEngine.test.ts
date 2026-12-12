import test from 'node:test';
import assert from 'node:assert/strict';
import {
  DEFAULT_SEASONAL_CONFIG,
  getCountdownToIso,
  getIstDateParts,
  resolveSeasonalState,
  type SeasonalEngineConfig,
} from './seasonalEngine';

test('IST date conversion accurately resolves Asia/Kolkata midnight boundary', () => {
  // Dec 13 18:30 UTC is Dec 14 00:00 IST (exact Christmas activation moment!)
  const dec14IstMidnight = new Date('2026-12-13T18:30:00Z');
  const parts = getIstDateParts(dec14IstMidnight);
  assert.equal(parts.year, 2026);
  assert.equal(parts.month, 12);
  assert.equal(parts.day, 14);
  assert.equal(parts.hour, 0);
  assert.equal(parts.minute, 0);
});

test('Christmas theme stays inactive on Dec 13 IST and activates exactly at Dec 14 00:00 IST (11 days prior)', () => {
  const dec13LateIst = new Date('2026-12-13T18:29:59Z'); // 23:59:59 IST Dec 13
  const stateBefore = resolveSeasonalState(DEFAULT_SEASONAL_CONFIG, dec13LateIst);
  assert.equal(stateBefore.activeThemeId, 'default');

  const dec14MidnightIst = new Date('2026-12-13T18:30:00Z'); // 00:00:00 IST Dec 14
  const stateOnDec14 = resolveSeasonalState(DEFAULT_SEASONAL_CONFIG, dec14MidnightIst);
  assert.equal(stateOnDec14.activeThemeId, 'christmas');
  assert.equal(stateOnDec14.daysUntilEvent, 11);
});

test('Christmas/New Year overlap on Dec 21–25 transitions smoothly, and New Year takes over on Dec 26 through Jan 1', () => {
  // Dec 21 IST: both Christmas (daysUntil=4, priority 95) and New Year (daysUntil=11, priority 90) are active
  const dec21Ist = new Date('2026-12-21T06:00:00+05:30');
  const overlapState = resolveSeasonalState(DEFAULT_SEASONAL_CONFIG, dec21Ist);
  assert.equal(overlapState.activeThemeId, 'christmas');
  assert.equal(overlapState.isTransitionBlend, true);
  assert.equal(overlapState.secondaryEvent?.id, 'newyear');

  // Dec 26 IST: Christmas ended on Dec 25, New Year becomes primary (6 days until Jan 1, 2027)
  const dec26Ist = new Date('2026-12-26T00:05:00+05:30');
  const nyState = resolveSeasonalState(DEFAULT_SEASONAL_CONFIG, dec26Ist);
  assert.equal(nyState.activeThemeId, 'newyear');
  assert.equal(nyState.daysUntilEvent, 6);
  assert.equal(nyState.targetEventDateIso, '2027-01-01T00:00:00+05:30');

  // Jan 1 IST: New Year remains active through event date
  const jan1Ist = new Date('2027-01-01T14:00:00+05:30');
  const jan1State = resolveSeasonalState(DEFAULT_SEASONAL_CONFIG, jan1Ist);
  assert.equal(jan1State.activeThemeId, 'newyear');
  assert.equal(jan1State.daysUntilEvent, 0);

  // Jan 2 IST: Returns cleanly to default school theme
  const jan2Ist = new Date('2027-01-02T00:01:00+05:30');
  const jan2State = resolveSeasonalState(DEFAULT_SEASONAL_CONFIG, jan2Ist);
  assert.equal(jan2State.activeThemeId, 'default');
});

test('handles leap year calendar boundaries and manual admin overrides cleanly', () => {
  const leapConfig: SeasonalEngineConfig = {
    manualOverrideId: null,
    events: [
      {
        ...DEFAULT_SEASONAL_CONFIG.events[0],
        id: 'annual_day',
        name: 'Leap Day Celebration',
        month: 2,
        day: 29,
        daysBefore: 11,
        priority: 99,
        enabled: true,
      },
    ],
  };

  // In leap year 2028, Feb 18 is 11 days before Feb 29
  const feb18Leap = new Date('2028-02-18T10:00:00+05:30');
  const leapState = resolveSeasonalState(leapConfig, feb18Leap);
  assert.equal(leapState.activeThemeId, 'annual_day');
  assert.equal(leapState.daysUntilEvent, 11);

  // Manual override takes precedence immediately
  const overrideConfig: SeasonalEngineConfig = {
    ...DEFAULT_SEASONAL_CONFIG,
    manualOverrideId: 'onam',
  };
  const overrideState = resolveSeasonalState(overrideConfig, new Date('2026-12-12T10:00:00+05:30'));
  assert.equal(overrideState.activeThemeId, 'onam');
  assert.equal(overrideState.isManualOverride, true);
});

test('countdown computes exact days, hours, minutes, seconds in IST', () => {
  const now = new Date('2026-12-30T12:30:15+05:30');
  const countdown = getCountdownToIso('2027-01-01T00:00:00+05:30', now);
  assert.equal(countdown.days, 1);
  assert.equal(countdown.hours, 11);
  assert.equal(countdown.minutes, 29);
  assert.equal(countdown.seconds, 45);
  assert.equal(countdown.isEventDay, false);
});
