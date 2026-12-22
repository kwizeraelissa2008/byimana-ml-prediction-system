import {
  boolean,
  index,
  integer,
  jsonb,
  numeric,
  pgTable,
  serial,
  text,
  timestamp,
  uuid,
  varchar,
} from 'drizzle-orm/pg-core';
import type {
  ALevelAcademicRecord,
  ModelAFeatures,
  ModelAResponse,
  ModelBFeatures,
  ModelBResponse,
  OLevelAcademicRecord,
} from '../types/index.ts';

export const users = pgTable('users', {
  id: serial('id').primaryKey(),
  uid: text('uid').notNull().unique(),
  fullName: text('full_name').notNull(),
  email: text('email').notNull(),
  roleId: varchar('role_id', { length: 40 }).notNull().default('director_of_studies'),
  roleLabel: varchar('role_label', { length: 100 }).notNull().default('Director of Studies'),
  department: varchar('department', { length: 120 }).notNull().default('Academic Affairs'),
  active: boolean('active').notNull().default(true),
  lastActiveAt: timestamp('last_active_at', { withTimezone: true }).defaultNow().notNull(),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
});

export const students = pgTable(
  'students',
  {
    id: varchar('id', { length: 40 }).primaryKey(),
    fullName: varchar('full_name', { length: 160 }).notNull(),
    gender: varchar('gender', { length: 16 }).notNull(),
    currentClass: varchar('current_class', { length: 8 }).notNull(),
    currentCombination: varchar('current_combination', { length: 16 }),
    dateOfBirth: varchar('date_of_birth', { length: 20 }),
    guardianContactNote: text('guardian_contact_note'),
    isDemoData: boolean('is_demo_data').notNull().default(false),
    oLevelRecord: jsonb('o_level_record').$type<OLevelAcademicRecord | null>(),
    aLevelRecord: jsonb('a_level_record').$type<ALevelAcademicRecord | null>(),
    createdByUserId: integer('created_by_user_id').references(() => users.id, {
      onDelete: 'set null',
    }),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    index('idx_students_class').on(table.currentClass),
    index('idx_students_gender').on(table.gender),
  ],
);

export const predictions = pgTable(
  'predictions',
  {
    id: varchar('id', { length: 64 }).primaryKey(),
    studentId: varchar('student_id', { length: 40 }).notNull(),
    studentName: varchar('student_name', { length: 160 }).notNull(),
    studentClass: varchar('student_class', { length: 8 }).notNull(),
    modelType: varchar('model_type', { length: 16 }).notNull(),
    performedBy: varchar('performed_by', { length: 160 }).notNull(),
    performedByRole: varchar('performed_by_role', { length: 40 }).notNull(),
    performedByUserId: integer('performed_by_user_id').references(() => users.id, {
      onDelete: 'set null',
    }),
    reviewStatus: varchar('review_status', { length: 32 }).notNull().default('Pending Review'),
    reviewNote: text('review_note'),
    reviewedBy: varchar('reviewed_by', { length: 160 }),
    reviewedAt: timestamp('reviewed_at', { withTimezone: true }),
    outcomeSummary: varchar('outcome_summary', { length: 200 }).notNull(),
    mainProbabilityPct: numeric('main_probability_pct', { precision: 6, scale: 2 }).notNull(),
    riskFlag: boolean('risk_flag'),
    isLiveApiResult: boolean('is_live_api_result').notNull().default(true),
    requestPayload: jsonb('request_payload').$type<ModelAFeatures | ModelBFeatures>().notNull(),
    responsePayload: jsonb('response_payload').$type<ModelAResponse | ModelBResponse>().notNull(),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    index('idx_predictions_student_id').on(table.studentId),
    index('idx_predictions_created_at').on(table.createdAt),
    index('idx_predictions_review_status').on(table.reviewStatus),
  ],
);

export const auditLogs = pgTable(
  'audit_logs',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    actorName: varchar('actor_name', { length: 160 }).notNull(),
    actorRole: varchar('actor_role', { length: 40 }).notNull(),
    actorUserId: integer('actor_user_id').references(() => users.id, { onDelete: 'set null' }),
    action: varchar('action', { length: 120 }).notNull(),
    target: varchar('target', { length: 200 }).notNull(),
    details: text('details').notNull(),
    severity: varchar('severity', { length: 16 }).notNull().default('info'),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [index('idx_audit_logs_created_at').on(table.createdAt)],
);

export const schoolSettings = pgTable('school_settings', {
  id: integer('id').primaryKey(),
  name: varchar('name', { length: 160 }).notNull(),
  shortName: varchar('short_name', { length: 24 }).notNull(),
  location: varchar('location', { length: 200 }).notNull(),
  motto: varchar('motto', { length: 160 }).notNull(),
  academicYear: varchar('academic_year', { length: 32 }).notNull(),
  term: varchar('term', { length: 32 }).notNull(),
  contactEmail: varchar('contact_email', { length: 160 }).notNull(),
  requireHumanReviewBanner: boolean('require_human_review_banner').notNull().default(true),
  enableColdStartNotice: boolean('enable_cold_start_notice').notNull().default(true),
  updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
});
