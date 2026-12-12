import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { onAuthStateChanged, type User } from 'firebase/auth';
import {
  ArrowLeft,
  Calendar,
  CheckCircle2,
  ClipboardList,
  Coffee,
  Eye,
  Image as ImageIcon,
  LogOut,
  Megaphone,
  Plus,
  RefreshCw,
  Search,
  Settings,
  Shield,
  Trash2,
} from 'lucide-react';
import {
  ADMISSION_CLASSES,
  APPLICATION_STATUSES,
  type AnnouncementRecord,
  type ApplicationStatus,
  type GalleryItemRecord,
  type SchoolProfileConfig,
} from '../../config/schoolConfig';
import {
  auth,
  BOOTSTRAPPED_ADMIN_EMAIL,
  logOut,
  signInWithGoogle,
} from '../../lib/firebase';
import {
  addGalleryItemAdmin,
  deleteAnnouncementAdmin,
  deleteGalleryItemAdmin,
  fetchAllApplicationsAdmin,
  fetchAuditLogsAdmin,
  fetchWaitlistAdmin,
  publishAnnouncementAdmin,
  saveSiteConfigDoc,
  updateApplicationStatusAdmin,
  type AuditLogRecord,
  type StoredApplication,
  type StoredWaitlistEntry,
} from '../../utils/firestoreService';
import {
  getActivationDatePreview,
  getIstDateParts,
  type SeasonalEngineConfig,
  type SeasonalEventRule,
  type SeasonalThemeId,
} from '../../utils/seasonalEngine';

interface AdminDashboardProps {
  schoolConfig: SchoolProfileConfig;
  seasonalConfig: SeasonalEngineConfig;
  galleryItems: GalleryItemRecord[];
  announcements: AnnouncementRecord[];
  onUpdateSchoolConfig: (next: SchoolProfileConfig) => void;
  onUpdateSeasonalConfig: (next: SeasonalEngineConfig) => void;
  onPreviewSeasonalTheme: (id: SeasonalThemeId | null) => void;
  onRefreshPublicData: () => Promise<void>;
  onBackToSite: () => void;
}

type AdminTab =
  | 'applications'
  | 'seasonal'
  | 'school'
  | 'content'
  | 'waitlist'
  | 'audit';

export function AdminDashboard({
  schoolConfig,
  seasonalConfig,
  galleryItems,
  announcements,
  onUpdateSchoolConfig,
  onUpdateSeasonalConfig,
  onPreviewSeasonalTheme,
  onRefreshPublicData,
  onBackToSite,
}: AdminDashboardProps) {
  const [user, setUser] = useState<User | null>(auth.currentUser);
  const [authReady, setAuthReady] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<AdminTab>('applications');

  // Data state
  const [applications, setApplications] = useState<StoredApplication[]>([]);
  const [auditLogs, setAuditLogs] = useState<AuditLogRecord[]>([]);
  const [waitlist, setWaitlist] = useState<StoredWaitlistEntry[]>([]);
  const [loadingData, setLoadingData] = useState(false);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);

  // Application filters & detail editor
  const [searchQuery, setSearchQuery] = useState('');
  const [classFilter, setClassFilter] = useState<string>('All');
  const [statusFilter, setStatusFilter] = useState<string>('All');
  const [selectedApp, setSelectedApp] = useState<StoredApplication | null>(null);
  const [editStatus, setEditStatus] = useState<ApplicationStatus>('Submitted');
  const [editAdminNote, setEditAdminNote] = useState('');
  const [editPublicRemarks, setEditPublicRemarks] = useState('');
  const [savingAction, setSavingAction] = useState(false);

  // Editable school & seasonal copies
  const [schoolDraft, setSchoolDraft] = useState<SchoolProfileConfig>(schoolConfig);
  const [seasonalDraft, setSeasonalDraft] = useState<SeasonalEngineConfig>(seasonalConfig);

  // New announcement & gallery inputs
  const [newAnnTitle, setNewAnnTitle] = useState('');
  const [newAnnBody, setNewAnnBody] = useState('');
  const [newAnnCategory, setNewAnnCategory] =
    useState<AnnouncementRecord['category']>('Admissions');

  const [newGalTitle, setNewGalTitle] = useState('');
  const [newGalCaption, setNewGalCaption] = useState('');
  const [newGalCategory, setNewGalCategory] =
    useState<GalleryItemRecord['category']>('Campus');
  const [newGalUrl, setNewGalUrl] = useState('');

  useEffect(() => {
    setSchoolDraft(schoolConfig);
  }, [schoolConfig]);

  useEffect(() => {
    setSeasonalDraft(seasonalConfig);
  }, [seasonalConfig]);

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (u) => {
      setUser(u);
      setAuthReady(true);
    });
    return unsub;
  }, []);

  const isVerifiedAdmin = Boolean(
    user && user.emailVerified && user.email === BOOTSTRAPPED_ADMIN_EMAIL
  );

  const loadAdminRecords = async () => {
    if (!isVerifiedAdmin) return;
    setLoadingData(true);
    setAuthError(null);
    try {
      const [apps, logs, wl] = await Promise.all([
        fetchAllApplicationsAdmin(),
        fetchAuditLogsAdmin(),
        fetchWaitlistAdmin(),
      ]);
      setApplications(apps);
      setAuditLogs(logs);
      setWaitlist(wl);
    } catch (err) {
      setAuthError(
        err instanceof Error
          ? 'Access verified only for authorized MCCHSS staff accounts.'
          : 'Unable to load administrative records.'
      );
    } finally {
      setLoadingData(false);
    }
  };

  useEffect(() => {
    if (authReady && isVerifiedAdmin) {
      void loadAdminRecords();
    }
  }, [authReady, isVerifiedAdmin]);

  const handleSignIn = async () => {
    setAuthError(null);
    try {
      await signInWithGoogle();
    } catch (err) {
      setAuthError(
        err instanceof Error ? err.message : 'Google Sign-In was cancelled or blocked.'
      );
    }
  };

  const filteredApps = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return applications.filter((a) => {
      if (classFilter !== 'All' && a.applyingClass !== classFilter) return false;
      if (statusFilter !== 'All' && a.status !== statusFilter) return false;
      if (!q) return true;
      return (
        a.refNumber.toLowerCase().includes(q) ||
        a.studentName.toLowerCase().includes(q) ||
        a.parentName.toLowerCase().includes(q) ||
        a.parentEmail.toLowerCase().includes(q)
      );
    });
  }, [applications, searchQuery, classFilter, statusFilter]);

  const flashNotice = (msg: string) => {
    setStatusMessage(msg);
    window.setTimeout(() => setStatusMessage(null), 4000);
  };

  const handleSelectApp = (app: StoredApplication) => {
    setSelectedApp(app);
    setEditStatus(app.status);
    setEditAdminNote(app.adminNote);
    setEditPublicRemarks('');
  };

  const handleSaveAppStatus = async (e: FormEvent) => {
    e.preventDefault();
    if (!selectedApp || !user?.email) return;
    setSavingAction(true);
    try {
      await updateApplicationStatusAdmin({
        refNumber: selectedApp.refNumber,
        status: editStatus,
        adminNote: editAdminNote,
        publicRemarks: editPublicRemarks,
        actorEmail: user.email,
      });
      await loadAdminRecords();
      setSelectedApp((prev) =>
        prev ? { ...prev, status: editStatus, adminNote: editAdminNote } : null
      );
      flashNotice(`Updated ${selectedApp.refNumber} to "${editStatus}".`);
    } catch {
      setAuthError('Failed to update application status.');
    } finally {
      setSavingAction(false);
    }
  };

  const handleSaveSeasonal = async () => {
    if (!user?.email) return;
    setSavingAction(true);
    try {
      await saveSiteConfigDoc('seasonal', seasonalDraft, user.email);
      onUpdateSeasonalConfig(seasonalDraft);
      await loadAdminRecords();
      flashNotice('Seasonal theme rules and schedule saved.');
    } catch {
      setAuthError('Could not save seasonal configuration.');
    } finally {
      setSavingAction(false);
    }
  };

  const handleSaveSchool = async (e: FormEvent) => {
    e.preventDefault();
    if (!user?.email) return;
    setSavingAction(true);
    try {
      await saveSiteConfigDoc('school', schoolDraft, user.email);
      onUpdateSchoolConfig(schoolDraft);
      await loadAdminRecords();
      flashNotice('School information and contact details saved.');
    } catch {
      setAuthError('Could not save school configuration.');
    } finally {
      setSavingAction(false);
    }
  };

  const handleAddAnnouncement = async (e: FormEvent) => {
    e.preventDefault();
    if (!user?.email || newAnnTitle.trim().length < 2 || newAnnBody.trim().length < 4) return;
    setSavingAction(true);
    try {
      await publishAnnouncementAdmin(
        { title: newAnnTitle, body: newAnnBody, category: newAnnCategory },
        user.email
      );
      setNewAnnTitle('');
      setNewAnnBody('');
      await onRefreshPublicData();
      await loadAdminRecords();
      flashNotice('Announcement published.');
    } catch {
      setAuthError('Failed to publish announcement.');
    } finally {
      setSavingAction(false);
    }
  };

  const handleAddGallery = async (e: FormEvent) => {
    e.preventDefault();
    if (!user?.email || newGalTitle.trim().length < 2 || newGalUrl.trim().length < 2) return;
    setSavingAction(true);
    try {
      await addGalleryItemAdmin(
        {
          title: newGalTitle,
          caption: newGalCaption,
          category: newGalCategory,
          imageUrl: newGalUrl,
          published: true,
        },
        user.email
      );
      setNewGalTitle('');
      setNewGalCaption('');
      setNewGalUrl('');
      await onRefreshPublicData();
      await loadAdminRecords();
      flashNotice('Gallery photo added.');
    } catch {
      setAuthError('Failed to add gallery item.');
    } finally {
      setSavingAction(false);
    }
  };

  const updateEventField = <K extends keyof SeasonalEventRule>(
    eventId: SeasonalEventRule['id'],
    key: K,
    value: SeasonalEventRule[K]
  ) => {
    setSeasonalDraft((prev) => ({
      ...prev,
      events: prev.events.map((ev) => (ev.id === eventId ? { ...ev, [key]: value } : ev)),
    }));
  };

  const istNow = getIstDateParts();

  return (
    <div className="min-h-screen bg-slate-100 text-slate-900">
      {/* Admin Top Bar */}
      <header className="sticky top-0 z-30 border-b border-slate-200 bg-white">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
          <div className="flex items-center gap-4">
            <button
              type="button"
              onClick={onBackToSite}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
            >
              <ArrowLeft className="h-4 w-4" aria-hidden="true" />
              Public Site
            </button>
            <h1 className="font-display text-lg font-semibold text-slate-900">
              MCCHSS Staff Administration
            </h1>
          </div>

          <div className="flex items-center gap-3">
            {user && (
              <>
                <span className="hidden text-xs text-slate-500 sm:inline">{user.email}</span>
                <button
                  type="button"
                  onClick={() => void logOut()}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-100"
                >
                  <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
                  Sign Out
                </button>
              </>
            )}
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
        {!authReady ? (
          <div className="rounded-2xl border border-slate-200 bg-white p-12 text-center text-sm text-slate-500">
            Verifying staff session…
          </div>
        ) : !user || !isVerifiedAdmin ? (
          <div className="mx-auto max-w-md rounded-2xl border border-slate-200 bg-white p-8 shadow-sm">
            <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-slate-900 text-white">
              <Shield className="h-6 w-6" aria-hidden="true" />
            </div>
            <h2 className="mt-5 font-display text-2xl font-semibold text-slate-900">
              Authorized Staff Sign-In
            </h2>
            <p className="mt-2 text-sm leading-relaxed text-slate-600">
              Student admission records, contact configuration, and seasonal theme controls are
              restricted to verified MCCHSS school administrators.
            </p>

            {user && !isVerifiedAdmin && (
              <div className="mt-4 rounded-lg border border-amber-200 bg-amber-50 p-3.5 text-xs text-amber-900">
                Signed in as <strong>{user.email}</strong>, which is not authorized as an MCCHSS
                administrator. Sign in with an authorized staff account ({BOOTSTRAPPED_ADMIN_EMAIL}).
              </div>
            )}

            {authError && (
              <div className="mt-4 rounded-lg border border-red-200 bg-red-50 p-3.5 text-xs text-red-800">
                {authError}
              </div>
            )}

            <button
              type="button"
              onClick={handleSignIn}
              className="mt-6 w-full rounded-lg bg-[#1B365D] px-5 py-3 text-sm font-semibold text-white transition-opacity hover:opacity-90"
            >
              Sign in with Google Staff Account
            </button>
          </div>
        ) : (
          <div className="space-y-6">
            {/* Status Notification */}
            {statusMessage && (
              <div
                role="status"
                className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-medium text-emerald-900"
              >
                <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>{statusMessage}</span>
              </div>
            )}
            {authError && (
              <div
                role="alert"
                className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800"
              >
                {authError}
              </div>
            )}

            {/* Admin Navigation Tabs */}
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div className="flex flex-wrap gap-1 rounded-xl border border-slate-200 bg-white p-1">
                {(
                  [
                    { id: 'applications', label: 'Applications', icon: ClipboardList },
                    { id: 'seasonal', label: 'Seasonal Themes', icon: Calendar },
                    { id: 'school', label: 'School & Contact', icon: Settings },
                    { id: 'content', label: 'Notices & Gallery', icon: Megaphone },
                    { id: 'waitlist', label: 'Roastery Waitlist', icon: Coffee },
                    { id: 'audit', label: 'Audit Log', icon: Shield },
                  ] as const
                ).map((t) => {
                  const Icon = t.icon;
                  return (
                    <button
                      key={t.id}
                      type="button"
                      onClick={() => setActiveTab(t.id)}
                      className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-semibold whitespace-nowrap transition-colors ${
                        activeTab === t.id
                          ? 'bg-slate-900 text-white'
                          : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                      }`}
                    >
                      <Icon className="h-3.5 w-3.5" aria-hidden="true" />
                      {t.label}
                    </button>
                  );
                })}
              </div>

              <button
                type="button"
                onClick={() => void loadAdminRecords()}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
              >
                <RefreshCw className={`h-3.5 w-3.5 ${loadingData ? 'animate-spin' : ''}`} />
                Refresh
              </button>
            </div>

            {/* TAB 1: ADMISSION APPLICATIONS */}
            {activeTab === 'applications' && (
              <div className="grid gap-6 lg:grid-cols-12">
                <div className="rounded-2xl border border-slate-200 bg-white p-5 lg:col-span-7">
                  <div className="flex flex-wrap items-center gap-3 border-b border-slate-200 pb-4">
                    <div className="relative flex-1 min-w-[180px]">
                      <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
                      <input
                        type="search"
                        value={searchQuery}
                        onChange={(e) => setSearchQuery(e.target.value)}
                        placeholder="Search student, parent, or reference…"
                        className="w-full rounded-lg border border-slate-300 py-2 pl-9 pr-3 text-xs focus:border-slate-900 focus:outline-none"
                      />
                    </div>
                    <select
                      aria-label="Filter by class"
                      value={classFilter}
                      onChange={(e) => setClassFilter(e.target.value)}
                      className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs"
                    >
                      <option value="All">All Classes</option>
                      {ADMISSION_CLASSES.map((c) => (
                        <option key={c} value={c}>
                          {c}
                        </option>
                      ))}
                    </select>
                    <select
                      aria-label="Filter by status"
                      value={statusFilter}
                      onChange={(e) => setStatusFilter(e.target.value)}
                      className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs"
                    >
                      <option value="All">All Statuses</option>
                      {APPLICATION_STATUSES.map((s) => (
                        <option key={s} value={s}>
                          {s}
                        </option>
                      ))}
                    </select>
                  </div>

                  {filteredApps.length === 0 ? (
                    <div className="py-12 text-center text-sm text-slate-500">
                      No admission applications match the current filters.
                    </div>
                  ) : (
                    <div className="mt-4 divide-y divide-slate-100">
                      {filteredApps.map((app) => (
                        <button
                          key={app.id}
                          type="button"
                          onClick={() => handleSelectApp(app)}
                          className={`flex w-full items-center justify-between gap-4 rounded-lg px-3 py-3 text-left transition-colors ${
                            selectedApp?.id === app.id ? 'bg-slate-100' : 'hover:bg-slate-50'
                          }`}
                        >
                          <div>
                            <p className="text-sm font-semibold text-slate-900">
                              {app.studentName}
                            </p>
                            <p className="mt-0.5 font-mono text-[11px] text-slate-500">
                              {app.refNumber} · {app.applyingClass} · {app.parentName}
                            </p>
                          </div>
                          <div className="text-right">
                            <p className="text-xs font-semibold text-slate-800">{app.status}</p>
                            <p className="mt-0.5 text-[11px] text-slate-400">
                              {app.createdAtLabel}
                            </p>
                          </div>
                        </button>
                      ))}
                    </div>
                  )}
                </div>

                {/* Selected Application Review Panel */}
                <div className="rounded-2xl border border-slate-200 bg-white p-6 lg:col-span-5">
                  {selectedApp ? (
                    <div>
                      <div className="border-b border-slate-200 pb-4">
                        <p className="font-mono text-xs font-semibold text-slate-500">
                          {selectedApp.refNumber}
                        </p>
                        <h3 className="mt-1 font-display text-2xl font-semibold text-slate-900">
                          {selectedApp.studentName}
                        </h3>
                        <p className="mt-0.5 text-xs text-slate-500">
                          {selectedApp.applyingClass} · DOB {selectedApp.dateOfBirth}
                        </p>
                      </div>

                      <dl className="mt-4 space-y-2.5 text-xs">
                        <div>
                          <dt className="text-slate-500">Previous School</dt>
                          <dd className="font-medium text-slate-900">
                            {selectedApp.previousSchool}
                          </dd>
                        </div>
                        <div>
                          <dt className="text-slate-500">Parent / Guardian</dt>
                          <dd className="font-medium text-slate-900">
                            {selectedApp.parentName} · {selectedApp.parentPhone} ·{' '}
                            {selectedApp.parentEmail}
                          </dd>
                        </div>
                        <div>
                          <dt className="text-slate-500">Address</dt>
                          <dd className="font-medium text-slate-900">
                            {selectedApp.residentialAddress}
                          </dd>
                        </div>
                        {selectedApp.additionalMessage && (
                          <div>
                            <dt className="text-slate-500">Additional Message</dt>
                            <dd className="font-medium text-slate-900">
                              {selectedApp.additionalMessage}
                            </dd>
                          </div>
                        )}
                      </dl>

                      <form
                        onSubmit={handleSaveAppStatus}
                        className="mt-6 space-y-4 border-t border-slate-200 pt-5"
                      >
                        <div>
                          <label
                            htmlFor="adminEditStatus"
                            className="block text-xs font-semibold text-slate-700"
                          >
                            Application Status
                          </label>
                          <select
                            id="adminEditStatus"
                            value={editStatus}
                            onChange={(e) => setEditStatus(e.target.value as ApplicationStatus)}
                            className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs"
                          >
                            {APPLICATION_STATUSES.map((s) => (
                              <option key={s} value={s}>
                                {s}
                              </option>
                            ))}
                          </select>
                        </div>

                        <div>
                          <label
                            htmlFor="adminPublicRemarks"
                            className="block text-xs font-semibold text-slate-700"
                          >
                            Public Tracker Remarks (Visible to Parent — No PII)
                          </label>
                          <input
                            id="adminPublicRemarks"
                            type="text"
                            maxLength={300}
                            value={editPublicRemarks}
                            onChange={(e) => setEditPublicRemarks(e.target.value)}
                            placeholder="e.g., Please bring transfer certificate to office."
                            className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-xs"
                          />
                        </div>

                        <div>
                          <label
                            htmlFor="adminInternalNote"
                            className="block text-xs font-semibold text-slate-700"
                          >
                            Internal Staff Note (Private)
                          </label>
                          <textarea
                            id="adminInternalNote"
                            rows={2}
                            maxLength={500}
                            value={editAdminNote}
                            onChange={(e) => setEditAdminNote(e.target.value)}
                            className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-xs"
                          />
                        </div>

                        <button
                          type="submit"
                          disabled={savingAction}
                          className="w-full rounded-lg bg-[#1B365D] px-4 py-2.5 text-xs font-semibold text-white hover:opacity-90 disabled:opacity-50"
                        >
                          {savingAction ? 'Updating…' : 'Update Application Status'}
                        </button>
                      </form>
                    </div>
                  ) : (
                    <div className="py-12 text-center text-sm text-slate-500">
                      Select an application from the list to inspect details and update status.
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* TAB 2: AUTOMATIC SEASONAL THEME ENGINE */}
            {activeTab === 'seasonal' && (
              <div className="rounded-2xl border border-slate-200 bg-white p-6">
                <div className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-200 pb-5">
                  <div>
                    <h2 className="font-display text-2xl font-semibold text-slate-900">
                      Automatic Seasonal Theme Engine (Asia/Kolkata)
                    </h2>
                    <p className="mt-1 text-xs text-slate-600">
                      Themes activate automatically at midnight IST 11 calendar days before each
                      occasion. Current IST date:{' '}
                      <span className="font-mono font-semibold tabular-nums">
                        {istNow.year}-{String(istNow.month).padStart(2, '0')}-
                        {String(istNow.day).padStart(2, '0')}
                      </span>
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-3">
                    <select
                      aria-label="Manual seasonal override"
                      value={seasonalDraft.manualOverrideId ?? 'auto'}
                      onChange={(e) =>
                        setSeasonalDraft((prev) => ({
                          ...prev,
                          manualOverrideId:
                            e.target.value === 'auto'
                              ? null
                              : (e.target.value as SeasonalThemeId),
                        }))
                      }
                      className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs"
                    >
                      <option value="auto">Automatic IST Schedule</option>
                      <option value="default">Force Default School Theme</option>
                      {seasonalDraft.events.map((ev) => (
                        <option key={ev.id} value={ev.id}>
                          Override: {ev.name}
                        </option>
                      ))}
                    </select>

                    <button
                      type="button"
                      disabled={savingAction}
                      onClick={() => void handleSaveSeasonal()}
                      className="rounded-lg bg-[#1B365D] px-4 py-2 text-xs font-semibold text-white hover:opacity-90 disabled:opacity-50"
                    >
                      {savingAction ? 'Saving…' : 'Save Seasonal Rules'}
                    </button>
                  </div>
                </div>

                <div className="mt-5 overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead>
                      <tr className="border-b border-slate-200 text-slate-500">
                        <th className="py-2.5 pr-4 font-semibold">Occasion</th>
                        <th className="py-2.5 pr-4 font-semibold">Month / Day</th>
                        <th className="py-2.5 pr-4 font-semibold">Auto-Activates</th>
                        <th className="py-2.5 pr-4 font-semibold">Priority</th>
                        <th className="py-2.5 pr-4 font-semibold">Enabled</th>
                        <th className="py-2.5 font-semibold">Live Preview</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {seasonalDraft.events.map((ev) => (
                        <tr key={ev.id}>
                          <td className="py-3 pr-4 font-semibold text-slate-900">
                            {ev.name}
                            {ev.variableDate && (
                              <span className="ml-2 text-[11px] font-normal text-slate-400">
                                (Annual Date)
                              </span>
                            )}
                          </td>
                          <td className="py-3 pr-4">
                            <div className="flex items-center gap-1.5">
                              <input
                                type="number"
                                min={1}
                                max={12}
                                aria-label={`${ev.name} month`}
                                value={ev.month}
                                onChange={(e) =>
                                  updateEventField(ev.id, 'month', Number(e.target.value) || 1)
                                }
                                className="w-14 rounded border border-slate-300 px-2 py-1 font-mono tabular-nums"
                              />
                              <span>/</span>
                              <input
                                type="number"
                                min={1}
                                max={31}
                                aria-label={`${ev.name} day`}
                                value={ev.day}
                                onChange={(e) =>
                                  updateEventField(ev.id, 'day', Number(e.target.value) || 1)
                                }
                                className="w-14 rounded border border-slate-300 px-2 py-1 font-mono tabular-nums"
                              />
                            </div>
                          </td>
                          <td className="py-3 pr-4 font-mono text-slate-600 tabular-nums">
                            {getActivationDatePreview(ev, istNow.year)} ({ev.daysBefore}d prior)
                          </td>
                          <td className="py-3 pr-4">
                            <input
                              type="number"
                              min={1}
                              max={100}
                              aria-label={`${ev.name} priority`}
                              value={ev.priority}
                              onChange={(e) =>
                                updateEventField(ev.id, 'priority', Number(e.target.value) || 50)
                              }
                              className="w-16 rounded border border-slate-300 px-2 py-1 font-mono tabular-nums"
                            />
                          </td>
                          <td className="py-3 pr-4">
                            <input
                              type="checkbox"
                              aria-label={`Enable ${ev.name}`}
                              checked={ev.enabled}
                              onChange={(e) => updateEventField(ev.id, 'enabled', e.target.checked)}
                              className="h-4 w-4 rounded border-slate-300"
                            />
                          </td>
                          <td className="py-3">
                            <button
                              type="button"
                              onClick={() => {
                                onPreviewSeasonalTheme(ev.id);
                                onBackToSite();
                              }}
                              className="inline-flex items-center gap-1 rounded border border-slate-300 px-2.5 py-1 font-medium text-slate-700 hover:bg-slate-100"
                            >
                              <Eye className="h-3.5 w-3.5" aria-hidden="true" />
                              Preview
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}

            {/* TAB 3: SCHOOL PROFILE & CONTACT DETAILS */}
            {activeTab === 'school' && (
              <form
                onSubmit={handleSaveSchool}
                className="space-y-6 rounded-2xl border border-slate-200 bg-white p-6"
              >
                <div className="flex items-center justify-between border-b border-slate-200 pb-4">
                  <div>
                    <h2 className="font-display text-2xl font-semibold text-slate-900">
                      School Profile & Contact Information
                    </h2>
                    <p className="mt-1 text-xs text-slate-500">
                      Centralized school name, About fields, and verified office contact details.
                    </p>
                  </div>
                  <button
                    type="submit"
                    disabled={savingAction}
                    className="rounded-lg bg-[#1B365D] px-5 py-2.5 text-xs font-semibold text-white hover:opacity-90 disabled:opacity-50"
                  >
                    {savingAction ? 'Saving…' : 'Save School Info'}
                  </button>
                </div>

                <div className="grid gap-5 sm:grid-cols-2">
                  <div className="sm:col-span-2">
                    <label className="block text-xs font-semibold text-slate-700">
                      Official School Name (Central Config)
                    </label>
                    <input
                      type="text"
                      value={schoolDraft.officialName}
                      onChange={(e) =>
                        setSchoolDraft({ ...schoolDraft, officialName: e.target.value })
                      }
                      className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700">
                      Office Phone
                    </label>
                    <input
                      type="text"
                      value={schoolDraft.contact.phone}
                      onChange={(e) =>
                        setSchoolDraft({
                          ...schoolDraft,
                          contact: { ...schoolDraft.contact, phone: e.target.value },
                        })
                      }
                      className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700">
                      Official Email
                    </label>
                    <input
                      type="text"
                      value={schoolDraft.contact.email}
                      onChange={(e) =>
                        setSchoolDraft({
                          ...schoolDraft,
                          contact: { ...schoolDraft.contact, email: e.target.value },
                        })
                      }
                      className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <label className="block text-xs font-semibold text-slate-700">
                      School Introduction
                    </label>
                    <textarea
                      rows={3}
                      value={schoolDraft.about.introduction}
                      onChange={(e) =>
                        setSchoolDraft({
                          ...schoolDraft,
                          about: { ...schoolDraft.about, introduction: e.target.value },
                        })
                      }
                      className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700">Mission</label>
                    <textarea
                      rows={3}
                      value={schoolDraft.about.mission}
                      onChange={(e) =>
                        setSchoolDraft({
                          ...schoolDraft,
                          about: { ...schoolDraft.about, mission: e.target.value },
                        })
                      }
                      className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700">Vision</label>
                    <textarea
                      rows={3}
                      value={schoolDraft.about.vision}
                      onChange={(e) =>
                        setSchoolDraft({
                          ...schoolDraft,
                          about: { ...schoolDraft.about, vision: e.target.value },
                        })
                      }
                      className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                    />
                  </div>
                </div>
              </form>
            )}

            {/* TAB 4: ANNOUNCEMENTS & GALLERY */}
            {activeTab === 'content' && (
              <div className="grid gap-6 lg:grid-cols-2">
                <div className="rounded-2xl border border-slate-200 bg-white p-6">
                  <h3 className="font-display text-xl font-semibold text-slate-900">
                    Publish Announcement
                  </h3>
                  <form onSubmit={handleAddAnnouncement} className="mt-4 space-y-3">
                    <input
                      type="text"
                      required
                      maxLength={140}
                      value={newAnnTitle}
                      onChange={(e) => setNewAnnTitle(e.target.value)}
                      placeholder="Notice heading"
                      className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs"
                    />
                    <select
                      value={newAnnCategory}
                      onChange={(e) =>
                        setNewAnnCategory(e.target.value as AnnouncementRecord['category'])
                      }
                      className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs"
                    >
                      <option value="Admissions">Admissions</option>
                      <option value="Academic">Academic</option>
                      <option value="Event">Event</option>
                      <option value="General">General</option>
                    </select>
                    <textarea
                      rows={3}
                      required
                      maxLength={800}
                      value={newAnnBody}
                      onChange={(e) => setNewAnnBody(e.target.value)}
                      placeholder="Official announcement details…"
                      className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs"
                    />
                    <button
                      type="submit"
                      disabled={savingAction}
                      className="inline-flex items-center gap-1.5 rounded-lg bg-[#1B365D] px-4 py-2 text-xs font-semibold text-white hover:opacity-90"
                    >
                      <Plus className="h-3.5 w-3.5" />
                      Publish Notice
                    </button>
                  </form>

                  <div className="mt-6 space-y-3 border-t border-slate-100 pt-4">
                    {announcements.map((a) => (
                      <div
                        key={a.id}
                        className="flex items-start justify-between gap-3 rounded-lg border border-slate-200 p-3 text-xs"
                      >
                        <div>
                          <p className="font-semibold text-slate-900">{a.title}</p>
                          <p className="mt-1 text-slate-600">{a.body}</p>
                        </div>
                        {a.id.startsWith('ann-') && (
                          <button
                            type="button"
                            aria-label={`Delete ${a.title}`}
                            onClick={async () => {
                              await deleteAnnouncementAdmin(a.id);
                              await onRefreshPublicData();
                            }}
                            className="text-red-600 hover:text-red-800"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        )}
                      </div>
                    ))}
                  </div>
                </div>

                <div className="rounded-2xl border border-slate-200 bg-white p-6">
                  <div className="flex items-center gap-2">
                    <ImageIcon className="h-5 w-5 text-slate-600" aria-hidden="true" />
                    <h3 className="font-display text-xl font-semibold text-slate-900">
                      Manage Gallery Photos
                    </h3>
                  </div>
                  <form onSubmit={handleAddGallery} className="mt-4 space-y-3">
                    <input
                      type="text"
                      required
                      maxLength={120}
                      value={newGalTitle}
                      onChange={(e) => setNewGalTitle(e.target.value)}
                      placeholder="Photo title"
                      className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs"
                    />
                    <select
                      value={newGalCategory}
                      onChange={(e) =>
                        setNewGalCategory(e.target.value as GalleryItemRecord['category'])
                      }
                      className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs"
                    >
                      <option value="Campus">Campus</option>
                      <option value="Events">Events</option>
                      <option value="Activities">Activities</option>
                      <option value="Classrooms">Classrooms</option>
                      <option value="Facilities">Facilities</option>
                    </select>
                    <input
                      type="text"
                      required
                      maxLength={500}
                      value={newGalUrl}
                      onChange={(e) => setNewGalUrl(e.target.value)}
                      placeholder="Image URL or /assets/... path"
                      className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs"
                    />
                    <input
                      type="text"
                      maxLength={300}
                      value={newGalCaption}
                      onChange={(e) => setNewGalCaption(e.target.value)}
                      placeholder="Caption"
                      className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs"
                    />
                    <button
                      type="submit"
                      disabled={savingAction}
                      className="inline-flex items-center gap-1.5 rounded-lg bg-[#1B365D] px-4 py-2 text-xs font-semibold text-white hover:opacity-90"
                    >
                      <Plus className="h-3.5 w-3.5" />
                      Add Gallery Photo
                    </button>
                  </form>

                  <div className="mt-6 space-y-2.5 border-t border-slate-100 pt-4">
                    {galleryItems.map((g) => (
                      <div
                        key={g.id}
                        className="flex items-center justify-between gap-3 rounded-lg border border-slate-200 px-3 py-2 text-xs"
                      >
                        <div>
                          <p className="font-semibold text-slate-900">{g.title}</p>
                          <p className="text-slate-500">{g.category}</p>
                        </div>
                        {g.id.startsWith('gal-') && (
                          <button
                            type="button"
                            aria-label={`Remove ${g.title}`}
                            onClick={async () => {
                              await deleteGalleryItemAdmin(g.id);
                              await onRefreshPublicData();
                            }}
                            className="text-red-600 hover:text-red-800"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            )}

            {/* TAB 5: COFFEE ROASTERY WAITLIST SIGNUPS */}
            {activeTab === 'waitlist' && (
              <div className="rounded-2xl border border-slate-200 bg-white p-6">
                <h2 className="font-display text-2xl font-semibold text-slate-900">
                  Neighborhood Coffee Roastery Waitlist ({waitlist.length})
                </h2>
                {waitlist.length === 0 ? (
                  <p className="mt-4 text-sm text-slate-500">No waitlist signups recorded yet.</p>
                ) : (
                  <div className="mt-4 overflow-x-auto">
                    <table className="w-full text-left text-xs">
                      <thead>
                        <tr className="border-b border-slate-200 text-slate-500">
                          <th className="py-2 pr-4 font-semibold">Name</th>
                          <th className="py-2 pr-4 font-semibold">Email</th>
                          <th className="py-2 pr-4 font-semibold">Roast & Grind</th>
                          <th className="py-2 pr-4 font-semibold">Cadence</th>
                          <th className="py-2 font-semibold">Joined</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {waitlist.map((w) => (
                          <tr key={w.id}>
                            <td className="py-2.5 pr-4 font-semibold text-slate-900">
                              {w.fullName}
                            </td>
                            <td className="py-2.5 pr-4 text-slate-700">{w.email}</td>
                            <td className="py-2.5 pr-4 text-slate-600">
                              {w.roastPreference} · {w.grindPreference}
                            </td>
                            <td className="py-2.5 pr-4 text-slate-600">{w.cadence}</td>
                            <td className="py-2.5 text-slate-500">{w.createdAtLabel}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            )}

            {/* TAB 6: IMMUTABLE AUDIT LOG */}
            {activeTab === 'audit' && (
              <div className="rounded-2xl border border-slate-200 bg-white p-6">
                <h2 className="font-display text-2xl font-semibold text-slate-900">
                  Staff Audit Trail
                </h2>
                {auditLogs.length === 0 ? (
                  <p className="mt-4 text-sm text-slate-500">No administrative actions logged yet.</p>
                ) : (
                  <div className="mt-4 divide-y divide-slate-100 text-xs">
                    {auditLogs.map((log) => (
                      <div key={log.id} className="flex flex-wrap items-center justify-between gap-2 py-3">
                        <div>
                          <span className="font-mono font-semibold text-slate-900">
                            {log.action}
                          </span>
                          <span className="mx-2 text-slate-300">·</span>
                          <span className="text-slate-700">{log.summary}</span>
                        </div>
                        <div className="text-slate-500">
                          {log.actorEmail} · {log.createdAtLabel}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>
        )}
      </main>
    </div>
  );
}
