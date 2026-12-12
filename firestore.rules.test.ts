import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const rules = fs.readFileSync('firestore.rules', 'utf-8');
const blueprint = JSON.parse(fs.readFileSync('firebase-blueprint.json', 'utf-8'));

test('firestore.rules enforces global default deny catch-all first', () => {
  assert.match(rules, /match \/\{document=\*\*\}\s*\{\s*allow read, write: if false;\s*\}/);
});

test('every collection in firebase-blueprint.json has an explicit match block', () => {
  const collectionNames = Object.keys(blueprint.firestore).map((p) => p.split('/')[1]);
  for (const name of collectionNames) {
    assert.ok(
      rules.includes(`match /${name}/`),
      `Missing match block in firestore.rules for collection: ${name}`
    );
  }
});

test('Dirty Dozen security invariants are enforced in firestore.rules', () => {
  // 1 & 2: PII isolation on admission_applications
  assert.match(rules, /match \/admission_applications\/\{appId\}[\s\S]*?allow get: if isValidId\(appId\) && isAdmin\(\);/);
  assert.match(rules, /match \/admission_applications\/\{appId\}[\s\S]*?allow list: if isAdmin\(\);/);

  // 3: No public list enumeration on admission_status
  assert.match(rules, /match \/admission_status\/\{refNumber\}[\s\S]*?allow list: if isAdmin\(\);/);

  // 4 & 5 & 6: Shadow field blocking, forced initial status, mandatory consent
  assert.ok(rules.includes("incoming().status == 'Submitted'"));
  assert.ok(rules.includes('data.consentAccepted == true'));
  assert.ok(rules.includes('data.keys().hasOnly('));

  // 7: Atomic sync between admission_applications and admission_status
  assert.ok(rules.includes('existsAfter(/databases/$(database)/documents/admission_status/$(appId))'));
  assert.ok(rules.includes('existsAfter(/databases/$(database)/documents/admission_applications/$(refNumber))'));

  // 8: Server timestamp enforcement
  assert.ok(rules.includes('incoming().createdAt == request.time'));
  assert.ok(rules.includes('incoming().updatedAt == request.time'));

  // 9: Path variable ID hardening
  assert.ok(rules.includes("id.matches('^[a-zA-Z0-9_\\\\-]+$')"));

  // 10: Email verification guard against spoofing
  assert.ok(rules.includes('request.auth.token.email_verified == true'));

  // 11: Admin-only updates with affectedKeys allowlist
  assert.ok(rules.includes("affectedKeys().hasOnly(['status', 'adminNote', 'updatedAt'])"));
  assert.ok(rules.includes("affectedKeys().hasOnly(['status', 'publicRemarks', 'updatedAt'])"));

  // 12: Immutable audit logs & PII-isolated roastery_waitlist
  assert.match(rules, /match \/audit_logs\/\{logId\}[\s\S]*?allow update, delete: if false;/);
  assert.match(rules, /match \/roastery_waitlist\/\{signupId\}[\s\S]*?allow get: if isValidId\(signupId\) && isAdmin\(\);/);
});
