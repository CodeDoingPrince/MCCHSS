import {
  collection,
  doc,
  getDoc,
  getDocs,
  limit,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  deleteDoc,
  where,
  writeBatch,
  Timestamp,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';
import type {
  AdmissionClass,
  AnnouncementRecord,
  ApplicationStatus,
  GalleryItemRecord,
  SchoolProfileConfig,
} from '../config/schoolConfig';
import type { SeasonalEngineConfig } from './seasonalEngine';
import {
  generateApplicationRefNumber,
  type AdmissionFormInput,
  type RoasteryWaitlistInput,
} from './admissionValidation';

export interface StoredApplication {
  id: string;
  refNumber: string;
  studentName: string;
  dateOfBirth: string;
  applyingClass: AdmissionClass;
  previousSchool: string;
  parentName: string;
  parentPhone: string;
  parentEmail: string;
  residentialAddress: string;
  additionalMessage: string;
  consentAccepted: boolean;
  status: ApplicationStatus;
  adminNote: string;
  createdAtLabel: string;
  updatedAtLabel: string;
}

export interface PublicStatusResult {
  refNumber: string;
  applyingClass: AdmissionClass;
  status: ApplicationStatus;
  publicRemarks: string;
  createdAtLabel: string;
  updatedAtLabel: string;
}

export interface AuditLogRecord {
  id: string;
  actorEmail: string;
  action: string;
  targetId: string;
  summary: string;
  createdAtLabel: string;
}

export interface StoredWaitlistEntry {
  id: string;
  fullName: string;
  email: string;
  roastPreference: string;
  grindPreference: string;
  cadence: string;
  neighborhood: string;
  createdAtLabel: string;
}

function formatTs(value: unknown): string {
  if (value instanceof Timestamp) {
    return new Intl.DateTimeFormat('en-IN', {
      timeZone: 'Asia/Kolkata',
      dateStyle: 'medium',
      timeStyle: 'short',
    }).format(value.toDate());
  }
  return 'Just now';
}

/**
 * Atomically creates both the confidential admission_applications record and its
 * zero-PII public admission_status tracking projection.
 */
export async function submitAdmissionApplication(
  input: AdmissionFormInput
): Promise<{ refNumber: string }> {
  const refNumber = generateApplicationRefNumber();
  const appRef = doc(db, 'admission_applications', refNumber);
  const statusRef = doc(db, 'admission_status', refNumber);

  const batch = writeBatch(db);
  const nowTs = serverTimestamp();

  batch.set(appRef, {
    refNumber,
    studentName: input.studentName.trim().slice(0, 120),
    dateOfBirth: input.dateOfBirth.trim(),
    applyingClass: input.applyingClass,
    previousSchool: input.previousSchool.trim().slice(0, 160),
    parentName: input.parentName.trim().slice(0, 120),
    parentPhone: input.parentPhone.trim().slice(0, 24),
    parentEmail: input.parentEmail.trim().slice(0, 160),
    residentialAddress: input.residentialAddress.trim().slice(0, 400),
    additionalMessage: input.additionalMessage.trim().slice(0, 800),
    consentAccepted: true,
    status: 'Submitted',
    adminNote: '',
    createdAt: nowTs,
    updatedAt: nowTs,
  });

  batch.set(statusRef, {
    refNumber,
    applyingClass: input.applyingClass,
    status: 'Submitted',
    publicRemarks: '',
    createdAt: nowTs,
    updatedAt: nowTs,
  });

  try {
    await batch.commit();
    return { refNumber };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `admission_applications/${refNumber}`);
  }
}

/**
 * Public zero-PII application status lookup by exact Reference Number.
 */
export async function lookupAdmissionStatus(refNumber: string): Promise<PublicStatusResult | null> {
  const normalized = refNumber.trim().toUpperCase();
  const path = `admission_status/${normalized}`;
  try {
    const snap = await getDoc(doc(db, 'admission_status', normalized));
    if (!snap.exists()) return null;
    const data = snap.data();
    return {
      refNumber: String(data.refNumber),
      applyingClass: data.applyingClass as AdmissionClass,
      status: data.status as ApplicationStatus,
      publicRemarks: String(data.publicRemarks ?? ''),
      createdAtLabel: formatTs(data.createdAt),
      updatedAtLabel: formatTs(data.updatedAt),
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

/**
 * Admin-only: fetch admission applications (bounded).
 */
export async function fetchAllApplicationsAdmin(): Promise<StoredApplication[]> {
  const path = 'admission_applications';
  try {
    const q = query(collection(db, path), orderBy('createdAt', 'desc'), limit(100));
    const snap = await getDocs(q);
    return snap.docs.map((d) => {
      const data = d.data();
      return {
        id: d.id,
        refNumber: String(data.refNumber),
        studentName: String(data.studentName),
        dateOfBirth: String(data.dateOfBirth),
        applyingClass: data.applyingClass as AdmissionClass,
        previousSchool: String(data.previousSchool),
        parentName: String(data.parentName),
        parentPhone: String(data.parentPhone),
        parentEmail: String(data.parentEmail),
        residentialAddress: String(data.residentialAddress),
        additionalMessage: String(data.additionalMessage ?? ''),
        consentAccepted: Boolean(data.consentAccepted),
        status: data.status as ApplicationStatus,
        adminNote: String(data.adminNote ?? ''),
        createdAtLabel: formatTs(data.createdAt),
        updatedAtLabel: formatTs(data.updatedAt),
      };
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

/**
 * Admin-only: atomically update status in both admission_applications & admission_status
 * and append an immutable audit log record.
 */
export async function updateApplicationStatusAdmin(params: {
  refNumber: string;
  status: ApplicationStatus;
  adminNote: string;
  publicRemarks: string;
  actorEmail: string;
}): Promise<void> {
  const { refNumber, status, adminNote, publicRemarks, actorEmail } = params;
  const appRef = doc(db, 'admission_applications', refNumber);
  const statusRef = doc(db, 'admission_status', refNumber);
  const logId = `log-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
  const logRef = doc(db, 'audit_logs', logId);

  const batch = writeBatch(db);
  const nowTs = serverTimestamp();

  batch.update(appRef, {
    status,
    adminNote: adminNote.trim().slice(0, 500),
    updatedAt: nowTs,
  });

  batch.update(statusRef, {
    status,
    publicRemarks: publicRemarks.trim().slice(0, 300),
    updatedAt: nowTs,
  });

  batch.set(logRef, {
    actorEmail: actorEmail.slice(0, 160),
    action: 'UPDATE_APPLICATION_STATUS',
    targetId: refNumber,
    summary: `Set ${refNumber} status to ${status}`.slice(0, 300),
    createdAt: nowTs,
  });

  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `admission_applications/${refNumber}`);
  }
}

export async function loadSiteConfigDoc<T>(
  configId: 'school' | 'seasonal' | 'contact'
): Promise<T | null> {
  try {
    const snap = await getDoc(doc(db, 'site_config', configId));
    if (!snap.exists()) return null;
    return (snap.data().payload as T) ?? null;
  } catch {
    return null;
  }
}

export async function saveSiteConfigDoc(
  configId: 'school' | 'seasonal' | 'contact',
  payload: SchoolProfileConfig | SeasonalEngineConfig | SchoolProfileConfig['contact'],
  actorEmail: string
): Promise<void> {
  const path = `site_config/${configId}`;
  const logId = `log-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
  const batch = writeBatch(db);
  const nowTs = serverTimestamp();

  batch.set(doc(db, 'site_config', configId), {
    configType: configId,
    payload,
    updatedBy: actorEmail.slice(0, 160),
    updatedAt: nowTs,
  });

  batch.set(doc(db, 'audit_logs', logId), {
    actorEmail: actorEmail.slice(0, 160),
    action: `SAVE_CONFIG_${configId.toUpperCase()}`,
    targetId: configId,
    summary: `Updated site_config/${configId}`.slice(0, 300),
    createdAt: nowTs,
  });

  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function loadPublishedGallery(): Promise<GalleryItemRecord[]> {
  try {
    const q = query(
      collection(db, 'gallery_items'),
      where('published', '==', true),
      limit(40)
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => {
      const data = d.data();
      return {
        id: d.id,
        title: String(data.title),
        caption: String(data.caption ?? ''),
        category: data.category as GalleryItemRecord['category'],
        imageUrl: String(data.imageUrl ?? ''),
        published: Boolean(data.published),
      };
    });
  } catch {
    return [];
  }
}

export async function addGalleryItemAdmin(
  item: Omit<GalleryItemRecord, 'id'>,
  actorEmail: string
): Promise<string> {
  const id = `gal-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
  const batch = writeBatch(db);
  const nowTs = serverTimestamp();

  batch.set(doc(db, 'gallery_items', id), {
    title: item.title.trim().slice(0, 120),
    caption: item.caption.trim().slice(0, 300),
    category: item.category,
    imageUrl: item.imageUrl.trim().slice(0, 500),
    published: item.published,
    createdAt: nowTs,
  });

  batch.set(doc(db, 'audit_logs', `log-${Date.now()}`), {
    actorEmail: actorEmail.slice(0, 160),
    action: 'ADD_GALLERY_ITEM',
    targetId: id,
    summary: `Added gallery item "${item.title.slice(0, 80)}"`,
    createdAt: nowTs,
  });

  try {
    await batch.commit();
    return id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `gallery_items/${id}`);
  }
}

export async function deleteGalleryItemAdmin(id: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'gallery_items', id));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `gallery_items/${id}`);
  }
}

export async function loadPublishedAnnouncements(): Promise<AnnouncementRecord[]> {
  try {
    const q = query(
      collection(db, 'announcements'),
      where('published', '==', true),
      limit(20)
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => {
      const data = d.data();
      return {
        id: d.id,
        title: String(data.title),
        body: String(data.body),
        category: data.category as AnnouncementRecord['category'],
        published: Boolean(data.published),
        updatedAtLabel: formatTs(data.updatedAt),
      };
    });
  } catch {
    return [];
  }
}

export async function publishAnnouncementAdmin(
  item: { title: string; body: string; category: AnnouncementRecord['category'] },
  actorEmail: string
): Promise<string> {
  const id = `ann-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
  const batch = writeBatch(db);
  const nowTs = serverTimestamp();

  batch.set(doc(db, 'announcements', id), {
    title: item.title.trim().slice(0, 140),
    body: item.body.trim().slice(0, 800),
    category: item.category,
    published: true,
    createdAt: nowTs,
    updatedAt: nowTs,
  });

  batch.set(doc(db, 'audit_logs', `log-${Date.now()}`), {
    actorEmail: actorEmail.slice(0, 160),
    action: 'PUBLISH_ANNOUNCEMENT',
    targetId: id,
    summary: `Published announcement "${item.title.slice(0, 80)}"`,
    createdAt: nowTs,
  });

  try {
    await batch.commit();
    return id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `announcements/${id}`);
  }
}

export async function deleteAnnouncementAdmin(id: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'announcements', id));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `announcements/${id}`);
  }
}

export async function fetchAuditLogsAdmin(): Promise<AuditLogRecord[]> {
  const path = 'audit_logs';
  try {
    const q = query(collection(db, path), orderBy('createdAt', 'desc'), limit(40));
    const snap = await getDocs(q);
    return snap.docs.map((d) => {
      const data = d.data();
      return {
        id: d.id,
        actorEmail: String(data.actorEmail),
        action: String(data.action),
        targetId: String(data.targetId),
        summary: String(data.summary),
        createdAtLabel: formatTs(data.createdAt),
      };
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function submitRoasteryWaitlist(input: RoasteryWaitlistInput): Promise<{ id: string }> {
  const id = `rw-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
  const path = `roastery_waitlist/${id}`;
  try {
    await setDoc(doc(db, 'roastery_waitlist', id), {
      fullName: input.fullName.trim().slice(0, 120),
      email: input.email.trim().slice(0, 160),
      roastPreference: input.roastPreference,
      grindPreference: input.grindPreference,
      cadence: input.cadence,
      neighborhood: input.neighborhood.trim().slice(0, 120),
      createdAt: serverTimestamp(),
    });
    return { id };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function fetchWaitlistAdmin(): Promise<StoredWaitlistEntry[]> {
  const path = 'roastery_waitlist';
  try {
    const q = query(collection(db, path), orderBy('createdAt', 'desc'), limit(50));
    const snap = await getDocs(q);
    return snap.docs.map((d) => {
      const data = d.data();
      return {
        id: d.id,
        fullName: String(data.fullName),
        email: String(data.email),
        roastPreference: String(data.roastPreference),
        grindPreference: String(data.grindPreference),
        cadence: String(data.cadence),
        neighborhood: String(data.neighborhood ?? ''),
        createdAtLabel: formatTs(data.createdAt),
      };
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}
