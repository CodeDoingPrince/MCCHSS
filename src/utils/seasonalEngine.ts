export type SeasonalThemeId =
  | 'default'
  | 'christmas'
  | 'newyear'
  | 'republic_day'
  | 'annual_day'
  | 'admission_season'
  | 'reopening'
  | 'environment_day'
  | 'independence_day'
  | 'onam'
  | 'teachers_day'
  | 'childrens_day';

export interface SeasonalEventRule {
  id: Exclude<SeasonalThemeId, 'default'>;
  name: string;
  month: number; // 1-12
  day: number; // 1-31
  daysBefore: number; // Default 11 calendar days prior
  priority: number; // Higher wins on overlap
  enabled: boolean;
  variableDate?: boolean; // Festivals whose dates change annually (e.g., Onam)
  bannerTitle: string;
  bannerSubtitle: string;
  admissionCallout: string;
  showCountdown: boolean;
  particleType: 'none' | 'snow' | 'confetti' | 'petals' | 'leaves' | 'tricolor';
  palette: {
    primary: string;
    primaryDark: string;
    accent: string;
    surfaceTint: string;
    bannerBg: string;
    bannerText: string;
  };
}

export interface SeasonalEngineConfig {
  manualOverrideId: SeasonalThemeId | null;
  events: SeasonalEventRule[];
}

export interface IstDateParts {
  year: number;
  month: number; // 1-12
  day: number; // 1-31
  hour: number;
  minute: number;
  second: number;
}

export interface ActiveSeasonalState {
  activeThemeId: SeasonalThemeId;
  activeEvent: SeasonalEventRule | null;
  isManualOverride: boolean;
  isTransitionBlend: boolean;
  secondaryEvent: SeasonalEventRule | null;
  daysUntilEvent: number | null;
  targetEventDateIso: string | null;
  istDate: IstDateParts;
  allActiveEvents: { event: SeasonalEventRule; daysUntil: number; targetYear: number }[];
}

export interface CountdownParts {
  days: number;
  hours: number;
  minutes: number;
  seconds: number;
  isEventDay: boolean;
  targetLabel: string;
}

export const DEFAULT_THEME_PALETTE = {
  primary: '#1B365D',
  primaryDark: '#102340',
  accent: '#C59B27',
  surfaceTint: '#F8FAFC',
  bannerBg: '#1B365D',
  bannerText: '#FFFFFF',
};

export const DEFAULT_SEASONAL_EVENTS: SeasonalEventRule[] = [
  {
    id: 'christmas',
    name: 'Christmas Season',
    month: 12,
    day: 25,
    daysBefore: 11,
    priority: 95,
    enabled: true,
    bannerTitle: 'Season’s Greetings from MCCHSS Calicut',
    bannerSubtitle: 'Wishing our students, families, and faculty a joyful and peaceful Christmas season.',
    admissionCallout: 'Festive Admissions Inquiry Desk Open for Classes 5 to 10',
    showCountdown: true,
    particleType: 'snow',
    palette: {
      primary: '#1B4332',
      primaryDark: '#102A20',
      accent: '#B91C1C',
      surfaceTint: '#FBFDFB',
      bannerBg: '#143628',
      bannerText: '#FEF9EE',
    },
  },
  {
    id: 'newyear',
    name: 'New Year Celebration',
    month: 1,
    day: 1,
    daysBefore: 11,
    priority: 90,
    enabled: true,
    bannerTitle: 'Welcoming a Bright New Academic Year',
    bannerSubtitle: 'Stepping forward with curiosity, discipline, and purpose at MCCHSS.',
    admissionCallout: 'Begin Your Next Chapter — Online Admissions Open for Classes 5 to 10',
    showCountdown: true,
    particleType: 'confetti',
    palette: {
      primary: '#0F1E3D',
      primaryDark: '#091226',
      accent: '#D4AF37',
      surfaceTint: '#F7F9FD',
      bannerBg: '#0D1B38',
      bannerText: '#F8FAFC',
    },
  },
  {
    id: 'republic_day',
    name: 'Republic Day',
    month: 1,
    day: 26,
    daysBefore: 11,
    priority: 82,
    enabled: true,
    bannerTitle: 'Honoring Republic Day — January 26',
    bannerSubtitle: 'Celebrating constitutional values, unity, and civic responsibility at MCCHSS.',
    admissionCallout: 'Admissions Inquiries Open for Classes 5 to 10',
    showCountdown: true,
    particleType: 'tricolor',
    palette: {
      primary: '#1B365D',
      primaryDark: '#102340',
      accent: '#D97706',
      surfaceTint: '#FBFBF9',
      bannerBg: '#1B365D',
      bannerText: '#FFFFFF',
    },
  },
  {
    id: 'annual_day',
    name: 'Annual Day',
    month: 2,
    day: 15,
    daysBefore: 11,
    priority: 74,
    enabled: true,
    variableDate: true,
    bannerTitle: 'MCCHSS Annual Day Celebrations',
    bannerSubtitle: 'Recognizing student achievement, arts, and community spirit.',
    admissionCallout: 'Explore Classes 5 to 10 Admissions',
    showCountdown: true,
    particleType: 'confetti',
    palette: {
      primary: '#1E3A5F',
      primaryDark: '#12253E',
      accent: '#C59B27',
      surfaceTint: '#FCFBF7',
      bannerBg: '#1E3A5F',
      bannerText: '#FFFFFF',
    },
  },
  {
    id: 'admission_season',
    name: 'School Admission Season',
    month: 4,
    day: 1,
    daysBefore: 11,
    priority: 60,
    enabled: true,
    variableDate: true,
    bannerTitle: 'Admissions Season — Classes 5 to 10',
    bannerSubtitle: 'Submit your online admission inquiry for the upcoming academic year.',
    admissionCallout: 'Priority Online Inquiry Desk Open for Classes 5 to 10',
    showCountdown: false,
    particleType: 'none',
    palette: {
      primary: '#1B365D',
      primaryDark: '#102340',
      accent: '#C59B27',
      surfaceTint: '#F8FAFC',
      bannerBg: '#1B365D',
      bannerText: '#FFFFFF',
    },
  },
  {
    id: 'reopening',
    name: 'School Reopening',
    month: 6,
    day: 1,
    daysBefore: 11,
    priority: 76,
    enabled: true,
    variableDate: true,
    bannerTitle: 'Welcome Back — School Reopening',
    bannerSubtitle: 'Preparing classrooms and welcoming students for a fresh academic term.',
    admissionCallout: 'Admission Inquiries & Status Tracking Available Online',
    showCountdown: true,
    particleType: 'leaves',
    palette: {
      primary: '#1B365D',
      primaryDark: '#102340',
      accent: '#2E6F40',
      surfaceTint: '#F7FAF8',
      bannerBg: '#1B365D',
      bannerText: '#FFFFFF',
    },
  },
  {
    id: 'environment_day',
    name: 'World Environment Day',
    month: 6,
    day: 5,
    daysBefore: 11,
    priority: 70,
    enabled: true,
    bannerTitle: 'World Environment Day — June 5',
    bannerSubtitle: 'Encouraging campus stewardship and care for nature.',
    admissionCallout: 'Discover Green Campus Learning for Classes 5 to 10',
    showCountdown: false,
    particleType: 'leaves',
    palette: {
      primary: '#1E4D3B',
      primaryDark: '#123125',
      accent: '#65A30D',
      surfaceTint: '#F7FBF8',
      bannerBg: '#1E4D3B',
      bannerText: '#FFFFFF',
    },
  },
  {
    id: 'independence_day',
    name: 'Independence Day',
    month: 8,
    day: 15,
    daysBefore: 11,
    priority: 84,
    enabled: true,
    bannerTitle: 'Independence Day — August 15',
    bannerSubtitle: 'Celebrating India’s freedom and youth leadership at MCCHSS Calicut.',
    admissionCallout: 'Admissions Inquiries Open for Classes 5 to 10',
    showCountdown: true,
    particleType: 'tricolor',
    palette: {
      primary: '#1B365D',
      primaryDark: '#102340',
      accent: '#EA580C',
      surfaceTint: '#FAFAF8',
      bannerBg: '#1B365D',
      bannerText: '#FFFFFF',
    },
  },
  {
    id: 'onam',
    name: 'Onam Festival',
    month: 8,
    day: 26,
    daysBefore: 11,
    priority: 92,
    enabled: true,
    variableDate: true,
    bannerTitle: 'Happy Onam from MCCHSS Calicut',
    bannerSubtitle: 'Celebrating Kerala’s harvest festival of harmony, culture, and togetherness.',
    admissionCallout: 'Festive Greetings — Admissions Open for Classes 5 to 10',
    showCountdown: true,
    particleType: 'petals',
    palette: {
      primary: '#1E3A5F',
      primaryDark: '#132640',
      accent: '#D97706',
      surfaceTint: '#FFFDF7',
      bannerBg: '#2C3E2D',
      bannerText: '#FEF9EE',
    },
  },
  {
    id: 'teachers_day',
    name: 'Teachers’ Day',
    month: 9,
    day: 5,
    daysBefore: 11,
    priority: 78,
    enabled: true,
    bannerTitle: 'Honoring Our Mentors — Teachers’ Day',
    bannerSubtitle: 'Thanking the dedicated educators who guide MCCHSS students each day.',
    admissionCallout: 'Meet Our Academic Journey — Classes 5 to 10',
    showCountdown: false,
    particleType: 'none',
    palette: {
      primary: '#1B365D',
      primaryDark: '#102340',
      accent: '#B45309',
      surfaceTint: '#FCFBF8',
      bannerBg: '#1B365D',
      bannerText: '#FFFFFF',
    },
  },
  {
    id: 'childrens_day',
    name: 'Children’s Day',
    month: 11,
    day: 14,
    daysBefore: 11,
    priority: 78,
    enabled: true,
    bannerTitle: 'Celebrating Curiosity — Children’s Day',
    bannerSubtitle: 'Empowering young minds to learn, question, and create.',
    admissionCallout: 'Explore Student Life & Admissions for Classes 5 to 10',
    showCountdown: false,
    particleType: 'confetti',
    palette: {
      primary: '#1D4ED8',
      primaryDark: '#1E3A8A',
      accent: '#EAB308',
      surfaceTint: '#F8FAFF',
      bannerBg: '#1E3A8A',
      bannerText: '#FFFFFF',
    },
  },
];

export const DEFAULT_SEASONAL_CONFIG: SeasonalEngineConfig = {
  manualOverrideId: null,
  events: DEFAULT_SEASONAL_EVENTS,
};

/**
 * Extracts calendar date and wall-clock time strictly in Asia/Kolkata (IST, UTC+05:30).
 */
export function getIstDateParts(date: Date = new Date()): IstDateParts {
  const formatter = new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Asia/Kolkata',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hourCycle: 'h23',
  });
  const parts = formatter.formatToParts(date);
  const pick = (type: string) => Number(parts.find((p) => p.type === type)?.value ?? 0);
  return {
    year: pick('year'),
    month: pick('month'),
    day: pick('day'),
    hour: pick('hour'),
    minute: pick('minute'),
    second: pick('second'),
  };
}

/**
 * Computes exact whole calendar-day serial number (UTC epoch days) to handle leap years
 * and year boundaries without DST or local-timezone drift.
 */
export function toCalendarDaySerial(year: number, month: number, day: number): number {
  return Math.floor(Date.UTC(year, month - 1, day) / 86_400_000);
}

/**
 * Clamps a month/day safely (e.g., Feb 29 in non-leap year clamps to Feb 28).
 */
export function clampCalendarDay(year: number, month: number, day: number): number {
  const lastDay = new Date(Date.UTC(year, month, 0)).getUTCDate();
  return Math.min(Math.max(1, day), lastDay);
}

/**
 * Evaluates how many calendar days until the next (or today's) occurrence of month/day
 * relative to the given IST calendar date, checking current year and next year so
 * cross-year windows (like Dec 21..31 -> Jan 1 next year) work seamlessly.
 */
export function daysUntilOccurrence(
  today: Pick<IstDateParts, 'year' | 'month' | 'day'>,
  eventMonth: number,
  eventDay: number
): { daysUntil: number; targetYear: number } {
  const todaySerial = toCalendarDaySerial(today.year, today.month, today.day);

  const thisYearDay = clampCalendarDay(today.year, eventMonth, eventDay);
  const thisYearSerial = toCalendarDaySerial(today.year, eventMonth, thisYearDay);
  const diffThisYear = thisYearSerial - todaySerial;

  if (diffThisYear >= 0) {
    return { daysUntil: diffThisYear, targetYear: today.year };
  }

  const nextYear = today.year + 1;
  const nextYearDay = clampCalendarDay(nextYear, eventMonth, eventDay);
  const nextYearSerial = toCalendarDaySerial(nextYear, eventMonth, nextYearDay);
  return { daysUntil: nextYearSerial - todaySerial, targetYear: nextYear };
}

/**
 * Formats an IST midnight ISO string (`YYYY-MM-DDT00:00:00+05:30`) for countdowns.
 */
export function formatIstMidnightIso(year: number, month: number, day: number): string {
  const m = String(month).padStart(2, '0');
  const d = String(clampCalendarDay(year, month, day)).padStart(2, '0');
  return `${year}-${m}-${d}T00:00:00+05:30`;
}

/**
 * Evaluates the active seasonal theme at `now` in Asia/Kolkata.
 * - Activates automatically at midnight IST `daysBefore` (default 11) calendar days before the occasion.
 * - Remains active through the occasion date (`0 <= daysUntil <= daysBefore`).
 * - Resolves overlapping events by priority (and handles the Dec 21-25 Christmas -> New Year transition smoothly).
 */
export function resolveSeasonalState(
  config: SeasonalEngineConfig = DEFAULT_SEASONAL_CONFIG,
  now: Date = new Date()
): ActiveSeasonalState {
  const istDate = getIstDateParts(now);

  if (config.manualOverrideId && config.manualOverrideId !== 'default') {
    const chosen = config.events.find((e) => e.id === config.manualOverrideId) ?? null;
    if (chosen) {
      const { daysUntil, targetYear } = daysUntilOccurrence(istDate, chosen.month, chosen.day);
      return {
        activeThemeId: chosen.id,
        activeEvent: chosen,
        isManualOverride: true,
        isTransitionBlend: false,
        secondaryEvent: null,
        daysUntilEvent: daysUntil,
        targetEventDateIso: formatIstMidnightIso(targetYear, chosen.month, chosen.day),
        istDate,
        allActiveEvents: [{ event: chosen, daysUntil, targetYear }],
      };
    }
  }

  if (config.manualOverrideId === 'default') {
    return {
      activeThemeId: 'default',
      activeEvent: null,
      isManualOverride: true,
      isTransitionBlend: false,
      secondaryEvent: null,
      daysUntilEvent: null,
      targetEventDateIso: null,
      istDate,
      allActiveEvents: [],
    };
  }

  const activeMatches: { event: SeasonalEventRule; daysUntil: number; targetYear: number }[] = [];

  for (const event of config.events) {
    if (!event.enabled) continue;
    const { daysUntil, targetYear } = daysUntilOccurrence(istDate, event.month, event.day);
    if (daysUntil >= 0 && daysUntil <= event.daysBefore) {
      activeMatches.push({ event, daysUntil, targetYear });
    }
  }

  if (activeMatches.length === 0) {
    return {
      activeThemeId: 'default',
      activeEvent: null,
      isManualOverride: false,
      isTransitionBlend: false,
      secondaryEvent: null,
      daysUntilEvent: null,
      targetEventDateIso: null,
      istDate,
      allActiveEvents: [],
    };
  }

  // Sort by highest priority first; on tie, closer event wins
  activeMatches.sort((a, b) => {
    if (b.event.priority !== a.event.priority) {
      return b.event.priority - a.event.priority;
    }
    return a.daysUntil - b.daysUntil;
  });

  const primary = activeMatches[0];
  const secondary = activeMatches.length > 1 ? activeMatches[1] : null;
  const isTransitionBlend = Boolean(
    secondary &&
      ((primary.event.id === 'christmas' && secondary.event.id === 'newyear') ||
        (primary.event.id === 'newyear' && secondary.event.id === 'christmas'))
  );

  return {
    activeThemeId: primary.event.id,
    activeEvent: primary.event,
    isManualOverride: false,
    isTransitionBlend,
    secondaryEvent: secondary ? secondary.event : null,
    daysUntilEvent: primary.daysUntil,
    targetEventDateIso: formatIstMidnightIso(
      primary.targetYear,
      primary.event.month,
      primary.event.day
    ),
    istDate,
    allActiveEvents: activeMatches,
  };
}

/**
 * Calculates live countdown parts to a target IST midnight timestamp.
 */
export function getCountdownToIso(targetIso: string, now: Date = new Date()): CountdownParts {
  const targetMs = Date.parse(targetIso);
  const diffMs = targetMs - now.getTime();
  const targetDate = new Date(targetMs);
  const label = new Intl.DateTimeFormat('en-IN', {
    timeZone: 'Asia/Kolkata',
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  }).format(targetDate);

  if (diffMs <= 0) {
    return {
      days: 0,
      hours: 0,
      minutes: 0,
      seconds: 0,
      isEventDay: true,
      targetLabel: label,
    };
  }

  const totalSeconds = Math.floor(diffMs / 1000);
  const days = Math.floor(totalSeconds / 86400);
  const hours = Math.floor((totalSeconds % 86400) / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;

  return {
    days,
    hours,
    minutes,
    seconds,
    isEventDay: false,
    targetLabel: label,
  };
}

/**
 * Returns the exact activation calendar date (11 days prior) for displaying schedules in Admin.
 */
export function getActivationDatePreview(
  event: Pick<SeasonalEventRule, 'month' | 'day' | 'daysBefore'>,
  referenceYear: number
): string {
  const clampedDay = clampCalendarDay(referenceYear, event.month, event.day);
  const targetSerial = toCalendarDaySerial(referenceYear, event.month, clampedDay);
  const startDate = new Date((targetSerial - event.daysBefore) * 86_400_000);
  return new Intl.DateTimeFormat('en-IN', {
    timeZone: 'UTC',
    month: 'short',
    day: 'numeric',
  }).format(startDate);
}
