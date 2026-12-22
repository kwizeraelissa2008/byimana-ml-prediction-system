import 'dotenv/config';
import express, { type Request, type Response, type NextFunction } from 'express';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { API_BASE_URL, ROLE_DEFINITIONS, type StaffRoleId } from './src/config/constants.ts';
import { DEMO_STUDENTS } from './src/data/demoStudents.ts';
import {
  createStudentRecord,
  deleteStudentRecord,
  getOrInitSchoolSettings,
  insertAuditLog,
  insertPredictionRecord,
  listAuditLogs,
  listPredictions,
  listStaffUsers,
  listStudents,
  seedDemoStudentsBatch,
  updatePredictionReviewRecord,
  updateStaffMember,
  updateStudentRecord,
  upsertSchoolSettings,
  upsertUserFromAuth,
} from './src/db/repository.ts';
import { requireAuth, type AuthRequest } from './src/middleware/auth.ts';
import type { PredictionRecord, ReviewStatus, Student } from './src/types/index.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = Number(process.env['PORT'] || 3000);
const isProd = process.env['NODE_ENV'] === 'production';
const ML_BACKEND_BASE = (process.env['ML_API_BASE_URL'] || API_BASE_URL).replace(/\/+$/, '');

app.use(express.json({ limit: '2mb' }));

// Server-side proxy for the live FastAPI ML backend (avoids browser CORS errors)
async function proxyToMlBackend(
  targetPath: string,
  method: 'GET' | 'POST',
  body: unknown,
  timeoutMs: number,
  res: Response,
) {
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), timeoutMs);

  try {
    const upstream = await fetch(`${ML_BACKEND_BASE}${targetPath}`, {
      method,
      signal: controller.signal,
      headers: {
        Accept: 'application/json',
        ...(method === 'POST' ? { 'Content-Type': 'application/json' } : {}),
      },
      ...(method === 'POST' ? { body: JSON.stringify(body ?? {}) } : {}),
    });

    const text = await upstream.text();
    const contentType = upstream.headers.get('content-type') || 'application/json';
    res.status(upstream.status).set('Content-Type', contentType).send(text);
  } catch (error) {
    if (error instanceof DOMException && error.name === 'AbortError') {
      res.status(504).json({
        detail:
          'The ML backend took too long to respond. Render free-tier services may take 30–60 seconds to wake from sleep.',
      });
      return;
    }
    console.error(`ML backend proxy error (${method} ${targetPath}):`, error);
    res.status(502).json({
      detail: 'Unable to reach the live Byimana ML backend service from the server.',
    });
  } finally {
    clearTimeout(timeoutId);
  }
}

app.get('/api/ml/root', async (_req: Request, res: Response) => {
  await proxyToMlBackend('/', 'GET', undefined, 20000, res);
});

app.get('/api/ml/health', async (_req: Request, res: Response) => {
  await proxyToMlBackend('/health', 'GET', undefined, 35000, res);
});

// Attach synced staff profile from PostgreSQL after Firebase ID token verification
async function attachStaffProfile(req: AuthRequest, res: Response, next: NextFunction) {
  try {
    const decoded = req.user;
    if (!decoded) {
      res.status(401).json({ error: 'Unauthorized' });
      return;
    }
    const row = await upsertUserFromAuth({
      uid: decoded.uid,
      email: decoded.email ?? '',
      name: typeof decoded.name === 'string' ? decoded.name : undefined,
    });
    if (!row.active) {
      res.status(403).json({ error: 'Your staff account has been deactivated by an administrator.' });
      return;
    }
    req.staffProfile = {
      id: row.id,
      uid: row.uid,
      fullName: row.fullName,
      email: row.email,
      roleId: row.roleId,
      roleLabel: row.roleLabel,
      department: row.department,
      active: row.active,
    };
    next();
  } catch (error) {
    console.error('Staff profile sync error:', error);
    res.status(500).json({ error: 'Failed to load staff profile. Please try again.' });
  }
}

function requireAdminRole(req: AuthRequest, res: Response, next: NextFunction) {
  const roleId = req.staffProfile?.roleId;
  if (roleId !== 'platform_admin' && roleId !== 'school_admin') {
    res.status(403).json({ error: 'Administrator privileges are required for this action.' });
    return;
  }
  next();
}

const protectedChain = [requireAuth, attachStaffProfile] as const;

// Authenticated prediction proxy routes (Model A & Model B)
app.post('/api/ml/predict/combination', ...protectedChain, async (req: AuthRequest, res: Response) => {
  await proxyToMlBackend('/predict/combination', 'POST', req.body, 45000, res);
});

app.post('/api/ml/predict/success', ...protectedChain, async (req: AuthRequest, res: Response) => {
  await proxyToMlBackend('/predict/success', 'POST', req.body, 45000, res);
});

// Current authenticated staff user + bootstrap
app.get('/api/auth/me', ...protectedChain, async (req: AuthRequest, res: Response) => {
  res.json({ user: req.staffProfile });
});

app.get('/api/bootstrap', ...protectedChain, async (_req: AuthRequest, res: Response) => {
  try {
    const [studentsList, predictionsList, staffList, logsList, settingsRow] = await Promise.all([
      listStudents(),
      listPredictions(),
      listStaffUsers(),
      listAuditLogs(),
      getOrInitSchoolSettings(),
    ]);
    res.json({
      students: studentsList,
      predictions: predictionsList,
      staffUsers: staffList,
      auditLogs: logsList,
      settings: settingsRow,
    });
  } catch (error) {
    console.error('Bootstrap error:', error);
    res.status(500).json({ error: 'Failed to load workspace records.' });
  }
});

// Students CRUD
app.get('/api/students', ...protectedChain, async (_req: AuthRequest, res: Response) => {
  try {
    const rows = await listStudents();
    res.json({ students: rows });
  } catch {
    res.status(500).json({ error: 'Failed to load students.' });
  }
});

app.post('/api/students', ...protectedChain, async (req: AuthRequest, res: Response) => {
  try {
    const body = req.body as Partial<Student>;
    const id = typeof body.id === 'string' ? body.id.trim().toUpperCase() : '';
    const fullName = typeof body.fullName === 'string' ? body.fullName.trim() : '';
    if (id.length < 3 || fullName.length < 2) {
      res.status(400).json({ error: 'Valid student ID and full name are required.' });
      return;
    }

    const gender = body.gender === 'Female' ? 'Female' : 'Male';
    const currentClass =
      body.currentClass && ['S3', 'S4', 'S5', 'S6'].includes(body.currentClass)
        ? body.currentClass
        : 'S3';

    const { student, conflict } = await createStudentRecord(
      {
        id,
        fullName,
        gender,
        currentClass,
        currentCombination: currentClass === 'S3' ? undefined : body.currentCombination,
        dateOfBirth: body.dateOfBirth,
        guardianContactNote: body.guardianContactNote,
        isDemoData: false,
        oLevelRecord: body.oLevelRecord,
        aLevelRecord: body.aLevelRecord,
      },
      req.staffProfile!.id,
    );

    if (conflict || !student) {
      res.status(409).json({
        error: `A student with ID "${id}" already exists. Student IDs must be unique.`,
      });
      return;
    }

    const log = await insertAuditLog({
      actorName: req.staffProfile!.fullName,
      actorRole: req.staffProfile!.roleId as StaffRoleId,
      actorUserId: req.staffProfile!.id,
      action: 'Registered Student',
      target: `${student.fullName} (${student.id})`,
      details: `Enrolled in ${student.currentClass}${student.currentCombination ? ` · ${student.currentCombination}` : ''}`,
      severity: 'info',
    });

    res.status(201).json({ student, auditLog: log });
  } catch {
    res.status(500).json({ error: 'Failed to register student.' });
  }
});

app.patch('/api/students/:id', ...protectedChain, async (req: AuthRequest, res: Response) => {
  try {
    const id = String(req.params.id);
    const body = req.body as Partial<Student>;
    const updated = await updateStudentRecord(id, body);
    if (!updated) {
      res.status(404).json({ error: 'Student not found.' });
      return;
    }

    const log = await insertAuditLog({
      actorName: req.staffProfile!.fullName,
      actorRole: req.staffProfile!.roleId as StaffRoleId,
      actorUserId: req.staffProfile!.id,
      action: 'Updated Student Record',
      target: `${updated.fullName} (${updated.id})`,
      details: 'Student profile or academic fields updated.',
      severity: 'info',
    });

    res.json({ student: updated, auditLog: log });
  } catch {
    res.status(500).json({ error: 'Failed to update student.' });
  }
});

app.delete('/api/students/:id', ...protectedChain, async (req: AuthRequest, res: Response) => {
  try {
    const id = String(req.params.id);
    const deleted = await deleteStudentRecord(id);
    if (!deleted) {
      res.status(404).json({ error: 'Student not found.' });
      return;
    }

    const log = await insertAuditLog({
      actorName: req.staffProfile!.fullName,
      actorRole: req.staffProfile!.roleId as StaffRoleId,
      actorUserId: req.staffProfile!.id,
      action: 'Removed Student Record',
      target: `${deleted.fullName} (${deleted.id})`,
      details: 'Deleted from school roster.',
      severity: 'review',
    });

    res.json({ deletedId: id, auditLog: log });
  } catch {
    res.status(500).json({ error: 'Failed to delete student.' });
  }
});

// Live Predictions Archive (only real backend responses)
app.get('/api/predictions', ...protectedChain, async (_req: AuthRequest, res: Response) => {
  try {
    const rows = await listPredictions();
    res.json({ predictions: rows });
  } catch {
    res.status(500).json({ error: 'Failed to load prediction history.' });
  }
});

app.post('/api/predictions', ...protectedChain, async (req: AuthRequest, res: Response) => {
  try {
    const body = req.body as PredictionRecord;
    if (!body?.id || !body?.studentId || !body?.modelType || !body?.responsePayload) {
      res.status(400).json({ error: 'Invalid prediction payload.' });
      return;
    }

    const saved = await insertPredictionRecord(
      {
        ...body,
        performedBy: req.staffProfile!.fullName,
        performedByRole: req.staffProfile!.roleId as StaffRoleId,
        isLiveApiResult: true,
      },
      req.staffProfile!.id,
    );

    const log = await insertAuditLog({
      actorName: req.staffProfile!.fullName,
      actorRole: req.staffProfile!.roleId as StaffRoleId,
      actorUserId: req.staffProfile!.id,
      action: `Saved ${saved.modelType} Prediction`,
      target: `${saved.studentName} (${saved.studentId})`,
      details: `Outcome: ${saved.outcomeSummary} (${saved.mainProbabilityPct.toFixed(1)}%). Pending human review.`,
      severity: saved.riskFlag ? 'review' : 'info',
    });

    res.status(201).json({ prediction: saved, auditLog: log });
  } catch {
    res.status(500).json({ error: 'Failed to save prediction.' });
  }
});

app.patch('/api/predictions/:id/review', ...protectedChain, async (req: AuthRequest, res: Response) => {
  try {
    const id = String(req.params.id);
    const { reviewStatus, reviewNote } = req.body as {
      reviewStatus?: ReviewStatus;
      reviewNote?: string;
    };
    const validStatuses: ReviewStatus[] = ['Pending Review', 'Reviewed', 'Follow-up Scheduled'];
    if (!reviewStatus || !validStatuses.includes(reviewStatus)) {
      res.status(400).json({ error: 'Invalid review status.' });
      return;
    }

    const updated = await updatePredictionReviewRecord({
      id,
      reviewStatus,
      reviewNote: (reviewNote ?? '').trim(),
      reviewedBy: req.staffProfile!.fullName,
    });

    if (!updated) {
      res.status(404).json({ error: 'Prediction record not found.' });
      return;
    }

    const log = await insertAuditLog({
      actorName: req.staffProfile!.fullName,
      actorRole: req.staffProfile!.roleId as StaffRoleId,
      actorUserId: req.staffProfile!.id,
      action: 'Human Review Updated',
      target: `${updated.studentName} (${updated.id})`,
      details: `Status set to "${reviewStatus}".${reviewNote ? ` Note: ${reviewNote.trim()}` : ''}`,
      severity: 'review',
    });

    res.json({ prediction: updated, auditLog: log });
  } catch {
    res.status(500).json({ error: 'Failed to update prediction review.' });
  }
});

// Staff & RBAC Administration
app.get('/api/staff', ...protectedChain, async (_req: AuthRequest, res: Response) => {
  try {
    const staffUsers = await listStaffUsers();
    res.json({ staffUsers });
  } catch {
    res.status(500).json({ error: 'Failed to load staff directory.' });
  }
});

app.patch(
  '/api/staff/:id',
  ...protectedChain,
  requireAdminRole,
  async (req: AuthRequest, res: Response) => {
    try {
      const targetId = Number(req.params.id);
      if (!Number.isInteger(targetId)) {
        res.status(400).json({ error: 'Invalid staff ID.' });
        return;
      }

      const { roleId, active } = req.body as { roleId?: StaffRoleId; active?: boolean };
      const patch: { roleId?: StaffRoleId; roleLabel?: string; active?: boolean } = {};

      if (roleId !== undefined) {
        const def = ROLE_DEFINITIONS.find((r) => r.id === roleId);
        if (!def) {
          res.status(400).json({ error: 'Invalid role identifier.' });
          return;
        }
        patch.roleId = def.id;
        patch.roleLabel = def.name;
      }
      if (typeof active === 'boolean') {
        if (targetId === req.staffProfile!.id && active === false) {
          res.status(400).json({ error: 'You cannot deactivate your own active administrator account.' });
          return;
        }
        patch.active = active;
      }

      const updated = await updateStaffMember(targetId, patch);
      if (!updated) {
        res.status(404).json({ error: 'Staff member not found.' });
        return;
      }

      const log = await insertAuditLog({
        actorName: req.staffProfile!.fullName,
        actorRole: req.staffProfile!.roleId as StaffRoleId,
        actorUserId: req.staffProfile!.id,
        action: roleId ? 'Updated Staff Role' : 'Toggled Staff Account Status',
        target: `${updated.fullName} (${updated.email})`,
        details: roleId
          ? `Role updated to ${updated.roleLabel}.`
          : `Account set to ${updated.active ? 'Active' : 'Suspended'}.`,
        severity: 'system',
      });

      res.json({
        staffUser: {
          id: String(updated.id),
          name: updated.fullName,
          email: updated.email,
          roleId: updated.roleId as StaffRoleId,
          roleLabel: updated.roleLabel,
          department: updated.department,
          active: updated.active,
          lastActiveAt: updated.lastActiveAt.toISOString(),
        },
        auditLog: log,
      });
    } catch {
      res.status(500).json({ error: 'Failed to update staff account.' });
    }
  },
);

// School settings
app.get('/api/settings', ...protectedChain, async (_req: AuthRequest, res: Response) => {
  try {
    const settings = await getOrInitSchoolSettings();
    res.json({ settings });
  } catch {
    res.status(500).json({ error: 'Failed to load school settings.' });
  }
});

app.patch(
  '/api/settings',
  ...protectedChain,
  requireAdminRole,
  async (req: AuthRequest, res: Response) => {
    try {
      const updated = await upsertSchoolSettings(req.body ?? {});
      const log = await insertAuditLog({
        actorName: req.staffProfile!.fullName,
        actorRole: req.staffProfile!.roleId as StaffRoleId,
        actorUserId: req.staffProfile!.id,
        action: 'Updated School Settings',
        target: updated.shortName,
        details: `Updated institutional configuration fields.`,
        severity: 'system',
      });
      res.json({ settings: updated, auditLog: log });
    } catch {
      res.status(500).json({ error: 'Failed to update school settings.' });
    }
  },
);

// Explicit action to load demonstration student roster into PostgreSQL (never fabricates predictions)
app.post('/api/admin/seed-demo', ...protectedChain, async (req: AuthRequest, res: Response) => {
  try {
    const result = await seedDemoStudentsBatch(DEMO_STUDENTS, req.staffProfile!.id);
    const studentsList = await listStudents();
    const log = await insertAuditLog({
      actorName: req.staffProfile!.fullName,
      actorRole: req.staffProfile!.roleId as StaffRoleId,
      actorUserId: req.staffProfile!.id,
      action: 'Loaded Demo Student Roster',
      target: 'Students Table',
      details: `Inserted ${result.inserted} sample student profile(s) (${result.skipped} already existed). No prediction records were fabricated.`,
      severity: 'info',
    });
    res.json({ ...result, students: studentsList, auditLog: log });
  } catch {
    res.status(500).json({ error: 'Failed to load sample roster.' });
  }
});

app.get('/api/audit-logs', ...protectedChain, async (_req: AuthRequest, res: Response) => {
  try {
    const rows = await listAuditLogs();
    res.json({ auditLogs: rows });
  } catch {
    res.status(500).json({ error: 'Failed to load audit logs.' });
  }
});

async function startServer() {
  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.use((req: Request, res: Response, next: NextFunction) => {
      if (req.path.startsWith('/api/')) {
        res.status(404).json({ error: 'API route not found.' });
        return;
      }
      if (req.method === 'GET') {
        res.sendFile(path.join(distPath, 'index.html'));
        return;
      }
      next();
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Byimana ESB server running on http://0.0.0.0:${PORT}`);
  });
}

void startServer();
