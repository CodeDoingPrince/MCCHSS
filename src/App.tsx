import { Component, useCallback, useEffect, useMemo, useState, type ReactNode } from 'react';
import {
  DEFAULT_ANNOUNCEMENTS,
  DEFAULT_GALLERY_ITEMS,
  DEFAULT_SCHOOL_CONFIG,
  type AnnouncementRecord,
  type GalleryItemRecord,
  type SchoolProfileConfig,
} from './config/schoolConfig';
import {
  DEFAULT_SEASONAL_CONFIG,
  resolveSeasonalState,
  type SeasonalEngineConfig,
  type SeasonalThemeId,
} from './utils/seasonalEngine';
import {
  loadPublishedAnnouncements,
  loadPublishedGallery,
  loadSiteConfigDoc,
} from './utils/firestoreService';
import { SchoolHomeView, type AppViewMode } from './components/school/SchoolHomeView';
import { AdminDashboard } from './components/school/AdminDashboard';
import { EditableLayersStudio } from './components/studio/EditableLayersStudio';
import { CoffeeRoasteryView } from './components/roastery/CoffeeRoasteryView';
import { SnowPlowGame } from './game/SnowPlowGame';

class AppErrorBoundary extends Component<
  { children: ReactNode },
  { hasError: boolean; message: string }
> {
  constructor(props: { children: ReactNode }) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: Error) {
    return { hasError: true, message: error.message || 'An unexpected error occurred.' };
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="flex min-h-screen items-center justify-center bg-slate-50 p-6">
          <div className="max-w-md rounded-2xl border border-slate-200 bg-white p-8 shadow-sm">
            <h1 className="font-display text-2xl font-semibold text-slate-900">
              Something went wrong
            </h1>
            <p className="mt-2 text-sm text-slate-600">{this.state.message}</p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="mt-5 rounded-lg bg-slate-900 px-4 py-2 text-xs font-semibold text-white"
            >
              Reload Application
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

function getInitialRoute(): { view: AppViewMode; autoStartGame: boolean } {
  if (typeof window === 'undefined') return { view: 'school', autoStartGame: false };
  const params = new URLSearchParams(window.location.search);
  const viewParam = params.get('view');
  const autoStartGame = params.get('autostart') === '1';

  if (
    viewParam === 'admin' ||
    viewParam === 'studio' ||
    viewParam === 'roastery' ||
    viewParam === 'game'
  ) {
    return { view: viewParam, autoStartGame };
  }
  return { view: 'school', autoStartGame };
}

export default function App() {
  const initial = useMemo(() => getInitialRoute(), []);
  const [view, setView] = useState<AppViewMode>(initial.view);
  const [schoolConfig, setSchoolConfig] = useState<SchoolProfileConfig>(DEFAULT_SCHOOL_CONFIG);
  const [seasonalConfig, setSeasonalConfig] =
    useState<SeasonalEngineConfig>(DEFAULT_SEASONAL_CONFIG);
  const [previewThemeId, setPreviewThemeId] = useState<SeasonalThemeId | null>(null);
  const [galleryItems, setGalleryItems] = useState<GalleryItemRecord[]>(DEFAULT_GALLERY_ITEMS);
  const [announcements, setAnnouncements] =
    useState<AnnouncementRecord[]>(DEFAULT_ANNOUNCEMENTS);
  const [nowTick, setNowTick] = useState<Date>(() => new Date());

  // Re-evaluate automatic IST seasonal transitions every 60 seconds
  useEffect(() => {
    const id = window.setInterval(() => setNowTick(new Date()), 60_000);
    return () => window.clearInterval(id);
  }, []);

  const refreshPublicData = useCallback(async () => {
    const [remoteSchool, remoteSeasonal, remoteGallery, remoteAnn] = await Promise.all([
      loadSiteConfigDoc<SchoolProfileConfig>('school'),
      loadSiteConfigDoc<SeasonalEngineConfig>('seasonal'),
      loadPublishedGallery(),
      loadPublishedAnnouncements(),
    ]);

    if (remoteSchool) {
      setSchoolConfig((prev) => ({
        ...prev,
        ...remoteSchool,
        about: { ...prev.about, ...(remoteSchool.about ?? {}) },
        contact: { ...prev.contact, ...(remoteSchool.contact ?? {}) },
      }));
    }
    if (remoteSeasonal && Array.isArray(remoteSeasonal.events)) {
      setSeasonalConfig(remoteSeasonal);
    }
    if (remoteGallery.length > 0) {
      setGalleryItems([...remoteGallery, ...DEFAULT_GALLERY_ITEMS]);
    }
    if (remoteAnn.length > 0) {
      setAnnouncements([...remoteAnn, ...DEFAULT_ANNOUNCEMENTS]);
    }
  }, []);

  useEffect(() => {
    void refreshPublicData();
  }, [refreshPublicData]);

  const navigateView = useCallback((nextView: AppViewMode) => {
    setView(nextView);
    if (typeof window !== 'undefined') {
      const url = new URL(window.location.href);
      if (nextView === 'school') {
        url.searchParams.delete('view');
        url.searchParams.delete('autostart');
      } else {
        url.searchParams.set('view', nextView);
      }
      window.history.replaceState({}, '', url.toString());
      window.scrollTo({ top: 0, behavior: 'auto' });
    }
  }, []);

  // Resolve active seasonal state (live preview overrides automatic IST calculation locally)
  const effectiveSeasonalConfig = useMemo<SeasonalEngineConfig>(() => {
    if (previewThemeId !== null) {
      return { ...seasonalConfig, manualOverrideId: previewThemeId };
    }
    return seasonalConfig;
  }, [seasonalConfig, previewThemeId]);

  const seasonalState = useMemo(
    () => resolveSeasonalState(effectiveSeasonalConfig, nowTick),
    [effectiveSeasonalConfig, nowTick]
  );

  return (
    <AppErrorBoundary>
      {view === 'game' ? (
        <SnowPlowGame
          onExit={() => navigateView('school')}
          autoStart={initial.autoStartGame}
        />
      ) : view === 'studio' ? (
        <EditableLayersStudio onBack={() => navigateView('school')} />
      ) : view === 'roastery' ? (
        <CoffeeRoasteryView onBack={() => navigateView('school')} />
      ) : view === 'admin' ? (
        <AdminDashboard
          schoolConfig={schoolConfig}
          seasonalConfig={seasonalConfig}
          galleryItems={galleryItems}
          announcements={announcements}
          onUpdateSchoolConfig={setSchoolConfig}
          onUpdateSeasonalConfig={setSeasonalConfig}
          onPreviewSeasonalTheme={setPreviewThemeId}
          onRefreshPublicData={refreshPublicData}
          onBackToSite={() => navigateView('school')}
        />
      ) : (
        <SchoolHomeView
          schoolConfig={schoolConfig}
          galleryItems={galleryItems}
          announcements={announcements}
          seasonalState={seasonalState}
          previewThemeId={previewThemeId}
          onSetPreviewTheme={setPreviewThemeId}
          onNavigateView={navigateView}
        />
      )}
    </AppErrorBoundary>
  );
}
