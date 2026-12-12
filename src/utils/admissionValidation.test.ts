import test from 'node:test';
import assert from 'node:assert/strict';
import {
  generateApplicationRefNumber,
  isValidReferenceNumber,
  validateAdmissionForm,
  validateRoasteryWaitlist,
  type AdmissionFormInput,
} from './admissionValidation';

const validBase: AdmissionFormInput = {
  studentName: 'Aarav Menon',
  dateOfBirth: '2014-05-14',
  applyingClass: 'Class 7',
  previousSchool: 'Calicut Central Upper Primary School',
  parentName: 'Priya Menon',
  parentPhone: '+91 98470 12345',
  parentEmail: 'priya.menon@example.com',
  residentialAddress: '14 Beach Road, Nadakkavu, Calicut 673001, Kerala',
  additionalMessage: 'Seeking information about upper primary admission schedule.',
  consentAccepted: true,
};

test('valid admission form passes validation', () => {
  const res = validateAdmissionForm(validBase, new Date('2026-12-12T00:00:00Z'));
  assert.equal(res.valid, true);
  assert.equal(res.isSpam, false);
  assert.deepEqual(res.errors, {});
});

test('rejects missing consent, invalid email/phone, out-of-range DOB, and honeypot spam', () => {
  const bad = validateAdmissionForm(
    {
      ...validBase,
      parentEmail: 'not-an-email',
      parentPhone: '123',
      dateOfBirth: '2025-01-01',
      consentAccepted: false,
    },
    new Date('2026-12-12T00:00:00Z')
  );
  assert.equal(bad.valid, false);
  assert.ok(bad.errors.parentEmail);
  assert.ok(bad.errors.parentPhone);
  assert.ok(bad.errors.dateOfBirth);
  assert.ok(bad.errors.consentAccepted);

  const spam = validateAdmissionForm({ ...validBase, honeypot: 'http://spam.bot' });
  assert.equal(spam.valid, false);
  assert.equal(spam.isSpam, true);
});

test('generated application reference numbers conform to strict Firestore regex', () => {
  for (let i = 0; i < 10; i++) {
    const ref = generateApplicationRefNumber(2026);
    assert.equal(isValidReferenceNumber(ref), true, `Invalid ref: ${ref}`);
  }
  assert.equal(isValidReferenceNumber('INVALID-123'), false);
});

test('validates coffee roastery waitlist form inputs', () => {
  const ok = validateRoasteryWaitlist({
    fullName: 'Meera Nair',
    email: 'meera@example.com',
    roastPreference: 'Light Filter',
    grindPreference: 'Pour Over',
    cadence: 'Bi-Weekly',
    neighborhood: 'West Hill',
  });
  assert.equal(ok.valid, true);

  const invalid = validateRoasteryWaitlist({
    fullName: 'A',
    email: 'bad',
    roastPreference: 'Light Filter',
    grindPreference: 'Pour Over',
    cadence: 'Weekly',
    neighborhood: '',
  });
  assert.equal(invalid.valid, false);
  assert.ok(invalid.errors.fullName);
  assert.ok(invalid.errors.email);
});
