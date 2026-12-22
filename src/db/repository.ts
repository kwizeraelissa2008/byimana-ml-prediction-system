import { desc, eq, sql } from 'drizzle-orm';
import { ROLE_DEFINITIONS, SCHOOL_DEFAULTS, type StaffRoleId } from '../config/constants.ts';
import { db } from './index.ts';
import { auditLogs, predictions, schoolSettings, students, users } from './schema.ts';
import type {
  AuditLogEntry,
  PredictionRecord,
  ReviewStatus,
  SchoolSettings,
  StaffUser,
  Student,
} from '../types/index.ts';

function wrapDbError(context: string, error: unknown): never {
  console.error(`[DB] ${context}:`, error);
  throw new Error('Database operation failed. Please try again later.', { cause: error });
}

export async function upsertUserFromAuth(params: {
  uid: string;
  email: string;
  name?: string;
}) {
  try {
    const existing = await db.select().from(users).where(eq(users.uid, params.uid)).limit(1);
    if (existing.length > 0) {
      const [updated] = await db
        .update(users)
        .set({
          email: params.email,
          fullName: params.name?.trim() || existing[0].fullName,
          lastActiveAt: new Date(),
          updatedAt: new Date(),
        })
        .where(eq(users.uid, params.uid))
        .returning();
      return updated;
    }

    const [{ count }] = await db
      .select({ count: sql<number>`count(*)::int` })
      .from(users);
    const isFirstUser = count === 0;
    const defaultRoleId: StaffRoleId = isFirstUser ? 'platform_admin' : 'director_of_studies';
    const roleMeta = ROLE_DEFINITIONS.find((r) => r.id === defaultRoleId) ?? ROLE_DEFINITIONS[0];

    const derivedName =
      params.name?.trim() ||
      params.email
        .split('@')[0]
        .replace(/[._-]+/g, ' ')
        .replace(/\b\w/g, (c) => c.toUpperCase());

    const [created] = await db
      .insert(users)
      .values({
        uid: params.uid,
        email: params.email,
        fullName: derivedName,
        roleId: roleMeta.id,
        roleLabel: roleMeta.name,
        department: isFirstUser ? 'IT & Academic Analytics' : 'Academic Affairs',
        active: true,
        lastActiveAt: new Date(),
      })
      .onConflictDoUpdate({
        target: users.uid,
        set: {
          email: params.email,
          lastActiveAt: new Date(),
          updatedAt: new Date(),
        },
      })
      .returning();

    return created;
  } catch (error) {
    wrapDbError('upsertUserFromAuth', error);
  }
}

export async function getUserByUid(uid: string) {
  try {
    const [row] = await db.select().from(users).where(eq(users.uid, uid)).limit(1);
    return row ?? null;
  } catch (error) {
    wrapDbError('getUserByUid', error);
  }
}

export async function listStaffUsers(): Promise<StaffUser[]> {
  try {
    const rows = await db.select().from(users).orderBy(desc(users.lastActiveAt));
    return rows.map((u) => ({
      id: String(u.id),
      name: u.fullName,
      email: u.email,
      roleId: u.roleId as StaffRoleId,
      roleLabel: u.roleLabel,
      department: u.department,
      active: u.active,
      lastActiveAt: u.lastActiveAt.toISOString(),
    }));
  } catch (error) {
    wrapDbError('listStaffUsers', error);
  }
}

export async function updateStaffMember(
  id: number,
  patch: { roleId?: StaffRoleId; roleLabel?: string; active?: boolean; department?: string },
) {
  try {
    const [updated] = await db
      .update(users)
      .set({ ...patch, updatedAt: new Date() })
      .where(eq(users.id, id))
      .returning();
    return updated ?? null;
  } catch (error) {
    wrapDbError('updateStaffMember', error);
  }
}

function mapStudentRow(row: typeof students.$inferSelect): Student {
  return {
    id: row.id,
    fullName: row.fullName,
    gender: row.gender as Student['gender'],
    currentClass: row.currentClass as Student['currentClass'],
    currentCombination: row.currentCombination ?? undefined,
    dateOfBirth: row.dateOfBirth ?? undefined,
    guardianContactNote: row.guardianContactNote ?? undefined,
    isDemoData: row.isDemoData,
    oLevelRecord: row.oLevelRecord ?? undefined,
    aLevelRecord: row.aLevelRecord ?? undefined,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  };
}

export async function listStudents(): Promise<Student[]> {
  try {
    const rows = await db.select().from(students).orderBy(desc(students.createdAt));
    return rows.map(mapStudentRow);
  } catch (error) {
    wrapDbError('listStudents', error);
  }
}

export async function getStudentById(id: string): Promise<Student | null> {
  try {
    const [row] = await db.select().from(students).where(eq(students.id, id)).limit(1);
    return row ? mapStudentRow(row) : null;
  } catch (error) {
    wrapDbError('getStudentById', error);
  }
}

export async function createStudentRecord(
  input: Omit<Student, 'createdAt' | 'updatedAt'>,
  createdByUserId: number,
): Promise<{ student: Student | null; conflict: boolean }> {
  try {
    const existing = await db
      .select({ id: students.id })
      .from(students)
      .where(eq(students.id, input.id))
      .limit(1);
    if (existing.length > 0) {
      return { student: null, conflict: true };
    }

    const [created] = await db
      .insert(students)
      .values({
        id: input.id,
        fullName: input.fullName,
        gender: input.gender,
        currentClass: input.currentClass,
        currentCombination: input.currentCombination ?? null,
        dateOfBirth: input.dateOfBirth ?? null,
        guardianContactNote: input.guardianContactNote ?? null,
        isDemoData: input.isDemoData,
        oLevelRecord: input.oLevelRecord ?? null,
        aLevelRecord: input.aLevelRecord ?? null,
        createdByUserId,
      })
      .returning();

    return { student: mapStudentRow(created), conflict: false };
  } catch (error) {
    wrapDbError('createStudentRecord', error);
  }
}

export async function updateStudentRecord(
  id: string,
  patch: Partial<Omit<Student, 'id' | 'createdAt' | 'updatedAt'>>,
): Promise<Student | null> {
  try {
    const [updated] = await db
      .update(students)
      .set({
        ...(patch.fullName !== undefined ? { fullName: patch.fullName } : {}),
        ...(patch.gender !== undefined ? { gender: patch.gender } : {}),
        ...(patch.currentClass !== undefined ? { currentClass: patch.currentClass } : {}),
        ...(patch.currentCombination !== undefined
          ? { currentCombination: patch.currentCombination ?? null }
          : {}),
        ...(patch.dateOfBirth !== undefined ? { dateOfBirth: patch.dateOfBirth ?? null } : {}),
        ...(patch.guardianContactNote !== undefined
          ? { guardianContactNote: patch.guardianContactNote ?? null }
          : {}),
        ...(patch.oLevelRecord !== undefined ? { oLevelRecord: patch.oLevelRecord ?? null } : {}),
        ...(patch.aLevelRecord !== undefined ? { aLevelRecord: patch.aLevelRecord ?? null } : {}),
        updatedAt: new Date(),
      })
      .where(eq(students.id, id))
      .returning();

    return updated ? mapStudentRow(updated) : null;
  } catch (error) {
    wrapDbError('updateStudentRecord', error);
  }
}

export async function deleteStudentRecord(id: string): Promise<Student | null> {
  try {
    const [deleted] = await db.delete(students).where(eq(students.id, id)).returning();
    return deleted ? mapStudentRow(deleted) : null;
  } catch (error) {
    wrapDbError('deleteStudentRecord', error);
  }
}

function mapPredictionRow(row: typeof predictions.$inferSelect): PredictionRecord {
  return {
    id: row.id,
    studentId: row.studentId,
    studentName: row.studentName,
    studentClass: row.studentClass as PredictionRecord['studentClass'],
    modelType: row.modelType as PredictionRecord['modelType'],
    createdAt: row.createdAt.toISOString(),
    performedBy: row.performedBy,
    performedByRole: row.performedByRole as StaffRoleId,
    reviewStatus: row.reviewStatus as ReviewStatus,
    reviewNote: row.reviewNote ?? undefined,
    reviewedBy: row.reviewedBy ?? undefined,
    reviewedAt: row.reviewedAt ? row.reviewedAt.toISOString() : undefined,
    outcomeSummary: row.outcomeSummary,
    mainProbabilityPct: Number(row.mainProbabilityPct),
    riskFlag: row.riskFlag ?? undefined,
    isLiveApiResult: true,
    requestPayload: row.requestPayload,
    responsePayload: row.responsePayload,
  };
}

export async function listPredictions(): Promise<PredictionRecord[]> {
  try {
    const rows = await db.select().from(predictions).orderBy(desc(predictions.createdAt));
    return rows.map(mapPredictionRow);
  } catch (error) {
    wrapDbError('listPredictions', error);
  }
}

export async function insertPredictionRecord(
  record: PredictionRecord,
  performedByUserId: number,
): Promise<PredictionRecord> {
  try {
    const [created] = await db
      .insert(predictions)
      .values({
        id: record.id,
        studentId: record.studentId,
        studentName: record.studentName,
        studentClass: record.studentClass,
        modelType: record.modelType,
        performedBy: record.performedBy,
        performedByRole: record.performedByRole,
        performedByUserId,
        reviewStatus: record.reviewStatus,
        reviewNote: record.reviewNote ?? null,
        reviewedBy: record.reviewedBy ?? null,
        reviewedAt: record.reviewedAt ? new Date(record.reviewedAt) : null,
        outcomeSummary: record.outcomeSummary,
        mainProbabilityPct: record.mainProbabilityPct.toFixed(2),
        riskFlag: record.riskFlag ?? null,
        isLiveApiResult: true,
        requestPayload: record.requestPayload,
        responsePayload: record.responsePayload,
        createdAt: new Date(record.createdAt),
      })
      .onConflictDoNothing()
      .returning();

    if (created) return mapPredictionRow(created);
    const [existing] = await db
      .select()
      .from(predictions)
      .where(eq(predictions.id, record.id))
      .limit(1);
    return mapPredictionRow(existing);
  } catch (error) {
    wrapDbError('insertPredictionRecord', error);
  }
}

export async function updatePredictionReviewRecord(params: {
  id: string;
  reviewStatus: ReviewStatus;
  reviewNote: string;
  reviewedBy: string;
}): Promise<PredictionRecord | null> {
  try {
    const [updated] = await db
      .update(predictions)
      .set({
        reviewStatus: params.reviewStatus,
        reviewNote: params.reviewNote,
        reviewedBy: params.reviewedBy,
        reviewedAt: new Date(),
      })
      .where(eq(predictions.id, params.id))
      .returning();

    return updated ? mapPredictionRow(updated) : null;
  } catch (error) {
    wrapDbError('updatePredictionReviewRecord', error);
  }
}

export async function listAuditLogs(): Promise<AuditLogEntry[]> {
  try {
    const rows = await db
      .select()
      .from(auditLogs)
      .orderBy(desc(auditLogs.createdAt))
      .limit(200);
    return rows.map((row) => ({
      id: row.id,
      timestamp: row.createdAt.toISOString(),
      actorName: row.actorName,
      actorRole: row.actorRole as StaffRoleId,
      action: row.action,
      target: row.target,
      details: row.details,
      severity: row.severity as AuditLogEntry['severity'],
    }));
  } catch (error) {
    wrapDbError('listAuditLogs', error);
  }
}

export async function insertAuditLog(params: {
  actorName: string;
  actorRole: StaffRoleId;
  actorUserId?: number | null;
  action: string;
  target: string;
  details: string;
  severity: AuditLogEntry['severity'];
}): Promise<AuditLogEntry> {
  try {
    const [created] = await db
      .insert(auditLogs)
      .values({
        actorName: params.actorName,
        actorRole: params.actorRole,
        actorUserId: params.actorUserId ?? null,
        action: params.action,
        target: params.target,
        details: params.details,
        severity: params.severity,
      })
      .returning();
    return {
      id: created.id,
      timestamp: created.createdAt.toISOString(),
      actorName: created.actorName,
      actorRole: created.actorRole as StaffRoleId,
      action: created.action,
      target: created.target,
      details: created.details,
      severity: created.severity as AuditLogEntry['severity'],
    };
  } catch (error) {
    wrapDbError('insertAuditLog', error);
  }
}

export async function getOrInitSchoolSettings(): Promise<SchoolSettings> {
  try {
    const [existing] = await db
      .select()
      .from(schoolSettings)
      .where(eq(schoolSettings.id, 1))
      .limit(1);

    if (existing) {
      return {
        name: existing.name,
        shortName: existing.shortName,
        location: existing.location,
        motto: existing.motto,
        academicYear: existing.academicYear,
        term: existing.term,
        contactEmail: existing.contactEmail,
        requireHumanReviewBanner: existing.requireHumanReviewBanner,
        enableColdStartNotice: existing.enableColdStartNotice,
      };
    }

    const [created] = await db
      .insert(schoolSettings)
      .values({
        id: 1,
        name: SCHOOL_DEFAULTS.name,
        shortName: SCHOOL_DEFAULTS.shortName,
        location: SCHOOL_DEFAULTS.location,
        motto: SCHOOL_DEFAULTS.motto,
        academicYear: SCHOOL_DEFAULTS.academicYear,
        term: SCHOOL_DEFAULTS.term,
        contactEmail: SCHOOL_DEFAULTS.contactEmail,
        requireHumanReviewBanner: true,
        enableColdStartNotice: true,
      })
      .onConflictDoNothing()
      .returning();

    const row =
      created ??
      (await db.select().from(schoolSettings).where(eq(schoolSettings.id, 1)).limit(1))[0];

    return {
      name: row.name,
      shortName: row.shortName,
      location: row.location,
      motto: row.motto,
      academicYear: row.academicYear,
      term: row.term,
      contactEmail: row.contactEmail,
      requireHumanReviewBanner: row.requireHumanReviewBanner,
      enableColdStartNotice: row.enableColdStartNotice,
    };
  } catch (error) {
    wrapDbError('getOrInitSchoolSettings', error);
  }
}

export async function upsertSchoolSettings(patch: Partial<SchoolSettings>): Promise<SchoolSettings> {
  try {
    const current = await getOrInitSchoolSettings();
    const merged: SchoolSettings = { ...current, ...patch };

    const [updated] = await db
      .insert(schoolSettings)
      .values({
        id: 1,
        ...merged,
        updatedAt: new Date(),
      })
      .onConflictDoUpdate({
        target: schoolSettings.id,
        set: {
          ...merged,
          updatedAt: new Date(),
        },
      })
      .returning();

    return {
      name: updated.name,
      shortName: updated.shortName,
      location: updated.location,
      motto: updated.motto,
      academicYear: updated.academicYear,
      term: updated.term,
      contactEmail: updated.contactEmail,
      requireHumanReviewBanner: updated.requireHumanReviewBanner,
      enableColdStartNotice: updated.enableColdStartNotice,
    };
  } catch (error) {
    wrapDbError('upsertSchoolSettings', error);
  }
}

export async function seedDemoStudentsBatch(
  records: Student[],
  actorUserId: number,
): Promise<{ inserted: number; skipped: number }> {
  try {
    let inserted = 0;
    let skipped = 0;
    for (const s of records) {
      const result = await createStudentRecord(
        {
          id: s.id,
          fullName: s.fullName,
          gender: s.gender,
          currentClass: s.currentClass,
          currentCombination: s.currentCombination,
          dateOfBirth: s.dateOfBirth,
          isDemoData: true,
          oLevelRecord: s.oLevelRecord,
          aLevelRecord: s.aLevelRecord,
        },
        actorUserId,
      );
      if (result.conflict) skipped += 1;
      else inserted += 1;
    }
    return { inserted, skipped };
  } catch (error) {
    wrapDbError('seedDemoStudentsBatch', error);
  }
}
