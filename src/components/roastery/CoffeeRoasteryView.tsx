import { useState, type FormEvent } from 'react';
import { ArrowLeft, ArrowRight, CheckCircle2 } from 'lucide-react';
import {
  validateRoasteryWaitlist,
  type RoasteryWaitlistInput,
} from '../../utils/admissionValidation';
import { submitRoasteryWaitlist } from '../../utils/firestoreService';

interface CoffeeRoasteryViewProps {
  onBack: () => void;
}

const ROASTERY_IMAGES = {
  hero: '/src/assets/images/roastery_hero_pour_1797092360553.jpg',
  beans: '/src/assets/images/roastery_beans_roast_1797092359966.jpg',
  morningCup: '/src/assets/images/roastery_morning_cup_1797092359525.jpg',
};

const EMPTY_WAITLIST: RoasteryWaitlistInput = {
  fullName: '',
  email: '',
  roastPreference: 'Light Filter',
  grindPreference: 'Whole Bean',
  cadence: 'Bi-Weekly',
  neighborhood: '',
};

export function CoffeeRoasteryView({ onBack }: CoffeeRoasteryViewProps) {
  const [form, setForm] = useState<RoasteryWaitlistInput>(EMPTY_WAITLIST);
  const [errors, setErrors] = useState<Partial<Record<keyof RoasteryWaitlistInput, string>>>({});
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [savedSignup, setSavedSignup] = useState<{
    id: string;
    fullName: string;
    cadence: string;
    roastPreference: string;
  } | null>(null);

  const handleWaitlistSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setSubmitError(null);
    const check = validateRoasteryWaitlist(form);
    if (!check.valid) {
      setErrors(check.errors);
      return;
    }

    setErrors({});
    setSubmitting(true);
    try {
      const { id } = await submitRoasteryWaitlist(form);
      setSavedSignup({
        id,
        fullName: form.fullName.trim(),
        cadence: form.cadence,
        roastPreference: form.roastPreference,
      });
      setForm(EMPTY_WAITLIST);
    } catch {
      setSubmitError('Could not save your waitlist signup right now. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#F7F4EE] text-[#1C1917]">
      {/* Calm 3-Zone Editorial Top Bar */}
      <header className="sticky top-0 z-30 border-b border-[#E5DEC9] bg-[#F7F4EE]/95 backdrop-blur-sm">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-8 px-4 sm:px-6 lg:px-8">
          <a
            href="#roastery-top"
            className="font-display text-lg font-semibold tracking-tight text-[#1C1917] whitespace-nowrap shrink-0"
          >
            Alder &amp; Ember
          </a>

          <nav aria-label="Roastery navigation" className="hidden items-center gap-7 md:flex">
            <a
              href="#craft"
              className="text-sm font-medium text-[#57534E] whitespace-nowrap hover:text-[#1C1917]"
            >
              Craft
            </a>
            <a
              href="#roasts"
              className="text-sm font-medium text-[#57534E] whitespace-nowrap hover:text-[#1C1917]"
            >
              First Harvest
            </a>
            <a
              href="#subscription"
              className="text-sm font-medium text-[#57534E] whitespace-nowrap hover:text-[#1C1917]"
            >
              Subscription
            </a>
            <a
              href="#waitlist"
              className="text-sm font-medium text-[#57534E] whitespace-nowrap hover:text-[#1C1917]"
            >
              Waitlist
            </a>
          </nav>

          <a
            href="#waitlist"
            className="rounded-lg bg-[#292524] px-4 py-2 text-xs font-semibold text-[#F7F4EE] whitespace-nowrap shrink-0 transition-colors hover:bg-[#44403C]"
          >
            Join Waitlist
          </a>
        </div>
      </header>

      <main id="roastery-top">
        {/* Hero Section with Custom Editorial Roastery Photography */}
        <section className="border-b border-[#E5DEC9] py-16 sm:py-24">
          <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
            <div className="max-w-3xl">
              <p className="text-xs font-medium text-[#78716C]">
                Neighborhood Micro-Roastery · Opening First Subscription Cohort
              </p>
              <h1 className="mt-4 font-display text-4xl font-medium leading-[1.1] tracking-tight text-[#1C1917] sm:text-5xl lg:text-6xl">
                Small-batch mornings, roasted two blocks from your kitchen.
              </h1>
              <p className="mt-6 max-w-2xl text-base leading-relaxed text-[#57534E] sm:text-lg">
                We roast seasonal single-origin lots every Tuesday morning on a cast-iron drum
                roaster and deliver resting bags by bicycle before Thursday sunrise.
              </p>
              <div className="mt-8 flex flex-wrap items-center gap-4">
                <a
                  href="#waitlist"
                  className="inline-flex items-center gap-2 rounded-lg bg-[#78350F] px-6 py-3.5 text-sm font-semibold text-[#FBF9F5] transition-opacity hover:opacity-90"
                >
                  Reserve a Cohort Spot
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </a>
                <a
                  href="#roasts"
                  className="text-sm font-medium text-[#44403C] underline underline-offset-4 hover:text-[#1C1917]"
                >
                  Explore launch roasts
                </a>
              </div>
            </div>

            <figure className="mt-12 overflow-hidden rounded-2xl border border-[#E5DEC9] bg-[#EBE6DF]">
              <img
                src={ROASTERY_IMAGES.hero}
                alt="Sunlit neighborhood coffee roastery pour-over counter and vintage cast-iron drum roaster"
                referrerPolicy="no-referrer"
                className="aspect-[16/9] w-full object-cover"
              />
              <figcaption className="flex flex-wrap items-center justify-between gap-2 px-5 py-3 text-xs text-[#57534E]">
                <span>Morning pour-over bar &amp; cast-iron drum roaster</span>
                <span>Roasted Tuesdays · Delivered Wednesdays &amp; Thursdays</span>
              </figcaption>
            </figure>
          </div>
        </section>

        {/* Craft & First Harvest Lots */}
        <section id="craft" className="border-b border-[#E5DEC9] py-20">
          <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
            <div id="roasts" className="grid gap-12 lg:grid-cols-12 lg:items-center">
              <div className="lg:col-span-6">
                <figure className="overflow-hidden rounded-2xl border border-[#E5DEC9] bg-[#EBE6DF]">
                  <img
                    src={ROASTERY_IMAGES.beans}
                    alt="Freshly roasted specialty coffee beans resting in a steel cooling tray"
                    loading="lazy"
                    referrerPolicy="no-referrer"
                    className="aspect-[4/3] w-full object-cover"
                  />
                </figure>
              </div>
              <div className="space-y-6 lg:col-span-6">
                <p className="text-xs font-medium text-[#78716C]">01. First Harvest Lineup</p>
                <h2 className="font-display text-3xl font-medium tracking-tight text-[#1C1917] sm:text-4xl">
                  Three steady roasts, rotated quietly with the seasons.
                </h2>
                <div className="divide-y divide-[#E5DEC9] border-y border-[#E5DEC9]">
                  {[
                    {
                      name: 'Wayanad Washed Lot',
                      meta: 'Light Filter · Jasmine · Clementine · Cane Sugar',
                      desc: 'Bright, clean morning pour-over harvested from shade-grown high-elevation slopes.',
                    },
                    {
                      name: 'Hearth House Espresso',
                      meta: 'Balanced Medium · Toasted Hazelnut · Dark Cocoa · Fig',
                      desc: 'Developed for velvety milk drinks and syrupy morning espresso without bitterness.',
                    },
                    {
                      name: 'Quiet Evening Decaf',
                      meta: 'Sugarcane Process · Warm Caramel · Roasted Almond',
                      desc: 'Naturally decaffeinated for late-afternoon reading without sacrificing sweetness.',
                    },
                  ].map((lot) => (
                    <div key={lot.name} className="py-5">
                      <h3 className="font-display text-xl font-medium text-[#1C1917]">{lot.name}</h3>
                      <p className="mt-1 text-xs font-medium text-[#78350F]">{lot.meta}</p>
                      <p className="mt-2 text-sm leading-relaxed text-[#57534E]">{lot.desc}</p>
                    </div>
                  ))}
                </div>
              </div>
            </div>

            {/* Subscription Cadence Preview */}
            <div
              id="subscription"
              className="mt-20 grid gap-12 lg:grid-cols-12 lg:items-center"
            >
              <div className="order-2 space-y-6 lg:order-1 lg:col-span-6">
                <p className="text-xs font-medium text-[#78716C]">02. Simple Cadence</p>
                <h2 className="font-display text-3xl font-medium tracking-tight text-[#1C1917] sm:text-4xl">
                  No confusing tiers. Just fresh 340g bags on your rhythm.
                </h2>
                <p className="text-sm leading-relaxed text-[#57534E]">
                  Founding neighbors lock in local bicycle delivery, compostable kraft bags, and
                  skip-anytime flexibility with a single text or click.
                </p>
                <dl className="grid gap-4 border-t border-[#E5DEC9] pt-6 sm:grid-cols-3">
                  <div>
                    <dt className="text-xs text-[#78716C]">Weekly</dt>
                    <dd className="mt-1 font-display text-xl font-semibold text-[#1C1917]">
                      1 Bag / Wk
                    </dd>
                    <p className="mt-1 text-xs text-[#57534E]">For daily dual-cup households</p>
                  </div>
                  <div>
                    <dt className="text-xs text-[#78716C]">Bi-Weekly</dt>
                    <dd className="mt-1 font-display text-xl font-semibold text-[#1C1917]">
                      2 Bags / Mo
                    </dd>
                    <p className="mt-1 text-xs text-[#57534E]">Our most popular quiet cadence</p>
                  </div>
                  <div>
                    <dt className="text-xs text-[#78716C]">Monthly</dt>
                    <dd className="mt-1 font-display text-xl font-semibold text-[#1C1917]">
                      1 Bag / Mo
                    </dd>
                    <p className="mt-1 text-xs text-[#57534E]">Weekend slow-brew ritual</p>
                  </div>
                </dl>
              </div>
              <div className="order-1 lg:order-2 lg:col-span-6">
                <figure className="overflow-hidden rounded-2xl border border-[#E5DEC9] bg-[#EBE6DF]">
                  <img
                    src={ROASTERY_IMAGES.morningCup}
                    alt="Stoneware espresso cup and unbleached kraft coffee pouch beside a sunlit window"
                    loading="lazy"
                    referrerPolicy="no-referrer"
                    className="aspect-[4/3] w-full object-cover"
                  />
                </figure>
              </div>
            </div>
          </div>
        </section>

        {/* Working Waitlist Form */}
        <section id="waitlist" className="py-20">
          <div className="mx-auto max-w-2xl px-4 sm:px-6 lg:px-8">
            <div className="rounded-2xl border border-[#DFD7C5] bg-[#FBF9F5] p-7 shadow-sm sm:p-10">
              <p className="text-xs font-medium text-[#78716C]">Founding Neighborhood Waitlist</p>
              <h2 className="mt-2 font-display text-3xl font-medium tracking-tight text-[#1C1917]">
                Save your place for our first Tuesday roast.
              </h2>
              <p className="mt-2.5 text-sm leading-relaxed text-[#57534E]">
                Tell us how you brew at home. We’ll write once—only when your neighborhood delivery
                route opens.
              </p>

              {savedSignup ? (
                <div
                  role="status"
                  data-testid="roastery-waitlist-confirmation"
                  className="mt-8 rounded-xl border border-emerald-200 bg-emerald-50/70 p-6"
                >
                  <div className="flex items-start gap-3">
                    <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-emerald-700" />
                    <div>
                      <h3 className="font-display text-xl font-semibold text-emerald-950">
                        You’re on the founding list, {savedSignup.fullName}.
                      </h3>
                      <p className="mt-1.5 text-sm text-emerald-900">
                        We saved your preference for{' '}
                        <strong>{savedSignup.roastPreference}</strong> ({savedSignup.cadence}).
                        We’ll send a quiet note as soon as the first roast opens.
                      </p>
                      <button
                        type="button"
                        onClick={() => setSavedSignup(null)}
                        className="mt-4 text-xs font-semibold text-emerald-800 underline underline-offset-4"
                      >
                        Add another neighbor
                      </button>
                    </div>
                  </div>
                </div>
              ) : (
                <form onSubmit={handleWaitlistSubmit} noValidate className="mt-8 space-y-5">
                  {submitError && (
                    <div
                      role="alert"
                      className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-xs text-red-800"
                    >
                      {submitError}
                    </div>
                  )}

                  <div className="grid gap-5 sm:grid-cols-2">
                    <div>
                      <label
                        htmlFor="roasteryName"
                        className="block text-xs font-semibold text-[#44403C]"
                      >
                        Your Name *
                      </label>
                      <input
                        id="roasteryName"
                        type="text"
                        required
                        maxLength={120}
                        value={form.fullName}
                        onChange={(e) => {
                          setForm({ ...form, fullName: e.target.value });
                          setErrors((p) => ({ ...p, fullName: undefined }));
                        }}
                        placeholder="Meera Nair"
                        className="mt-1.5 w-full rounded-lg border border-[#D6CEBE] bg-white px-3.5 py-2.5 text-sm text-[#1C1917] focus:border-[#78350F] focus:outline-none"
                      />
                      {errors.fullName && (
                        <p className="mt-1 text-xs text-red-700">{errors.fullName}</p>
                      )}
                    </div>

                    <div>
                      <label
                        htmlFor="roasteryEmail"
                        className="block text-xs font-semibold text-[#44403C]"
                      >
                        Email Address *
                      </label>
                      <input
                        id="roasteryEmail"
                        type="email"
                        required
                        maxLength={160}
                        value={form.email}
                        onChange={(e) => {
                          setForm({ ...form, email: e.target.value });
                          setErrors((p) => ({ ...p, email: undefined }));
                        }}
                        placeholder="meera@example.com"
                        className="mt-1.5 w-full rounded-lg border border-[#D6CEBE] bg-white px-3.5 py-2.5 text-sm text-[#1C1917] focus:border-[#78350F] focus:outline-none"
                      />
                      {errors.email && <p className="mt-1 text-xs text-red-700">{errors.email}</p>}
                    </div>

                    <div>
                      <label
                        htmlFor="roasteryRoast"
                        className="block text-xs font-semibold text-[#44403C]"
                      >
                        Roast Profile
                      </label>
                      <select
                        id="roasteryRoast"
                        value={form.roastPreference}
                        onChange={(e) =>
                          setForm({
                            ...form,
                            roastPreference: e.target.value as RoasteryWaitlistInput['roastPreference'],
                          })
                        }
                        className="mt-1.5 w-full rounded-lg border border-[#D6CEBE] bg-white px-3.5 py-2.5 text-sm text-[#1C1917]"
                      >
                        <option value="Light Filter">Light Filter</option>
                        <option value="Balanced Espresso">Balanced Espresso</option>
                        <option value="Roaster Choice">Roaster Choice</option>
                        <option value="Decaf Evening">Decaf Evening</option>
                      </select>
                    </div>

                    <div>
                      <label
                        htmlFor="roasteryGrind"
                        className="block text-xs font-semibold text-[#44403C]"
                      >
                        Grind Style
                      </label>
                      <select
                        id="roasteryGrind"
                        value={form.grindPreference}
                        onChange={(e) =>
                          setForm({
                            ...form,
                            grindPreference: e.target.value as RoasteryWaitlistInput['grindPreference'],
                          })
                        }
                        className="mt-1.5 w-full rounded-lg border border-[#D6CEBE] bg-white px-3.5 py-2.5 text-sm text-[#1C1917]"
                      >
                        <option value="Whole Bean">Whole Bean</option>
                        <option value="Pour Over">Pour Over</option>
                        <option value="Espresso">Espresso</option>
                        <option value="French Press">French Press</option>
                      </select>
                    </div>

                    <div>
                      <label
                        htmlFor="roasteryCadence"
                        className="block text-xs font-semibold text-[#44403C]"
                      >
                        Delivery Rhythm
                      </label>
                      <select
                        id="roasteryCadence"
                        value={form.cadence}
                        onChange={(e) =>
                          setForm({
                            ...form,
                            cadence: e.target.value as RoasteryWaitlistInput['cadence'],
                          })
                        }
                        className="mt-1.5 w-full rounded-lg border border-[#D6CEBE] bg-white px-3.5 py-2.5 text-sm text-[#1C1917]"
                      >
                        <option value="Weekly">Weekly</option>
                        <option value="Bi-Weekly">Bi-Weekly</option>
                        <option value="Monthly">Monthly</option>
                      </select>
                    </div>

                    <div>
                      <label
                        htmlFor="roasteryNeighborhood"
                        className="block text-xs font-semibold text-[#44403C]"
                      >
                        Neighborhood (Optional)
                      </label>
                      <input
                        id="roasteryNeighborhood"
                        type="text"
                        maxLength={120}
                        value={form.neighborhood}
                        onChange={(e) => setForm({ ...form, neighborhood: e.target.value })}
                        placeholder="West Hill, Nadakkavu…"
                        className="mt-1.5 w-full rounded-lg border border-[#D6CEBE] bg-white px-3.5 py-2.5 text-sm text-[#1C1917]"
                      />
                    </div>
                  </div>

                  <button
                    type="submit"
                    disabled={submitting}
                    className="w-full rounded-lg bg-[#78350F] px-6 py-3.5 text-sm font-semibold text-[#FBF9F5] transition-opacity hover:opacity-90 disabled:opacity-50"
                  >
                    {submitting ? 'Saving Your Spot…' : 'Join the Waitlist'}
                  </button>
                </form>
              )}
            </div>
          </div>
        </section>
      </main>

      <footer className="border-t border-[#E5DEC9] py-10">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4 px-4 text-xs text-[#78716C] sm:px-6 lg:px-8">
          <span>Alder &amp; Ember Neighborhood Coffee Roastery</span>
          <button
            type="button"
            onClick={onBack}
            className="inline-flex items-center gap-1.5 font-semibold text-[#44403C] hover:text-[#1C1917]"
          >
            <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
            Return to MCCHSS Admissions Portal
          </button>
        </div>
      </footer>
    </div>
  );
}
