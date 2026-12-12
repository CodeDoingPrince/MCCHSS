import { ADMISSION_CLASSES, type AdmissionClass } from '../config/schoolConfig';

export interface AdmissionFormInput {
  studentName: string;
  dateOfBirth: string;
  applyingClass: AdmissionClass | '';
  previousSchool: string;
  parentName: string;
  parentPhone: string;
  parentEmail: string;
  residentialAddress: string;
  additionalMessage: string;
  consentAccepted: boolean;
  honeypot?: string;
}

export type AdmissionFieldErrors = Partial<Record<keyof AdmissionFormInput, string>>;

const DATE_RE = /^[0-9]{4}-[0-9]{2}-[0-9]{2}$/;
const PHONE_RE = /^[+0-9 ()\-]{7,24}$/;
const EMAIL_RE = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;
const REF_RE = /^MCCHSS-[0-9]{4}-[A-Z0-9]{6}$/;

export function validateAdmissionForm(
  input: AdmissionFormInput,
  now: Date = new Date()
): { valid: boolean; errors: AdmissionFieldErrors; isSpam: boolean } {
  if (input.honeypot && input.honeypot.trim().length > 0) {
    return { valid: false, errors: {}, isSpam: true };
  }

  const errors: AdmissionFieldErrors = {};

  const studentName = input.studentName.trim();
  if (studentName.length < 2 || studentName.length > 120) {
    errors.studentName = 'Enter the student’s full name (2–120 characters).';
  }

  const dob = input.dateOfBirth.trim();
  if (!DATE_RE.test(dob)) {
    errors.dateOfBirth = 'Select a valid date of birth (YYYY-MM-DD).';
  } else {
    const [y, m, d] = dob.split('-').map(Number);
    const parsed = new Date(Date.UTC(y, m - 1, d));
    const isRealDate =
      parsed.getUTCFullYear() === y &&
      parsed.getUTCMonth() === m - 1 &&
      parsed.getUTCDate() === d;
    if (!isRealDate) {
      errors.dateOfBirth = 'Enter a real calendar date.';
    } else {
      const ageYears = (now.getTime() - parsed.getTime()) / (365.25 * 86_400_000);
      if (ageYears < 7 || ageYears > 18.5) {
        errors.dateOfBirth = 'Date of birth should correspond to a student between 7 and 18 years old.';
      }
    }
  }

  if (!input.applyingClass || !ADMISSION_CLASSES.includes(input.applyingClass)) {
    errors.applyingClass = 'Select a class between Class 5 and Class 10.';
  }

  const previousSchool = input.previousSchool.trim();
  if (previousSchool.length < 2 || previousSchool.length > 160) {
    errors.previousSchool = 'Enter the previous school name (2–160 characters).';
  }

  const parentName = input.parentName.trim();
  if (parentName.length < 2 || parentName.length > 120) {
    errors.parentName = 'Enter the parent or guardian’s full name (2–120 characters).';
  }

  const parentPhone = input.parentPhone.trim();
  const digitCount = parentPhone.replace(/\D/g, '').length;
  if (!PHONE_RE.test(parentPhone) || digitCount < 7 || digitCount > 15) {
    errors.parentPhone = 'Enter a valid phone number (7–15 digits).';
  }

  const parentEmail = input.parentEmail.trim();
  if (parentEmail.length < 5 || parentEmail.length > 160 || !EMAIL_RE.test(parentEmail)) {
    errors.parentEmail = 'Enter a valid parent/guardian email address.';
  }

  const address = input.residentialAddress.trim();
  if (address.length < 5 || address.length > 400) {
    errors.residentialAddress = 'Enter a complete residential address (5–400 characters).';
  }

  if (input.additionalMessage.trim().length > 800) {
    errors.additionalMessage = 'Additional message must be 800 characters or fewer.';
  }

  if (!input.consentAccepted) {
    errors.consentAccepted =
      'Parent or guardian consent is required before submitting student inquiry information.';
  }

  return {
    valid: Object.keys(errors).length === 0,
    errors,
    isSpam: false,
  };
}

export function isValidReferenceNumber(ref: string): boolean {
  return REF_RE.test(ref.trim().toUpperCase());
}

export function generateApplicationRefNumber(year: number = new Date().getFullYear()): string {
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let suffix = '';
  for (let i = 0; i < 6; i++) {
    suffix += alphabet[Math.floor(Math.random() * alphabet.length)];
  }
  return `MCCHSS-${year}-${suffix}`;
}

export interface RoasteryWaitlistInput {
  fullName: string;
  email: string;
  roastPreference: 'Light Filter' | 'Balanced Espresso' | 'Roaster Choice' | 'Decaf Evening';
  grindPreference: 'Whole Bean' | 'Pour Over' | 'Espresso' | 'French Press';
  cadence: 'Weekly' | 'Bi-Weekly' | 'Monthly';
  neighborhood: string;
}

export function validateRoasteryWaitlist(
  input: RoasteryWaitlistInput
): { valid: boolean; errors: Partial<Record<keyof RoasteryWaitlistInput, string>> } {
  const errors: Partial<Record<keyof RoasteryWaitlistInput, string>> = {};
  if (input.fullName.trim().length < 2 || input.fullName.trim().length > 120) {
    errors.fullName = 'Please enter your name (2–120 characters).';
  }
  const email = input.email.trim();
  if (email.length < 5 || email.length > 160 || !EMAIL_RE.test(email)) {
    errors.email = 'Please enter a valid email address.';
  }
  if (input.neighborhood.trim().length > 120) {
    errors.neighborhood = 'Neighborhood must be 120 characters or fewer.';
  }
  return { valid: Object.keys(errors).length === 0, errors };
}
