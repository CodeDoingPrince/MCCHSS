import { useEffect, useMemo, useState } from 'react';
import { motion, useReducedMotion } from 'motion/react';
import {
  ArrowRight,
  BookOpen,
  Calendar,
  ChevronLeft,
  ChevronRight,
  Clock,
  Layers,
  Lock,
  Mail,
  MapPin,
  Menu,
  Phone,
  Snowflake,
  Coffee,
  X,
} from 'lucide-react';
import type {
  AnnouncementRecord,
  GalleryItemRecord,
  SchoolProfileConfig,
} from '../../config/schoolConfig';
import {
  DEFAULT_THEME_PALETTE,
  type ActiveSeasonalState,
  type SeasonalThemeId,
} from '../../utils/seasonalEngine';
import { AdmissionPortalSection } from './AdmissionPortalSection';
import { SeasonalOverlay } from './SeasonalOverlay';

export type AppViewMode = 'school' | 'admin' | 'studio' | 'roastery' | 'game';

interface SchoolHomeViewProps {
  schoolConfig: SchoolProfileConfig;
  galleryItems: GalleryItemRecord[];
  announcements: AnnouncementRecord[];
  seasonalState: ActiveSeasonalState;
  previewThemeId: SeasonalThemeId | null;
  onSetPreviewTheme: (id: SeasonalThemeId | null) => void;
  onNavigateView: (view: AppViewMode) => void;
}

const NAV_LINKS = [
  { id: 'about', label: 'About' },
  { id: 'academics', label: 'Academics' },
  { id: 'admissions', label: 'Admissions' },
  { id: 'gallery', label: 'Gallery' },
  { id: 'contact', label: 'Contact' },
] as const;

const GALLERY_CATEGORIES = [
  'All',
  'Campus',
  'Events',
  'Activities',
  'Classrooms',
  'Facilities',
] as const;

export function SchoolHomeView({
  schoolConfig,
  galleryItems,
  announcements,
  seasonalState,
  previewThemeId,
  onSetPreviewTheme,
  onNavigateView,
}: SchoolHomeViewProps) {
  const prefersReducedMotion = useReducedMotion();
  const [activeSection, setActiveSection] = useState<string>('home');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [aboutTab, setAboutTab] = useState<
    'overview' | 'philosophy' | 'leadership' | 'approach'
  >('overview');
  const [academicStage, setAcademicStage] = useState<'upper' | 'high'>('upper');
  const [galleryCategory, setGalleryCategory] =
    useState<(typeof GALLERY_CATEGORIES)[number]>('All');
  const [lightboxIndex, setLightboxIndex] = useState<number | null>(null);
  const [privacyOpen, setPrivacyOpen] = useState(false);
  const [scrollY, setScrollY] = useState(0);

  const palette = seasonalState.activeEvent?.palette ?? DEFAULT_THEME_PALETTE;

  // Scroll spy + subtle hero parallax
  useEffect(() => {
    const onScroll = () => {
      setScrollY(window.scrollY);
      const sectionIds = ['home', 'admissions', 'about', 'academics', 'experience', 'gallery', 'contact'];
      let current = 'home';
      for (const id of sectionIds) {
        const el = document.getElementById(id);
        if (el && el.getBoundingClientRect().top <= 140) {
          current = id;
        }
      }
      setActiveSection(current);
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  const filteredGallery = useMemo(() => {
    if (galleryCategory === 'All') return galleryItems;
    return galleryItems.filter((item) => item.category === galleryCategory);
  }, [galleryCategory, galleryItems]);

  // Lightbox keyboard navigation
  useEffect(() => {
    if (lightboxIndex === null) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setLightboxIndex(null);
      if (e.key === 'ArrowRight') {
        setLightboxIndex((prev) =>
          prev === null ? null : (prev + 1) % filteredGallery.length
        );
      }
      if (e.key === 'ArrowLeft') {
        setLightboxIndex((prev) =>
          prev === null ? null : (prev - 1 + filteredGallery.length) % filteredGallery.length
        );
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [lightboxIndex, filteredGallery.length]);

  const scrollToSection = (id: string) => {
    setMobileMenuOpen(false);
    const el = document.getElementById(id);
    if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  return (
    <div style={{ backgroundColor: palette.surfaceTint }} className="min-h-screen overflow-x-clip text-slate-900">
      {/* Automatic Seasonal Theme Banner & Ambient Particles */}
      <SeasonalOverlay
        seasonalState={seasonalState}
        isPreviewMode={previewThemeId !== null}
        onClearPreview={() => onSetPreviewTheme(null)}
      />

      {/* Sticky 3-Zone Top Navigation Bar */}
      <header className="sticky top-0 z-40 border-b border-slate-200/90 bg-white/95 backdrop-blur-sm">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-8 px-4 sm:px-6 lg:px-8">
          {/* Zone 1: Single-line Brand Wordmark */}
          <a
            href="#home"
            onClick={(e) => {
              e.preventDefault();
              scrollToSection('home');
            }}
            className="flex items-center gap-2.5 whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-4"
          >
            <svg viewBox="0 0 32 32" className="h-8 w-8 shrink-0" aria-hidden="true">
              <rect width="32" height="32" rx="7" fill={palette.primary} />
              <path
                d="M7 22V10.5L12.5 16L16 12L19.5 16L25 10.5V22"
                fill="none"
                stroke="#FFFFFF"
                strokeWidth="2.2"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
              <line x1="7" y1="25" x2="25" y2="25" stroke={palette.accent} strokeWidth="2" />
            </svg>
            <span className="font-display text-lg font-bold tracking-tight text-slate-900">
              {schoolConfig.shortName}
            </span>
          </a>

          {/* Zone 2: 5 concise single-line text links */}
          <nav
            aria-label="Primary navigation"
            className="hidden items-center gap-7 md:flex"
          >
            {NAV_LINKS.map((link) => {
              const isActive = activeSection === link.id;
              return (
                <a
                  key={link.id}
                  href={`#${link.id}`}
                  onClick={(e) => {
                    e.preventDefault();
                    scrollToSection(link.id);
                  }}
                  className={`relative py-1 text-sm font-medium whitespace-nowrap shrink-0 transition-colors ${
                    isActive ? 'text-slate-950' : 'text-slate-600 hover:text-slate-950'
                  }`}
                >
                  {link.label}
                  {isActive && (
                    <span
                      style={{ backgroundColor: palette.accent }}
                      className="absolute inset-x-0 -bottom-0.5 h-0.5 rounded-full"
                    />
                  )}
                </a>
              );
            })}
          </nav>

          {/* Zone 3: Single Primary Action + Mobile Menu Trigger */}
          <div className="flex items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={() => scrollToSection('online-admission-form')}
              style={{ backgroundColor: palette.primary }}
              className="rounded-lg px-4 py-2 text-xs font-semibold text-white whitespace-nowrap shrink-0 transition-opacity hover:opacity-90"
            >
              Apply for Admission
            </button>
            <button
              type="button"
              aria-label={mobileMenuOpen ? 'Close menu' : 'Open menu'}
              aria-expanded={mobileMenuOpen}
              onClick={() => setMobileMenuOpen((v) => !v)}
              className="inline-flex h-10 w-10 items-center justify-center rounded-lg border border-slate-200 text-slate-700 md:hidden"
            >
              {mobileMenuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
            </button>
          </div>
        </div>

        {/* Mobile Drawer */}
        {mobileMenuOpen && (
          <nav
            aria-label="Mobile navigation"
            className="border-t border-slate-200 bg-white px-4 py-4 md:hidden"
          >
            <div className="flex flex-col space-y-2">
              {NAV_LINKS.map((link) => (
                <a
                  key={link.id}
                  href={`#${link.id}`}
                  onClick={(e) => {
                    e.preventDefault();
                    scrollToSection(link.id);
                  }}
                  className="rounded-lg px-3 py-2.5 text-sm font-medium text-slate-800 hover:bg-slate-100"
                >
                  {link.label}
                </a>
              ))}
              <button
                type="button"
                onClick={() => {
                  setMobileMenuOpen(false);
                  onNavigateView('admin');
                }}
                className="mt-2 rounded-lg border border-slate-200 px-3 py-2.5 text-left text-sm font-medium text-slate-700 hover:bg-slate-50"
              >
                Staff Admin Portal
              </button>
            </div>
          </nav>
        )}
      </header>

      <main>
        {/* HERO SECTION — Real MCCHSS School Building Photograph */}
        <section
          id="home"
          className="relative overflow-hidden border-b border-slate-200 bg-slate-950 text-white"
        >
          {/* Full-bleed authentic MCCHSS building photograph with subtle parallax & measured readability scrim */}
          <div className="absolute inset-0 overflow-hidden">
            <img
              src={schoolConfig.heroPhotoUrl}
              alt={schoolConfig.heroPhotoAlt}
              referrerPolicy="no-referrer"
              style={{
                transform: prefersReducedMotion
                  ? 'none'
                  : `translate3d(0, ${Math.min(scrollY * 0.14, 72)}px, 0) scale(1.04)`,
              }}
              className="h-full w-full object-cover object-center transition-transform duration-100 will-change-transform"
            />
            <div
              className="absolute inset-0"
              style={{
                background: `linear-gradient(105deg, ${palette.primaryDark}EE 0%, ${palette.primaryDark}CC 46%, ${palette.primaryDark}55 100%)`,
              }}
            />
          </div>

          <div className="relative mx-auto grid max-w-7xl gap-10 px-4 py-20 sm:px-6 sm:py-28 lg:grid-cols-12 lg:items-center lg:px-8 lg:py-32">
            <motion.div
              initial={prefersReducedMotion ? false : { opacity: 0, y: 18 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.55, ease: [0.16, 1, 0.3, 1] }}
              className="lg:col-span-7"
            >
              <p className="text-xs font-semibold tracking-widest text-amber-200 uppercase">
                {schoolConfig.officialName}
              </p>
              <p className="mt-1.5 text-xs text-slate-300">
                {schoolConfig.locationLabel} · PIN {schoolConfig.postalCode} · Classes 5 to 10
              </p>

              <h1 className="mt-5 font-display text-4xl font-semibold leading-[1.08] tracking-tight text-white sm:text-5xl lg:text-6xl">
                {schoolConfig.heroHeadline}
              </h1>

              <p className="mt-6 max-w-2xl text-base leading-relaxed text-slate-100/90 sm:text-lg">
                {schoolConfig.heroSubheadline}
              </p>

              <div className="mt-9 flex flex-wrap items-center gap-4">
                <button
                  type="button"
                  onClick={() => scrollToSection('admissions')}
                  style={{ backgroundColor: palette.accent }}
                  className="inline-flex items-center gap-2 rounded-lg px-6 py-3.5 text-sm font-semibold text-slate-950 whitespace-nowrap transition-transform duration-150 hover:-translate-y-0.5"
                >
                  Explore Admissions
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </button>
                <button
                  type="button"
                  onClick={() => scrollToSection('about')}
                  className="inline-flex items-center gap-2 rounded-lg border border-white/35 bg-white/10 px-6 py-3.5 text-sm font-semibold text-white whitespace-nowrap transition-colors hover:bg-white/20"
                >
                  Discover Our School
                </button>
              </div>
            </motion.div>

            {/* Right architectural photograph frame showcasing the real building clearly */}
            <motion.div
              initial={prefersReducedMotion ? false : { opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.65, delay: 0.12, ease: [0.16, 1, 0.3, 1] }}
              className="lg:col-span-5"
            >
              <figure className="overflow-hidden rounded-2xl border border-white/20 bg-slate-900/60 shadow-2xl">
                <div className="aspect-[4/3] w-full overflow-hidden">
                  <img
                    src={schoolConfig.heroPhotoUrl}
                    alt={schoolConfig.heroPhotoAlt}
                    referrerPolicy="no-referrer"
                    className="h-full w-full object-cover object-[50%_26%]"
                  />
                </div>
                <figcaption className="flex items-center justify-between gap-4 border-t border-white/15 bg-slate-950/75 px-4 py-3 text-xs text-slate-200">
                  <span>M.C.C. Higher Secondary School Courtyard</span>
                  <span className="font-mono text-[11px] text-amber-200">Calicut 673001</span>
                </figcaption>
              </figure>
            </motion.div>
          </div>
        </section>

        {/* Official Notices & Live Seasonal Theme Preview Strip */}
        <section className="border-b border-slate-200 bg-slate-50 py-6">
          <div className="mx-auto flex max-w-7xl flex-col gap-5 px-4 sm:px-6 lg:flex-row lg:items-center lg:justify-between lg:px-8">
            <div className="flex flex-1 flex-col gap-1 sm:flex-row sm:items-center sm:gap-4">
              <span className="text-xs font-semibold tracking-wider text-slate-500 uppercase whitespace-nowrap">
                School Bulletin
              </span>
              <span className="hidden text-slate-300 sm:inline" aria-hidden="true">
                |
              </span>
              <p className="text-sm text-slate-700">
                <strong className="font-semibold text-slate-900">
                  {announcements[0]?.title ?? 'Admissions Inquiry Portal Open'}:
                </strong>{' '}
                {announcements[0]?.body ??
                  'Online admission inquiries for Classes 5 to 10 are now open.'}
              </p>
            </div>

            {/* Quick Seasonal Preview Selector (useful for staff & visitors verifying the automatic IST theme engine) */}
            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <span className="text-xs font-medium text-slate-500 whitespace-nowrap">
                IST Seasonal Theme:
              </span>
              <div className="flex flex-wrap items-center rounded-lg border border-slate-200 bg-white p-0.5 text-xs">
                {(
                  [
                    { id: null, label: 'Auto (IST)' },
                    { id: 'christmas', label: 'Christmas' },
                    { id: 'newyear', label: 'New Year' },
                    { id: 'onam', label: 'Onam' },
                  ] as { id: SeasonalThemeId | null; label: string }[]
                ).map((opt) => {
                  const selected = previewThemeId === opt.id;
                  return (
                    <button
                      key={opt.label}
                      type="button"
                      onClick={() => onSetPreviewTheme(opt.id)}
                      className={`rounded-md px-2.5 py-1 font-medium whitespace-nowrap transition-colors ${
                        selected
                          ? 'bg-slate-900 text-white'
                          : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                      }`}
                    >
                      {opt.label}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        </section>

        {/* ADMISSIONS OPEN — CLASSES 5 TO 10 + ONLINE FORM + TRACKER */}
        <AdmissionPortalSection
          accentColor={palette.accent}
          primaryColor={palette.primary}
          admissionHeading={schoolConfig.admissionBannerHeading}
          admissionNote={schoolConfig.admissionBannerNote}
          onOpenPrivacy={() => setPrivacyOpen(true)}
        />

        {/* ABOUT OUR SCHOOL */}
        <section id="about" className="border-b border-slate-200 bg-slate-50 py-20 sm:py-24">
          <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
            <div className="grid gap-12 lg:grid-cols-12 lg:items-start">
              <div className="lg:col-span-5">
                <p className="text-xs font-semibold tracking-widest text-slate-500 uppercase">
                  About Our School
                </p>
                <h2 className="mt-2 font-display text-3xl font-semibold tracking-tight text-slate-900 sm:text-4xl">
                  Rooted in Calicut, Focused on Every Learner
                </h2>
                <p className="mt-4 text-sm leading-relaxed text-slate-600">
                  All institutional copy below is centrally configurable from the Staff Admin
                  Dashboard so official history, leadership messages, and policy texts are published
                  only after school verification.
                </p>

                <figure className="mt-8 overflow-hidden rounded-2xl border border-slate-200 bg-white">
                  <img
                    src={schoolConfig.heroPhotoUrl}
                    alt={schoolConfig.heroPhotoAlt}
                    loading="lazy"
                    referrerPolicy="no-referrer"
                    className="aspect-[4/3] w-full object-cover object-[50%_26%]"
                  />
                  <figcaption className="px-4 py-3 text-xs text-slate-500">
                    MCCHSS Main Wing · Calicut - {schoolConfig.postalCode}, Kerala
                  </figcaption>
                </figure>
              </div>

              <div className="lg:col-span-7">
                {/* Interactive About Tabs */}
                <div
                  role="tablist"
                  aria-label="About MCCHSS sections"
                  className="flex flex-wrap gap-1 rounded-xl border border-slate-200 bg-white p-1"
                >
                  {(
                    [
                      { id: 'overview', label: 'Introduction & History' },
                      { id: 'philosophy', label: 'Philosophy, Mission & Vision' },
                      { id: 'leadership', label: 'School Leadership' },
                      { id: 'approach', label: 'Academic Approach' },
                    ] as const
                  ).map((tab) => (
                    <button
                      key={tab.id}
                      type="button"
                      role="tab"
                      aria-selected={aboutTab === tab.id}
                      onClick={() => setAboutTab(tab.id)}
                      className={`rounded-lg px-3.5 py-2 text-xs font-semibold whitespace-nowrap transition-colors ${
                        aboutTab === tab.id
                          ? 'bg-slate-900 text-white'
                          : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                      }`}
                    >
                      {tab.label}
                    </button>
                  ))}
                </div>

                <div className="mt-6 rounded-2xl border border-slate-200 bg-white p-6 sm:p-8">
                  {aboutTab === 'overview' && (
                    <div className="space-y-6">
                      <div>
                        <h3 className="font-display text-xl font-semibold text-slate-900">
                          School Introduction
                        </h3>
                        <p className="mt-2.5 text-sm leading-relaxed text-slate-600">
                          {schoolConfig.about.introduction}
                        </p>
                      </div>
                      <div className="border-t border-slate-100 pt-6">
                        <h3 className="font-display text-xl font-semibold text-slate-900">
                          School History
                        </h3>
                        <p className="mt-2.5 text-sm leading-relaxed text-slate-600">
                          {schoolConfig.about.history}
                        </p>
                      </div>
                    </div>
                  )}

                  {aboutTab === 'philosophy' && (
                    <div className="space-y-6">
                      <div>
                        <h3 className="font-display text-xl font-semibold text-slate-900">
                          Educational Philosophy
                        </h3>
                        <p className="mt-2.5 text-sm leading-relaxed text-slate-600">
                          {schoolConfig.about.philosophy}
                        </p>
                      </div>
                      <div className="grid gap-6 border-t border-slate-100 pt-6 sm:grid-cols-2">
                        <div>
                          <h4 className="text-xs font-semibold tracking-wider text-slate-500 uppercase">
                            Mission
                          </h4>
                          <p className="mt-2 text-sm leading-relaxed text-slate-700">
                            {schoolConfig.about.mission}
                          </p>
                        </div>
                        <div>
                          <h4 className="text-xs font-semibold tracking-wider text-slate-500 uppercase">
                            Vision
                          </h4>
                          <p className="mt-2 text-sm leading-relaxed text-slate-700">
                            {schoolConfig.about.vision}
                          </p>
                        </div>
                      </div>
                    </div>
                  )}

                  {aboutTab === 'leadership' && (
                    <div>
                      <h3 className="font-display text-xl font-semibold text-slate-900">
                        School Leadership
                      </h3>
                      <p className="mt-3 text-sm leading-relaxed text-slate-600">
                        {schoolConfig.about.leadership}
                      </p>
                      <p className="mt-4 text-xs text-slate-500">
                        Staff administrators can sign into the Admin Dashboard to publish official
                        leadership names, portraits, and messages.
                      </p>
                    </div>
                  )}

                  {aboutTab === 'approach' && (
                    <div>
                      <h3 className="font-display text-xl font-semibold text-slate-900">
                        Academic Approach
                      </h3>
                      <p className="mt-3 text-sm leading-relaxed text-slate-600">
                        {schoolConfig.about.academicApproach}
                      </p>
                    </div>
                  )}
                </div>

                {/* Why Choose MCCHSS — Numbered Editorial List */}
                <div className="mt-10">
                  <h3 className="font-display text-2xl font-semibold text-slate-900">
                    Why Choose MCCHSS?
                  </h3>
                  <div className="mt-5 grid gap-5 sm:grid-cols-2">
                    {schoolConfig.whyChoose.map((item) => (
                      <div
                        key={item.id}
                        className="rounded-xl border border-slate-200 bg-white p-5"
                      >
                        <p className="font-mono text-xs font-semibold text-slate-400">
                          {item.index}.
                        </p>
                        <h4 className="mt-1.5 text-base font-semibold text-slate-900">
                          {item.title}
                        </h4>
                        <p className="mt-2 text-xs leading-relaxed text-slate-600">
                          {item.description}
                        </p>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* ACADEMICS — CLASSES 5 TO 10 TIMELINE */}
        <section id="academics" className="border-b border-slate-200 bg-white py-20 sm:py-24">
          <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
            <div className="flex flex-wrap items-end justify-between gap-6">
              <div className="max-w-2xl">
                <p className="text-xs font-semibold tracking-widest text-slate-500 uppercase">
                  Academic Journey · Classes 5 to 10
                </p>
                <h2 className="mt-2 font-display text-3xl font-semibold tracking-tight text-slate-900 sm:text-4xl">
                  Structured Progression Across Two Key Wings
                </h2>
                <p className="mt-3 text-sm leading-relaxed text-slate-600">
                  Official subject syllabi, language electives, and board affiliation particulars
                  are published once verified by the MCCHSS Academic Office.
                </p>
              </div>

              <div className="flex flex-wrap rounded-xl border border-slate-200 bg-slate-50 p-1">
                <button
                  type="button"
                  onClick={() => setAcademicStage('upper')}
                  className={`rounded-lg px-3 py-2 text-xs font-semibold sm:px-4 whitespace-nowrap transition-colors ${
                    academicStage === 'upper'
                      ? 'bg-white text-slate-950 shadow-sm'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  Upper Primary (Classes 5–7)
                </button>
                <button
                  type="button"
                  onClick={() => setAcademicStage('high')}
                  className={`rounded-lg px-3 py-2 text-xs font-semibold sm:px-4 whitespace-nowrap transition-colors ${
                    academicStage === 'high'
                      ? 'bg-white text-slate-950 shadow-sm'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  High School (Classes 8–10)
                </button>
              </div>
            </div>

            <div className="mt-12 grid gap-6 md:grid-cols-3">
              {(academicStage === 'upper'
                ? [
                    {
                      step: 'Class 5',
                      title: 'Foundations & Curiosity',
                      copy: 'Building strong comprehension, mathematical fluency, and joyful classroom participation.',
                      note: 'Subject list awaiting school verification',
                    },
                    {
                      step: 'Class 6',
                      title: 'Conceptual Building',
                      copy: 'Connecting language expression, structured science observation, and guided group inquiry.',
                      note: 'Subject list awaiting school verification',
                    },
                    {
                      step: 'Class 7',
                      title: 'High School Readiness',
                      copy: 'Strengthening independent study habits, analytical reasoning, and foundational problem solving.',
                      note: 'Subject list awaiting school verification',
                    },
                  ]
                : [
                    {
                      step: 'Class 8',
                      title: 'Disciplinary Depth',
                      copy: 'Transitioning into focused High School disciplines with mentored academic check-ins.',
                      note: 'Subject list awaiting school verification',
                    },
                    {
                      step: 'Class 9',
                      title: 'Analytical Rigor',
                      copy: 'Deepening written expression, quantitative reasoning, and practical scientific thinking.',
                      note: 'Subject list awaiting school verification',
                    },
                    {
                      step: 'Class 10',
                      title: 'Secondary Milestone & Beyond',
                      copy: 'Structured revision, steady teacher mentorship, and readiness for Higher Secondary studies.',
                      note: 'Subject list awaiting school verification',
                    },
                  ]
              ).map((stage) => (
                <div
                  key={stage.step}
                  className="rounded-2xl border border-slate-200 bg-slate-50/60 p-6"
                >
                  <div className="flex items-center justify-between">
                    <span
                      style={{ color: palette.primary }}
                      className="font-mono text-xs font-semibold uppercase"
                    >
                      {stage.step}
                    </span>
                    <BookOpen className="h-4 w-4 text-slate-400" aria-hidden="true" />
                  </div>
                  <h3 className="mt-3 font-display text-xl font-semibold text-slate-900">
                    {stage.title}
                  </h3>
                  <p className="mt-2.5 text-sm leading-relaxed text-slate-600">{stage.copy}</p>
                  <p className="mt-5 border-t border-slate-200/80 pt-3 text-[11px] text-slate-500">
                    {stage.note}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* SCHOOL EXPERIENCE & FACILITIES */}
        <section id="experience" className="border-b border-slate-200 bg-slate-50 py-20 sm:py-24">
          <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
            <div className="max-w-2xl">
              <p className="text-xs font-semibold tracking-widest text-slate-500 uppercase">
                Campus & Student Development
              </p>
              <h2 className="mt-2 font-display text-3xl font-semibold tracking-tight text-slate-900 sm:text-4xl">
                The MCCHSS School Experience
              </h2>
              <p className="mt-3 text-sm leading-relaxed text-slate-600">
                Verified photographs are displayed wherever available; remaining slots are clearly
                labelled until official school photography is uploaded via the Admin Dashboard.
              </p>
            </div>

            <div className="mt-12 grid gap-6 md:grid-cols-2 lg:grid-cols-3">
              {schoolConfig.experienceBlocks.map((block, idx) => (
                <article
                  key={block.id}
                  className={`overflow-hidden rounded-2xl border border-slate-200 bg-white ${
                    idx === 0 ? 'md:col-span-2 lg:col-span-2' : ''
                  }`}
                >
                  {block.photoUrl ? (
                    <div className="aspect-[16/9] w-full overflow-hidden bg-slate-100">
                      <img
                        src={block.photoUrl}
                        alt={block.title}
                        loading="lazy"
                        referrerPolicy="no-referrer"
                        className="h-full w-full object-cover object-[50%_26%]"
                      />
                    </div>
                  ) : (
                    <div className="flex aspect-[16/9] w-full flex-col items-center justify-center border-b border-slate-100 bg-slate-100/70 px-6 text-center">
                      <svg viewBox="0 0 48 48" className="h-10 w-10 text-slate-400" aria-hidden="true">
                        <rect x="6" y="10" width="36" height="28" rx="4" fill="none" stroke="currentColor" strokeWidth="2" />
                        <circle cx="17" cy="20" r="3" fill="currentColor" />
                        <path d="M8 33L19 23L27 30L33 25L40 33" fill="none" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" />
                      </svg>
                      <p className="mt-2 text-xs font-medium text-slate-500">{block.photoNote}</p>
                    </div>
                  )}
                  <div className="p-6">
                    <p className="text-xs font-medium text-slate-500">{block.category}</p>
                    <h3 className="mt-1 font-display text-xl font-semibold text-slate-900">
                      {block.title}
                    </h3>
                    <p className="mt-2.5 text-sm leading-relaxed text-slate-600">
                      {block.description}
                    </p>
                  </div>
                </article>
              ))}
            </div>
          </div>
        </section>

        {/* PHOTO GALLERY WITH CATEGORY FILTERS & LIGHTBOX */}
        <section id="gallery" className="border-b border-slate-200 bg-white py-20 sm:py-24">
          <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
            <div className="flex flex-wrap items-end justify-between gap-6">
              <div>
                <p className="text-xs font-semibold tracking-widest text-slate-500 uppercase">
                  Campus Gallery
                </p>
                <h2 className="mt-2 font-display text-3xl font-semibold tracking-tight text-slate-900 sm:text-4xl">
                  Moments Around MCCHSS
                </h2>
              </div>

              <div className="flex flex-wrap gap-1 rounded-xl border border-slate-200 bg-slate-50 p-1">
                {GALLERY_CATEGORIES.map((cat) => (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => {
                      setGalleryCategory(cat);
                      setLightboxIndex(null);
                    }}
                    className={`rounded-lg px-3 py-1.5 text-xs font-semibold whitespace-nowrap transition-colors ${
                      galleryCategory === cat
                        ? 'bg-slate-900 text-white'
                        : 'text-slate-600 hover:bg-white hover:text-slate-900'
                    }`}
                  >
                    {cat}
                  </button>
                ))}
              </div>
            </div>

            <div className="mt-10 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
              {filteredGallery.map((item, idx) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setLightboxIndex(idx)}
                  className="group overflow-hidden rounded-xl border border-slate-200 bg-slate-50 text-left transition-all hover:border-slate-300 hover:shadow-md focus-visible:outline-2 focus-visible:outline-offset-2"
                >
                  <div className="aspect-[4/3] w-full overflow-hidden bg-slate-100">
                    {item.imageUrl ? (
                      <img
                        src={item.imageUrl}
                        alt={item.title}
                        loading="lazy"
                        referrerPolicy="no-referrer"
                        className="h-full w-full object-cover object-[50%_26%] transition-transform duration-300 group-hover:scale-103"
                      />
                    ) : (
                      <div className="flex h-full w-full flex-col items-center justify-center px-5 text-center text-slate-500">
                        <Calendar className="h-7 w-7 text-slate-400" aria-hidden="true" />
                        <span className="mt-2 text-xs font-medium">
                          Configurable Photo Slot ({item.category})
                        </span>
                      </div>
                    )}
                  </div>
                  <div className="p-4">
                    <p className="text-[11px] font-medium text-slate-500">{item.category}</p>
                    <h3 className="mt-0.5 text-sm font-semibold text-slate-900">{item.title}</h3>
                    <p className="mt-1 line-clamp-2 text-xs text-slate-600">{item.caption}</p>
                  </div>
                </button>
              ))}
            </div>
          </div>
        </section>

        {/* CONTACT SECTION */}
        <section id="contact" className="bg-slate-50 py-20 sm:py-24">
          <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
            <div className="grid gap-10 lg:grid-cols-12">
              <div className="lg:col-span-5">
                <p className="text-xs font-semibold tracking-widest text-slate-500 uppercase">
                  Contact & Location
                </p>
                <h2 className="mt-2 font-display text-3xl font-semibold tracking-tight text-slate-900 sm:text-4xl">
                  Connect With the School Office
                </h2>
                <p className="mt-3 text-sm leading-relaxed text-slate-600">
                  Contact telephone numbers, official email addresses, and visiting hours are
                  displayed only once verified and entered by school administrators.
                </p>

                <dl className="mt-8 space-y-5 text-sm">
                  <div className="flex items-start gap-3">
                    <MapPin className="mt-0.5 h-5 w-5 shrink-0 text-slate-500" aria-hidden="true" />
                    <div>
                      <dt className="text-xs font-semibold text-slate-500 uppercase">Address</dt>
                      <dd className="mt-0.5 text-slate-900">{schoolConfig.contact.address}</dd>
                    </div>
                  </div>
                  <div className="flex items-start gap-3">
                    <Phone className="mt-0.5 h-5 w-5 shrink-0 text-slate-500" aria-hidden="true" />
                    <div>
                      <dt className="text-xs font-semibold text-slate-500 uppercase">Phone</dt>
                      <dd className="mt-0.5 text-slate-900">{schoolConfig.contact.phone}</dd>
                    </div>
                  </div>
                  <div className="flex items-start gap-3">
                    <Mail className="mt-0.5 h-5 w-5 shrink-0 text-slate-500" aria-hidden="true" />
                    <div>
                      <dt className="text-xs font-semibold text-slate-500 uppercase">Email</dt>
                      <dd className="mt-0.5 text-slate-900">{schoolConfig.contact.email}</dd>
                    </div>
                  </div>
                  <div className="flex items-start gap-3">
                    <Clock className="mt-0.5 h-5 w-5 shrink-0 text-slate-500" aria-hidden="true" />
                    <div>
                      <dt className="text-xs font-semibold text-slate-500 uppercase">
                        Office Hours
                      </dt>
                      <dd className="mt-0.5 text-slate-900">{schoolConfig.contact.officeHours}</dd>
                    </div>
                  </div>
                </dl>
              </div>

              <div className="lg:col-span-7">
                <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white">
                  <div className="border-b border-slate-200 px-6 py-4">
                    <h3 className="text-sm font-semibold text-slate-900">
                      Calicut Campus Reference · PIN 673001
                    </h3>
                    <p className="mt-0.5 text-xs text-slate-500">
                      {schoolConfig.contact.mapsQuery}
                    </p>
                  </div>
                  <div className="grid gap-6 p-6 sm:grid-cols-2 sm:items-center">
                    <img
                      src={schoolConfig.heroPhotoUrl}
                      alt={schoolConfig.heroPhotoAlt}
                      loading="lazy"
                      referrerPolicy="no-referrer"
                      className="aspect-[4/3] w-full rounded-xl object-cover object-[50%_26%]"
                    />
                    <div className="space-y-4">
                      <p className="text-sm leading-relaxed text-slate-600">
                        Families visiting in person for document verification are requested to carry
                        their online Application Reference Number generated after submitting the
                        inquiry form.
                      </p>
                      <button
                        type="button"
                        onClick={() => scrollToSection('online-admission-form')}
                        style={{ backgroundColor: palette.primary }}
                        className="inline-flex items-center gap-2 rounded-lg px-4 py-2.5 text-xs font-semibold text-white hover:opacity-90"
                      >
                        Go to Admission Inquiry Form
                        <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>
      </main>

      {/* QUIET INSTITUTIONAL FOOTER + COMPANION WORKSPACES */}
      <footer className="border-t border-slate-200 bg-slate-950 text-slate-300">
        <div className="mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:px-8">
          <div className="grid gap-10 md:grid-cols-12">
            <div className="md:col-span-5">
              <p className="font-display text-lg font-semibold text-white">
                {schoolConfig.officialName}
              </p>
              <p className="mt-2 text-xs leading-relaxed text-slate-400">
                {schoolConfig.locationLabel} · PIN {schoolConfig.postalCode}. Online admissions
                portal for Classes 5 to 10.
              </p>
              <button
                type="button"
                onClick={() => setPrivacyOpen(true)}
                className="mt-4 text-xs font-medium text-slate-300 underline underline-offset-4 hover:text-white"
              >
                Privacy Policy & Student Data Retention
              </button>
            </div>

            <div className="md:col-span-3">
              <h3 className="text-xs font-semibold tracking-wider text-slate-400 uppercase">
                Admissions Portal
              </h3>
              <ul className="mt-3 space-y-2 text-xs">
                {NAV_LINKS.map((l) => (
                  <li key={l.id}>
                    <a
                      href={`#${l.id}`}
                      onClick={(e) => {
                        e.preventDefault();
                        scrollToSection(l.id);
                      }}
                      className="hover:text-white"
                    >
                      {l.label}
                    </a>
                  </li>
                ))}
                <li>
                  <button
                    type="button"
                    onClick={() => onNavigateView('admin')}
                    className="inline-flex items-center gap-1.5 font-medium text-amber-300 hover:text-amber-200"
                  >
                    <Lock className="h-3.5 w-3.5" aria-hidden="true" />
                    Staff Admin Dashboard
                  </button>
                </li>
              </ul>
            </div>

            <div className="md:col-span-4">
              <h3 className="text-xs font-semibold tracking-wider text-slate-400 uppercase">
                Creative Studios & Interactive Experiences
              </h3>
              <div className="mt-3 flex flex-col gap-2.5 text-xs">
                <button
                  type="button"
                  onClick={() => onNavigateView('studio')}
                  className="inline-flex items-center gap-2 rounded-lg border border-slate-800 bg-slate-900 px-3.5 py-2.5 text-left font-medium text-slate-200 transition-colors hover:border-slate-700 hover:bg-slate-800"
                >
                  <Layers className="h-4 w-4 text-amber-300 shrink-0" aria-hidden="true" />
                  <span>Editable Layers SVG Studio (Nano Banana 3)</span>
                </button>
                <button
                  type="button"
                  onClick={() => onNavigateView('roastery')}
                  className="inline-flex items-center gap-2 rounded-lg border border-slate-800 bg-slate-900 px-3.5 py-2.5 text-left font-medium text-slate-200 transition-colors hover:border-slate-700 hover:bg-slate-800"
                >
                  <Coffee className="h-4 w-4 text-amber-300 shrink-0" aria-hidden="true" />
                  <span>Neighborhood Coffee Roastery Launch & Waitlist</span>
                </button>
                <button
                  type="button"
                  onClick={() => onNavigateView('game')}
                  className="inline-flex items-center gap-2 rounded-lg border border-slate-800 bg-slate-900 px-3.5 py-2.5 text-left font-medium text-slate-200 transition-colors hover:border-slate-700 hover:bg-slate-800"
                >
                  <Snowflake className="h-4 w-4 text-sky-300 shrink-0" aria-hidden="true" />
                  <span>Play 3D Isometric Snow-Plowing Game</span>
                </button>
              </div>
            </div>
          </div>

          <div className="mt-10 border-t border-slate-800 pt-6 text-xs text-slate-500">
            © {new Date().getFullYear()} {schoolConfig.officialName}. All rights reserved.
          </div>
        </div>
      </footer>

      {/* LIGHTBOX MODAL */}
      {lightboxIndex !== null && filteredGallery[lightboxIndex] && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Gallery photograph viewer"
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/90 p-4"
          onClick={() => setLightboxIndex(null)}
        >
          <div
            className="relative w-full max-w-4xl overflow-hidden rounded-2xl bg-slate-900 text-white shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-white/10 px-5 py-3.5">
              <div>
                <p className="text-xs text-slate-400">
                  {filteredGallery[lightboxIndex].category} · {lightboxIndex + 1} /{' '}
                  {filteredGallery.length}
                </p>
                <h3 className="text-sm font-semibold">{filteredGallery[lightboxIndex].title}</h3>
              </div>
              <button
                type="button"
                aria-label="Close gallery lightbox"
                onClick={() => setLightboxIndex(null)}
                className="rounded-lg p-1.5 text-slate-300 hover:bg-white/10 hover:text-white"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="relative flex aspect-[16/10] w-full items-center justify-center bg-slate-950">
              {filteredGallery[lightboxIndex].imageUrl ? (
                <img
                  src={filteredGallery[lightboxIndex].imageUrl}
                  alt={filteredGallery[lightboxIndex].title}
                  referrerPolicy="no-referrer"
                  className="max-h-full max-w-full object-contain"
                />
              ) : (
                <p className="px-6 text-center text-sm text-slate-400">
                  {filteredGallery[lightboxIndex].caption}
                </p>
              )}

              {filteredGallery.length > 1 && (
                <>
                  <button
                    type="button"
                    aria-label="Previous photograph"
                    onClick={() =>
                      setLightboxIndex(
                        (lightboxIndex - 1 + filteredGallery.length) % filteredGallery.length
                      )
                    }
                    className="absolute left-3 rounded-full bg-slate-900/80 p-2 text-white hover:bg-slate-800"
                  >
                    <ChevronLeft className="h-5 w-5" />
                  </button>
                  <button
                    type="button"
                    aria-label="Next photograph"
                    onClick={() =>
                      setLightboxIndex((lightboxIndex + 1) % filteredGallery.length)
                    }
                    className="absolute right-3 rounded-full bg-slate-900/80 p-2 text-white hover:bg-slate-800"
                  >
                    <ChevronRight className="h-5 w-5" />
                  </button>
                </>
              )}
            </div>

            <div className="border-t border-white/10 px-5 py-3.5 text-xs text-slate-300">
              {filteredGallery[lightboxIndex].caption}
            </div>
          </div>
        </div>
      )}

      {/* PRIVACY POLICY & DATA RETENTION MODAL */}
      {privacyOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="privacy-modal-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/65 p-4"
          onClick={() => setPrivacyOpen(false)}
        >
          <div
            className="w-full max-w-xl rounded-2xl bg-white p-6 shadow-2xl sm:p-8"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-4">
              <h3
                id="privacy-modal-title"
                className="font-display text-2xl font-semibold text-slate-900"
              >
                Student Privacy & Data Retention Policy
              </h3>
              <button
                type="button"
                aria-label="Close privacy policy"
                onClick={() => setPrivacyOpen(false)}
                className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <div className="mt-4 space-y-3 text-sm leading-relaxed text-slate-600">
              <p>
                <strong>Data Minimization:</strong> MCCHSS collects only the student and
                parent/guardian details necessary to review admission inquiries for Classes 5 to 10.
              </p>
              <p>
                <strong>Confidential Storage:</strong> Student records are isolated from public
                access using strict Firestore security rules. Public status tracking exposes only
                your Reference Number, Class, and Status—never student names, phone numbers, emails,
                or residential addresses.
              </p>
              <p>
                <strong>Retention & Consent:</strong> Inquiries are submitted only with explicit
                parent/guardian consent and are retained solely for the relevant academic admissions
                cycle or until deletion is requested through the school office.
              </p>
            </div>
            <div className="mt-6 flex justify-end">
              <button
                type="button"
                onClick={() => setPrivacyOpen(false)}
                className="rounded-lg bg-slate-900 px-5 py-2 text-xs font-semibold text-white hover:bg-slate-800"
              >
                Understood
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
