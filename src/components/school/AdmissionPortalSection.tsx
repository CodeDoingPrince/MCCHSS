import { useEffect, useMemo, useState, type FormEvent } from 'react';
import {
  ArrowRight,
  CheckCircle2,
  ClipboardCheck,
  Copy,
  FileSearch,
  Save,
  ShieldCheck,
  X,
} from 'lucide-react';
import {
  ADMISSION_CLASSES,
  CLASS_ADMISSION_CARDS,
  type AdmissionClass,
  type ClassCardInfo,
} from '../../config/schoolConfig';
import {
  isValidReferenceNumber,
  validateAdmissionForm,
  type AdmissionFieldErrors,
  type AdmissionFormInput,
} from '../../utils/admissionValidation';
import {
  lookupAdmissionStatus,
  submitAdmissionApplication,
  type PublicStatusResult,
} from '../../utils/firestoreService';

const DRAFT_STORAGE_KEY = 'mcchss_admission_draft_v1';

interface AdmissionPortalSectionProps {
  accentColor: string;
  primaryColor: string;
  admissionHeading: string;
  admissionNote: string;
  onOpenPrivacy: () => void;
}

const EMPTY_FORM: AdmissionFormInput = {
  studentName: '',
  dateOfBirth: '',
  applyingClass: '',
  previousSchool: '',
  parentName: '',
  parentPhone: '',
  parentEmail: '',
  residentialAddress: '',
  additionalMessage: '',
  consentAccepted: false,
  honeypot: '',
};

function ClassEmblemSvg({ classNumber, accent }: { classNumber: string; accent: string }) {
  return (
    <svg
      viewBox="0 0 48 48"
      className="h-11 w-11 shrink-0"
      aria-hidden="true"
    >
      <rect x="2" y="2" width="44" height="44" rx="10" fill="#F1F5F9" stroke="#CBD5E1" strokeWidth="1.5" />
      <path d="M12 17L24 11L36 17L24 23L12 17Z" fill={accent} fillOpacity="0.16" stroke={accent} strokeWidth="1.6" strokeLinejoin="round" />
      <path d="M16 20V28.5C16 30.5 19.6 32 24 32C28.4 32 32 30.5 32 28.5V20" fill="none" stroke={accent} strokeWidth="1.6" strokeLinecap="round" />
      <text
        x="24"
        y="40.5"
        textAnchor="middle"
        fontSize="8.5"
        fontWeight="700"
        fill="#1E293B"
        fontFamily="JetBrains Mono, monospace"
      >
        {classNumber}
      </text>
    </svg>
  );
}

export function AdmissionPortalSection({
  accentColor,
  primaryColor,
  admissionHeading,
  admissionNote,
  onOpenPrivacy,
}: AdmissionPortalSectionProps) {
  const [selectedClassDetail, setSelectedClassDetail] = useState<ClassCardInfo | null>(null);
  const [form, setForm] = useState<AdmissionFormInput>(EMPTY_FORM);
  const [errors, setErrors] = useState<AdmissionFieldErrors>({});
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [submittedRef, setSubmittedRef] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [draftSavedNotice, setDraftSavedNotice] = useState<string | null>(null);

  // Tracker state
  const [trackInput, setTrackInput] = useState('');
  const [trackLoading, setTrackLoading] = useState(false);
  const [trackError, setTrackError] = useState<string | null>(null);
  const [trackResult, setTrackResult] = useState<PublicStatusResult | null>(null);
  const [trackNotFound, setTrackNotFound] = useState(false);

  // Restore saved draft if available
  useEffect(() => {
    try {
      const raw = window.localStorage.getItem(DRAFT_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as Partial<AdmissionFormInput>;
        setForm((prev) => ({
          ...prev,
          studentName: parsed.studentName ?? '',
          dateOfBirth: parsed.dateOfBirth ?? '',
          applyingClass: (parsed.applyingClass as AdmissionClass | '') ?? '',
          previousSchool: parsed.previousSchool ?? '',
          parentName: parsed.parentName ?? '',
          parentPhone: parsed.parentPhone ?? '',
          parentEmail: parsed.parentEmail ?? '',
          residentialAddress: parsed.residentialAddress ?? '',
          additionalMessage: parsed.additionalMessage ?? '',
          consentAccepted: Boolean(parsed.consentAccepted),
        }));
      }
    } catch {
      // Ignore storage parsing errors
    }
  }, []);

  // Compute completion percentage for progress indicator
  const completionPct = useMemo(() => {
    const checks = [
      form.studentName.trim().length >= 2,
      form.dateOfBirth.trim().length > 0,
      Boolean(form.applyingClass),
      form.previousSchool.trim().length >= 2,
      form.parentName.trim().length >= 2,
      form.parentPhone.trim().length >= 7,
      form.parentEmail.includes('@'),
      form.residentialAddress.trim().length >= 5,
      form.consentAccepted,
    ];
    return Math.round((checks.filter(Boolean).length / checks.length) * 100);
  }, [form]);

  const handleApplyForClass = (className: AdmissionClass) => {
    setForm((prev) => ({ ...prev, applyingClass: className }));
    setErrors((prev) => ({ ...prev, applyingClass: undefined }));
    setSelectedClassDetail(null);
    setSubmittedRef(null);
    const el = document.getElementById('online-admission-form');
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  const handleSaveDraft = () => {
    try {
      const { honeypot: _hp, ...safeDraft } = form;
      window.localStorage.setItem(DRAFT_STORAGE_KEY, JSON.stringify(safeDraft));
      setDraftSavedNotice('Draft saved on this device. You can continue anytime.');
      window.setTimeout(() => setDraftSavedNotice(null), 4000);
    } catch {
      setDraftSavedNotice('Unable to save draft in this browser session.');
    }
  };

  const handleFormSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setSubmitError(null);

    const validation = validateAdmissionForm(form);
    if (validation.isSpam) {
      setSubmitError('Submission could not be processed.');
      return;
    }
    if (!validation.valid) {
      setErrors(validation.errors);
      return;
    }

    setErrors({});
    setSubmitting(true);
    try {
      const { refNumber } = await submitAdmissionApplication(form);
      setSubmittedRef(refNumber);
      setTrackInput(refNumber);
      setForm(EMPTY_FORM);
      try {
        window.localStorage.removeItem(DRAFT_STORAGE_KEY);
      } catch {
        // ignore
      }
    } catch (err) {
      const message =
        err instanceof Error ? err.message : 'Unable to submit application right now.';
      setSubmitError(
        message.includes('permission') || message.includes('Missing')
          ? 'Unable to save application due to a validation or permission error. Please double-check all fields.'
          : 'Could not reach the admissions server. Please check your connection and try again.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleCopyRef = async () => {
    if (!submittedRef) return;
    try {
      await navigator.clipboard.writeText(submittedRef);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2500);
    } catch {
      // Clipboard fallback ignored
    }
  };

  const handleTrackLookup = async (e: FormEvent) => {
    e.preventDefault();
    setTrackError(null);
    setTrackResult(null);
    setTrackNotFound(false);

    const trimmed = trackInput.trim().toUpperCase();
    if (!isValidReferenceNumber(trimmed)) {
      setTrackError('Enter a valid reference number (example: MCCHSS-2026-AB34CD).');
      return;
    }

    setTrackLoading(true);
    try {
      const result = await lookupAdmissionStatus(trimmed);
      if (!result) {
        setTrackNotFound(true);
      } else {
        setTrackResult(result);
      }
    } catch {
      setTrackError('Unable to check status at the moment. Please try again.');
    } finally {
      setTrackLoading(false);
    }
  };

  return (
    <section id="admissions" className="border-b border-slate-200 bg-white py-20 sm:py-24">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        {/* Admissions Announcement Header */}
        <div className="max-w-3xl">
          <p className="text-xs font-semibold tracking-widest text-slate-500 uppercase">
            Admissions Portal · Classes 5 to 10
          </p>
          <h2 className="mt-2 font-display text-3xl font-semibold tracking-tight text-slate-900 sm:text-4xl">
            {admissionHeading}
          </h2>
          <p className="mt-4 text-base leading-relaxed text-slate-600">{admissionNote}</p>
        </div>

        {/* 6 Individual Class Cards */}
        <div className="mt-12 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {CLASS_ADMISSION_CARDS.map((card) => (
            <article
              key={card.className}
              className="group flex flex-col justify-between rounded-xl border border-slate-200 bg-slate-50/50 p-6 transition-all duration-200 hover:-translate-y-0.5 hover:border-slate-300 hover:bg-white hover:shadow-md"
            >
              <div>
                <div className="flex items-start justify-between gap-4">
                  <div>
                    <p className="text-xs font-medium text-slate-500">{card.stage}</p>
                    <h3 className="mt-1 font-display text-2xl font-semibold text-slate-900">
                      {card.className}
                    </h3>
                  </div>
                  <ClassEmblemSvg
                    classNumber={card.className.replace('Class ', '0').slice(-2)}
                    accent={primaryColor}
                  />
                </div>
                <p className="mt-4 text-sm leading-relaxed text-slate-600">{card.summary}</p>
                <div className="mt-4 border-t border-slate-200/80 pt-3 text-xs text-slate-500">
                  <span>Dates & Seats: {card.seatsPlaceholder}</span>
                </div>
              </div>

              <div className="mt-6 flex items-center gap-3">
                <button
                  type="button"
                  onClick={() => handleApplyForClass(card.className)}
                  style={{ backgroundColor: primaryColor }}
                  className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg px-4 py-2.5 text-xs font-semibold text-white whitespace-nowrap transition-opacity hover:opacity-90"
                >
                  Apply Now
                  <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
                <button
                  type="button"
                  onClick={() => setSelectedClassDetail(card)}
                  className="rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-xs font-semibold text-slate-700 whitespace-nowrap transition-colors hover:bg-slate-100"
                >
                  Learn More
                </button>
              </div>
            </article>
          ))}
        </div>

        {/* Online Admission Application & Status Tracking Split */}
        <div
          id="online-admission-form"
          className="mt-16 grid gap-10 lg:grid-cols-12 lg:items-start"
        >
          {/* Online Admission Form (8 cols) */}
          <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8 lg:col-span-8">
            <div className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-200 pb-6">
              <div>
                <h3 className="font-display text-2xl font-semibold text-slate-900">
                  Online Admission Inquiry Form
                </h3>
                <p className="mt-1 text-sm text-slate-600">
                  Classes 5 to 10 · Submitting an inquiry registers your interest and generates a
                  tracking reference; it does not automatically confirm admission.
                </p>
              </div>
              <div className="text-right">
                <span className="font-mono text-xs font-semibold text-slate-700 tabular-nums">
                  {completionPct}% Complete
                </span>
                <div className="mt-1.5 h-1.5 w-32 overflow-hidden rounded-full bg-slate-100">
                  <div
                    className="h-full rounded-full transition-all duration-300"
                    style={{ width: `${completionPct}%`, backgroundColor: accentColor }}
                  />
                </div>
              </div>
            </div>

            {submittedRef ? (
              <div
                role="status"
                aria-live="polite"
                className="mt-6 rounded-xl border border-emerald-200 bg-emerald-50/70 p-6"
              >
                <div className="flex items-start gap-3">
                  <CheckCircle2 className="mt-0.5 h-6 w-6 shrink-0 text-emerald-700" aria-hidden="true" />
                  <div className="flex-1">
                    <h4 className="font-display text-xl font-semibold text-emerald-950">
                      Admission Inquiry Submitted
                    </h4>
                    <p className="mt-1.5 text-sm leading-relaxed text-emerald-900">
                      Your inquiry has been securely recorded for review by the MCCHSS Admissions
                      Office. Please save your Reference Number below to check application status.
                    </p>
                    <div className="mt-4 flex flex-wrap items-center gap-3">
                      <code
                        data-testid="submitted-ref-number"
                        className="rounded-lg border border-emerald-300 bg-white px-4 py-2 font-mono text-base font-semibold tracking-wider text-slate-900 tabular-nums"
                      >
                        {submittedRef}
                      </code>
                      <button
                        type="button"
                        onClick={handleCopyRef}
                        className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-300 bg-white px-3.5 py-2 text-xs font-semibold text-emerald-900 transition-colors hover:bg-emerald-100"
                      >
                        {copied ? (
                          <>
                            <ClipboardCheck className="h-4 w-4" aria-hidden="true" />
                            Copied
                          </>
                        ) : (
                          <>
                            <Copy className="h-4 w-4" aria-hidden="true" />
                            Copy Reference
                          </>
                        )}
                      </button>
                      <button
                        type="button"
                        onClick={() => setSubmittedRef(null)}
                        className="text-xs font-semibold text-emerald-800 underline underline-offset-4 hover:text-emerald-950"
                      >
                        Submit another inquiry
                      </button>
                    </div>
                    <p className="mt-4 text-xs text-emerald-800">
                      Note: Submitting an inquiry does not automatically guarantee admission.
                      Verification of transfer certificates and official eligibility is performed by
                      the school office.
                    </p>
                  </div>
                </div>
              </div>
            ) : (
              <form onSubmit={handleFormSubmit} noValidate className="mt-6 space-y-5">
                {/* Spam honeypot (hidden from human users) */}
                <div className="hidden" aria-hidden="true">
                  <label htmlFor="website-field">Leave empty</label>
                  <input
                    id="website-field"
                    type="text"
                    tabIndex={-1}
                    autoComplete="off"
                    value={form.honeypot ?? ''}
                    onChange={(e) => setForm({ ...form, honeypot: e.target.value })}
                  />
                </div>

                {submitError && (
                  <div
                    role="alert"
                    className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800"
                  >
                    {submitError}
                  </div>
                )}

                <div className="grid gap-5 sm:grid-cols-2">
                  <div>
                    <label
                      htmlFor="studentName"
                      className="block text-xs font-semibold text-slate-700"
                    >
                      Student’s Full Name *
                    </label>
                    <input
                      id="studentName"
                      type="text"
                      required
                      maxLength={120}
                      value={form.studentName}
                      onChange={(e) => {
                        setForm({ ...form, studentName: e.target.value });
                        setErrors((prev) => ({ ...prev, studentName: undefined }));
                      }}
                      placeholder="Full legal name"
                      className="mt-1.5 w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm text-slate-900 focus:border-slate-900 focus:outline-none"
                    />
                    {errors.studentName && (
                      <p className="mt-1 text-xs text-red-700">{errors.studentName}</p>
                    )}
                  </div>

                  <div>
                    <label
                      htmlFor="dateOfBirth"
                      className="block text-xs font-semibold text-slate-700"
                    >
                      Date of Birth *
                    </label>
                    <input
                      id="dateOfBirth"
                      type="date"
                      required
                      value={form.dateOfBirth}
                      onChange={(e) => {
                        setForm({ ...form, dateOfBirth: e.target.value });
                        setErrors((prev) => ({ ...prev, dateOfBirth: undefined }));
                      }}
                      className="mt-1.5 w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm text-slate-900 focus:border-slate-900 focus:outline-none"
                    />
                    {errors.dateOfBirth && (
                      <p className="mt-1 text-xs text-red-700">{errors.dateOfBirth}</p>
                    )}
                  </div>

                  <div>
                    <label
                      htmlFor="applyingClass"
                      className="block text-xs font-semibold text-slate-700"
                    >
                      Applying for Class *
                    </label>
                    <select
                      id="applyingClass"
                      required
                      value={form.applyingClass}
                      onChange={(e) => {
                        setForm({ ...form, applyingClass: e.target.value as AdmissionClass | '' });
                        setErrors((prev) => ({ ...prev, applyingClass: undefined }));
                      }}
                      className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:border-slate-900 focus:outline-none"
                    >
                      <option value="">Select class (5–10)</option>
                      {ADMISSION_CLASSES.map((cls) => (
                        <option key={cls} value={cls}>
                          {cls}
                        </option>
                      ))}
                    </select>
                    {errors.applyingClass && (
                      <p className="mt-1 text-xs text-red-700">{errors.applyingClass}</p>
                    )}
                  </div>

                  <div>
                    <label
                      htmlFor="previousSchool"
                      className="block text-xs font-semibold text-slate-700"
                    >
                      Previous School Name *
                    </label>
                    <input
                      id="previousSchool"
                      type="text"
                      required
                      maxLength={160}
                      value={form.previousSchool}
                      onChange={(e) => {
                        setForm({ ...form, previousSchool: e.target.value });
                        setErrors((prev) => ({ ...prev, previousSchool: undefined }));
                      }}
                      placeholder="Current or previous school"
                      className="mt-1.5 w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm text-slate-900 focus:border-slate-900 focus:outline-none"
                    />
                    {errors.previousSchool && (
                      <p className="mt-1 text-xs text-red-700">{errors.previousSchool}</p>
                    )}
                  </div>

                  <div>
                    <label
                      htmlFor="parentName"
                      className="block text-xs font-semibold text-slate-700"
                    >
                      Parent / Guardian Name *
                    </label>
                    <input
                      id="parentName"
                      type="text"
                      required
                      maxLength={120}
                      value={form.parentName}
                      onChange={(e) => {
                        setForm({ ...form, parentName: e.target.value });
                        setErrors((prev) => ({ ...prev, parentName: undefined }));
                      }}
                      placeholder="Parent or legal guardian"
                      className="mt-1.5 w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm text-slate-900 focus:border-slate-900 focus:outline-none"
                    />
                    {errors.parentName && (
                      <p className="mt-1 text-xs text-red-700">{errors.parentName}</p>
                    )}
                  </div>

                  <div>
                    <label
                      htmlFor="parentPhone"
                      className="block text-xs font-semibold text-slate-700"
                    >
                      Parent / Guardian Phone *
                    </label>
                    <input
                      id="parentPhone"
                      type="tel"
                      required
                      maxLength={24}
                      value={form.parentPhone}
                      onChange={(e) => {
                        setForm({ ...form, parentPhone: e.target.value });
                        setErrors((prev) => ({ ...prev, parentPhone: undefined }));
                      }}
                      placeholder="+91 98470 00000"
                      className="mt-1.5 w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm text-slate-900 focus:border-slate-900 focus:outline-none"
                    />
                    {errors.parentPhone && (
                      <p className="mt-1 text-xs text-red-700">{errors.parentPhone}</p>
                    )}
                  </div>

                  <div className="sm:col-span-2">
                    <label
                      htmlFor="parentEmail"
                      className="block text-xs font-semibold text-slate-700"
                    >
                      Parent / Guardian Email *
                    </label>
                    <input
                      id="parentEmail"
                      type="email"
                      required
                      maxLength={160}
                      value={form.parentEmail}
                      onChange={(e) => {
                        setForm({ ...form, parentEmail: e.target.value });
                        setErrors((prev) => ({ ...prev, parentEmail: undefined }));
                      }}
                      placeholder="parent@example.com"
                      className="mt-1.5 w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm text-slate-900 focus:border-slate-900 focus:outline-none"
                    />
                    {errors.parentEmail && (
                      <p className="mt-1 text-xs text-red-700">{errors.parentEmail}</p>
                    )}
                  </div>

                  <div className="sm:col-span-2">
                    <label
                      htmlFor="residentialAddress"
                      className="block text-xs font-semibold text-slate-700"
                    >
                      Residential Address *
                    </label>
                    <textarea
                      id="residentialAddress"
                      rows={2}
                      required
                      maxLength={400}
                      value={form.residentialAddress}
                      onChange={(e) => {
                        setForm({ ...form, residentialAddress: e.target.value });
                        setErrors((prev) => ({ ...prev, residentialAddress: undefined }));
                      }}
                      placeholder="House name/number, street, locality, city, PIN code"
                      className="mt-1.5 w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm text-slate-900 focus:border-slate-900 focus:outline-none"
                    />
                    {errors.residentialAddress && (
                      <p className="mt-1 text-xs text-red-700">{errors.residentialAddress}</p>
                    )}
                  </div>

                  <div className="sm:col-span-2">
                    <label
                      htmlFor="additionalMessage"
                      className="block text-xs font-semibold text-slate-700"
                    >
                      Additional Message (Optional)
                    </label>
                    <textarea
                      id="additionalMessage"
                      rows={2}
                      maxLength={800}
                      value={form.additionalMessage}
                      onChange={(e) => {
                        setForm({ ...form, additionalMessage: e.target.value });
                        setErrors((prev) => ({ ...prev, additionalMessage: undefined }));
                      }}
                      placeholder="Questions for the admissions office or student support notes"
                      className="mt-1.5 w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm text-slate-900 focus:border-slate-900 focus:outline-none"
                    />
                  </div>
                </div>

                {/* Consent & Privacy Box */}
                <div className="rounded-xl border border-slate-200 bg-slate-50 p-4">
                  <label className="flex cursor-pointer items-start gap-3">
                    <input
                      id="consentAccepted"
                      type="checkbox"
                      checked={form.consentAccepted}
                      onChange={(e) => {
                        setForm({ ...form, consentAccepted: e.target.checked });
                        setErrors((prev) => ({ ...prev, consentAccepted: undefined }));
                      }}
                      className="mt-1 h-4 w-4 rounded border-slate-300 text-slate-900"
                    />
                    <span className="text-xs leading-relaxed text-slate-700">
                      I am the parent or legal guardian of the student named above. I consent to
                      MCCHSS storing this inquiry solely for admission review, and I understand that
                      submitting this inquiry does not automatically confirm admission.{' '}
                      <button
                        type="button"
                        onClick={onOpenPrivacy}
                        className="font-semibold text-slate-900 underline underline-offset-2"
                      >
                        Read Privacy & Data Retention Policy
                      </button>
                      .
                    </span>
                  </label>
                  {errors.consentAccepted && (
                    <p className="mt-2 text-xs text-red-700">{errors.consentAccepted}</p>
                  )}
                </div>

                <div className="flex flex-wrap items-center justify-between gap-4 pt-2">
                  <button
                    type="button"
                    onClick={handleSaveDraft}
                    className="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-xs font-semibold text-slate-700 transition-colors hover:bg-slate-50"
                  >
                    <Save className="h-4 w-4" aria-hidden="true" />
                    Save & Continue Later
                  </button>

                  <button
                    type="submit"
                    disabled={submitting}
                    style={{ backgroundColor: primaryColor }}
                    className="inline-flex items-center gap-2 rounded-lg px-6 py-3 text-sm font-semibold text-white transition-opacity hover:opacity-90 disabled:opacity-50"
                  >
                    {submitting ? 'Submitting Inquiry…' : 'Submit Admission Inquiry'}
                    <ArrowRight className="h-4 w-4" aria-hidden="true" />
                  </button>
                </div>

                {draftSavedNotice && (
                  <p className="text-xs font-medium text-emerald-700">{draftSavedNotice}</p>
                )}
              </form>
            )}
          </div>

          {/* Application Status Tracker (4 cols) */}
          <aside
            id="track-application"
            className="rounded-2xl border border-slate-200 bg-slate-50 p-6 sm:p-7 lg:col-span-4"
          >
            <div className="flex items-center gap-2.5 text-slate-900">
              <FileSearch className="h-5 w-5" style={{ color: primaryColor }} aria-hidden="true" />
              <h3 className="font-display text-xl font-semibold">Track Application Status</h3>
            </div>
            <p className="mt-2 text-xs leading-relaxed text-slate-600">
              Enter your Reference Number to check inquiry progress. For student privacy, personal
              details are never shown publicly.
            </p>

            <form onSubmit={handleTrackLookup} className="mt-5 space-y-3">
              <div>
                <label htmlFor="trackRefInput" className="block text-xs font-semibold text-slate-700">
                  Reference Number
                </label>
                <input
                  id="trackRefInput"
                  type="text"
                  value={trackInput}
                  onChange={(e) => {
                    setTrackInput(e.target.value);
                    setTrackError(null);
                    setTrackNotFound(false);
                  }}
                  placeholder="MCCHSS-2026-XXXXXX"
                  className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 font-mono text-sm uppercase text-slate-900 focus:border-slate-900 focus:outline-none"
                />
              </div>
              <button
                type="submit"
                disabled={trackLoading}
                className="w-full rounded-lg bg-slate-900 px-4 py-2.5 text-xs font-semibold text-white transition-colors hover:bg-slate-800 disabled:opacity-50"
              >
                {trackLoading ? 'Checking Status…' : 'Check Status'}
              </button>
            </form>

            {trackError && (
              <p role="alert" className="mt-3 text-xs font-medium text-red-700">
                {trackError}
              </p>
            )}

            {trackNotFound && (
              <div className="mt-4 rounded-lg border border-amber-200 bg-amber-50 p-3.5 text-xs text-amber-900">
                No inquiry matched that reference number. Please verify the exact code from your
                confirmation screen.
              </div>
            )}

            {trackResult && (
              <div
                data-testid="tracker-result"
                className="mt-5 rounded-xl border border-slate-200 bg-white p-4"
              >
                <div className="flex items-center justify-between gap-2 border-b border-slate-100 pb-3">
                  <span className="font-mono text-xs font-semibold text-slate-900">
                    {trackResult.refNumber}
                  </span>
                  <span className="text-xs font-medium text-slate-500">
                    {trackResult.applyingClass}
                  </span>
                </div>
                <div className="mt-3">
                  <p className="text-[11px] font-medium text-slate-500">Current Status</p>
                  <p className="mt-0.5 text-base font-semibold text-slate-900">
                    {trackResult.status}
                  </p>
                </div>
                {trackResult.publicRemarks && (
                  <div className="mt-3 border-t border-slate-100 pt-3">
                    <p className="text-[11px] font-medium text-slate-500">Office Remarks</p>
                    <p className="mt-0.5 text-xs leading-relaxed text-slate-700">
                      {trackResult.publicRemarks}
                    </p>
                  </div>
                )}
                <p className="mt-3 text-[11px] text-slate-400">
                  Last updated: {trackResult.updatedAtLabel}
                </p>
              </div>
            )}

            <div className="mt-6 border-t border-slate-200 pt-5">
              <div className="flex items-start gap-2.5 text-xs text-slate-600">
                <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-emerald-700" aria-hidden="true" />
                <p className="leading-relaxed">
                  Student inquiries are protected by role-based access controls. Only verified
                  MCCHSS staff can review records or update statuses.
                </p>
              </div>
            </div>
          </aside>
        </div>
      </div>

      {/* Learn More Class Detail Modal */}
      {selectedClassDetail && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="class-detail-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4"
          onClick={() => setSelectedClassDetail(null)}
        >
          <div
            className="w-full max-w-lg rounded-2xl bg-white p-6 shadow-2xl sm:p-8"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-4">
              <div>
                <p className="text-xs font-semibold text-slate-500">{selectedClassDetail.stage}</p>
                <h3
                  id="class-detail-title"
                  className="mt-1 font-display text-2xl font-semibold text-slate-900"
                >
                  {selectedClassDetail.className} Admissions
                </h3>
              </div>
              <button
                type="button"
                aria-label="Close class details"
                onClick={() => setSelectedClassDetail(null)}
                className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-900"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <p className="mt-4 text-sm leading-relaxed text-slate-600">
              {selectedClassDetail.summary}
            </p>

            <div className="mt-5">
              <h4 className="text-xs font-semibold tracking-wide text-slate-500 uppercase">
                Key Focus Areas (Subject to Official Verification)
              </h4>
              <ul className="mt-2.5 space-y-1.5 text-sm text-slate-700">
                {selectedClassDetail.focusAreas.map((area) => (
                  <li key={area} className="flex items-center gap-2">
                    <span className="text-slate-400">·</span>
                    <span>{area}</span>
                  </li>
                ))}
              </ul>
            </div>

            <div className="mt-5 rounded-xl border border-slate-200 bg-slate-50 p-4 text-xs leading-relaxed text-slate-600">
              <p className="font-semibold text-slate-800">Admissions Office Notice</p>
              <p className="mt-1">{selectedClassDetail.admissionNote}</p>
              <p className="mt-1.5">
                Schedule: {selectedClassDetail.schedulePlaceholder} · Seats:{' '}
                {selectedClassDetail.seatsPlaceholder}
              </p>
            </div>

            <div className="mt-6 flex items-center justify-end gap-3">
              <button
                type="button"
                onClick={() => setSelectedClassDetail(null)}
                className="rounded-lg border border-slate-300 px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
              >
                Close
              </button>
              <button
                type="button"
                onClick={() => handleApplyForClass(selectedClassDetail.className)}
                style={{ backgroundColor: primaryColor }}
                className="rounded-lg px-5 py-2 text-xs font-semibold text-white hover:opacity-90"
              >
                Apply for {selectedClassDetail.className}
              </button>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
