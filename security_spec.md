# Security Specification — MCCHSS Admissions & Companion Collections

## 1. Data Invariants

1. **Student PII Isolation**: `admission_applications/{appId}` contains student and parent PII (name, DOB, phone, email, address). Public visitors may ONLY `create` a new inquiry with `status == 'Submitted'` and `consentAccepted == true`; `get`, `list`, `update`, and `delete` are strictly restricted to verified school administrators (`isAdmin()`).
2. **Non-PII Public Status Split Collection**: `admission_status/{refNumber}` stores only `refNumber`, `applyingClass`, `status`, `publicRemarks`, `createdAt`, and `updatedAt` (zero PII). Public `get` is permitted by exact Reference Number only; `list` is forbidden to public users to prevent enumeration.
3. **Atomic Submission Guarantee**: Creating `admission_applications/{appId}` MUST atomically create the corresponding `admission_status/{appId}` document in the same batch (`existsAfter`), and vice versa.
4. **Verified Admin Gate**: Bootstrapped admin email (`sisodiyap177@gmail.com`) MUST verify `request.auth.token.email_verified == true`. Staff entries in `admins/{uid}` require verified email and admin-only management.
5. **Immutable Audit Trail**: `audit_logs/{logId}` is append-only by admins (`update` and `delete` are always `false`).
6. **Waitlist PII Protection**: `roastery_waitlist/{signupId}` allows validated public `create` with server timestamp enforcement (`createdAt == request.time`), while `get`, `list`, `update`, and `delete` are restricted strictly to `isAdmin()`.
7. **Temporal Integrity**: `createdAt` must equal `request.time` on create and remain immutable on update; `updatedAt` must equal `request.time` on create and update.

## 2. The "Dirty Dozen" Adversarial Payloads (Must Return PERMISSION_DENIED)

1. **Public Student PII Scrape (`list` on `admission_applications`)**: Unauthenticated or non-admin user attempts `getDocs(collection(db, 'admission_applications'))`.
2. **Public Single Student PII Read (`get` on `admission_applications/MCCHSS-2026-AB12CD`)**: Unauthenticated visitor attempts to read a known application ID directly.
3. **Public Status Enumeration (`list` on `admission_status`)**: Unauthenticated visitor attempts to list all reference numbers in `admission_status`.
4. **Shadow Field Injection on Admission Create**: Visitor submits `admission_applications` with extra field `isApproved: true` or `role: 'admin'`.
5. **Status Bypass on Admission Create**: Visitor submits `admission_applications` with `status: 'Approved'` instead of `'Submitted'`.
6. **Missing Consent Bypass**: Visitor submits `admission_applications` with `consentAccepted: false`.
7. **Orphaned Application Without Status Doc**: Visitor creates `admission_applications/{id}` outside a batch without creating `admission_status/{id}`.
8. **Client-Forged Timestamp**: Visitor submits `createdAt: Timestamp(2020-01-01)` instead of `serverTimestamp()`.
9. **ID Poisoning Attack**: Visitor uses a 500-character or invalid-character document ID (`../../admins/evil`) for `admission_applications` or `roastery_waitlist`.
10. **Email Spoofing Attack**: Caller claims `request.auth.token.email == 'sisodiyap177@gmail.com'` with `email_verified: false`.
11. **Non-Admin Status Tampering**: Authenticated non-admin user attempts `updateDoc` on `admission_status/{ref}` to set `status: 'Approved'`.
12. **Audit Log Tampering / Waitlist PII Read**: Admin attempts to `delete` an `audit_logs` doc, or public user attempts `get`/`list` on `roastery_waitlist`.
