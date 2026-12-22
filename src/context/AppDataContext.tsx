import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react';
import { ROLE_DEFINITIONS, SCHOOL_DEFAULTS, type StaffRoleId } from '../config/constants';
import { DEMO_STUDENTS } from '../data/demoStudents';
import { authFetch } from '../lib/firebase';
import { useAuth } from './AuthContext';
import type {
  AuditLogEntry,
  PredictionRecord,
  ReviewStatus,
  SchoolSettings,
  StaffUser,
  Student,
} from '../types';

interface AppDataContextValue {
  students: Student[];
  predictions: PredictionRecord[];
  staffUsers: StaffUser[];
  auditLogs: AuditLogEntry[];
  settings: SchoolSettings;
  isLoadingData: boolean;
  dataError: string | null;
  refreshData: () => Promise<void>;
  addStudent: (
    student: Omit<Student, 'createdAt' | 'updatedAt' | 'isDemoData'>,
  ) => Promise<{ ok: boolean; error?: string }>;
  updateStudent: (
    studentId: string,
    patch: Partial<Student>,
  ) => Promise<{ ok: boolean; error?: string }>;
  deleteStudent: (studentId: string) => Promise<{ ok: boolean; error?: string }>;
  savePrediction: (record: PredictionRecord) => Promise<{ ok: boolean; error?: string }>;
  updatePredictionReview: (params: {
    predictionId: string;
    reviewStatus: ReviewStatus;
    reviewNote: string;
  }) => Promise<{ ok: boolean; error?: string }>;
  updateStaffRole: (
    userId: string,
    roleId: StaffRoleId,
  ) => Promise<{ ok: boolean; error?: string }>;
  toggleStaffActive: (userId: string, nextActive: boolean) => Promise<{ ok: boolean; error?: string }>;
  updateSettings: (patch: Partial<SchoolSettings>) => Promise<{ ok: boolean; error?: string }>;
  seedDemoStudents: () => Promise<{ ok: boolean; inserted?: number; skipped?: number; error?: string }>;
}

const DEFAULT_SETTINGS: SchoolSettings = {
  name: SCHOOL_DEFAULTS.name,
  shortName: SCHOOL_DEFAULTS.shortName,
  location: SCHOOL_DEFAULTS.location,
  motto: SCHOOL_DEFAULTS.motto,
  academicYear: SCHOOL_DEFAULTS.academicYear,
  term: SCHOOL_DEFAULTS.term,
  contactEmail: SCHOOL_DEFAULTS.contactEmail,
  requireHumanReviewBanner: true,
  enableColdStartNotice: true,
};

const AppDataContext = createContext<AppDataContextValue | null>(null);

async function parseErrorMessage(response: Response, fallback: string): Promise<string> {
  try {
    const body = (await response.json()) as { error?: string };
    return body.error || fallback;
  } catch {
    return fallback;
  }
}

export function AppDataProvider({ children }: { children: ReactNode }) {
  const { isAuthenticated, backendAvailable, user } = useAuth();
  const [students, setStudents] = useState<Student[]>([]);
  const [predictions, setPredictions] = useState<PredictionRecord[]>([]);
  const [staffUsers, setStaffUsers] = useState<StaffUser[]>([]);
  const [auditLogs, setAuditLogs] = useState<AuditLogEntry[]>([]);
  const [settings, setSettings] = useState<SchoolSettings>(DEFAULT_SETTINGS);
  const [isLoadingData, setIsLoadingData] = useState(false);
  const [dataError, setDataError] = useState<string | null>(null);

  const makeLocalLog = useCallback(
    (action: string, target: string, details: string, severity: AuditLogEntry['severity'] = 'info') => {
      const entry: AuditLogEntry = {
        id: `log-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        timestamp: new Date().toISOString(),
        actorName: user?.name ?? 'Staff',
        actorRole: user?.roleId ?? 'director_of_studies',
        action,
        target,
        details,
        severity,
      };
      setAuditLogs((prev) => [entry, ...prev]);
    },
    [user],
  );

  const refreshData = useCallback(async () => {
    if (!isAuthenticated) {
      setStudents([]);
      setPredictions([]);
      setStaffUsers([]);
      setAuditLogs([]);
      setSettings(DEFAULT_SETTINGS);
      setDataError(null);
      return;
    }

    if (!backendAvailable) {
      // Static host (e.g. Vercel): initialize active browser state without blocking the app
      setStaffUsers(user ? [user] : []);
      setDataError(null);
      setIsLoadingData(false);
      return;
    }

    setIsLoadingData(true);
    setDataError(null);
    try {
      const response = await authFetch('/api/bootstrap');
      const contentType = response.headers.get('content-type') || '';
      if (!contentType.includes('application/json')) {
        setStaffUsers(user ? [user] : []);
        return;
      }
      if (!response.ok) {
        const msg = await parseErrorMessage(response, 'Failed to load workspace data.');
        setDataError(msg);
        return;
      }
      const data = (await response.json()) as {
        students: Student[];
        predictions: PredictionRecord[];
        staffUsers: StaffUser[];
        auditLogs: AuditLogEntry[];
        settings: SchoolSettings;
      };
      setStudents(data.students);
      setPredictions(data.predictions);
      setStaffUsers(data.staffUsers);
      setAuditLogs(data.auditLogs);
      setSettings(data.settings);
    } catch (error) {
      setDataError(error instanceof Error ? error.message : 'Unable to reach application server.');
    } finally {
      setIsLoadingData(false);
    }
  }, [isAuthenticated, backendAvailable, user]);

  useEffect(() => {
    void refreshData();
  }, [refreshData]);

  const addStudent = useCallback(
    async (student: Omit<Student, 'createdAt' | 'updatedAt' | 'isDemoData'>) => {
      if (!backendAvailable) {
        const normalizedId = student.id.trim().toUpperCase();
        if (students.some((s) => s.id.toUpperCase() === normalizedId)) {
          return {
            ok: false,
            error: `A student with ID "${normalizedId}" already exists. Student IDs must be unique.`,
          };
        }
        const now = new Date().toISOString();
        const created: Student = {
          ...student,
          id: normalizedId,
          isDemoData: false,
          createdAt: now,
          updatedAt: now,
        };
        setStudents((prev) => [created, ...prev]);
        makeLocalLog('Registered Student', `${created.fullName} (${created.id})`, `Enrolled in ${created.currentClass}`);
        return { ok: true };
      }

      try {
        const response = await authFetch('/api/students', {
          method: 'POST',
          body: JSON.stringify(student),
        });
        if (!response.ok) {
          return {
            ok: false,
            error: await parseErrorMessage(response, 'Could not register student.'),
          };
        }
        const data = (await response.json()) as { student: Student; auditLog: AuditLogEntry };
        setStudents((prev) => [data.student, ...prev]);
        setAuditLogs((prev) => [data.auditLog, ...prev]);
        return { ok: true };
      } catch (error) {
        return {
          ok: false,
          error: error instanceof Error ? error.message : 'Could not register student.',
        };
      }
    },
    [backendAvailable, students, makeLocalLog],
  );

  const updateStudent = useCallback(
    async (studentId: string, patch: Partial<Student>) => {
      if (!backendAvailable) {
        setStudents((prev) =>
          prev.map((s) =>
            s.id === studentId ? { ...s, ...patch, id: s.id, updatedAt: new Date().toISOString() } : s,
          ),
        );
        makeLocalLog('Updated Student Record', studentId, 'Updated student profile details.');
        return { ok: true };
      }

      try {
        const response = await authFetch(`/api/students/${encodeURIComponent(studentId)}`, {
          method: 'PATCH',
          body: JSON.stringify(patch),
        });
        if (!response.ok) {
          return {
            ok: false,
            error: await parseErrorMessage(response, 'Failed to update student record.'),
          };
        }
        const data = (await response.json()) as { student: Student; auditLog: AuditLogEntry };
        setStudents((prev) => prev.map((s) => (s.id === studentId ? data.student : s)));
        setAuditLogs((prev) => [data.auditLog, ...prev]);
        return { ok: true };
      } catch (error) {
        return {
          ok: false,
          error: error instanceof Error ? error.message : 'Failed to update student record.',
        };
      }
    },
    [backendAvailable, makeLocalLog],
  );

  const deleteStudent = useCallback(
    async (studentId: string) => {
      if (!backendAvailable) {
        setStudents((prev) => prev.filter((s) => s.id !== studentId));
        makeLocalLog('Removed Student Record', studentId, 'Removed from roster.', 'review');
        return { ok: true };
      }

      try {
        const response = await authFetch(`/api/students/${encodeURIComponent(studentId)}`, {
          method: 'DELETE',
        });
        if (!response.ok) {
          return {
            ok: false,
            error: await parseErrorMessage(response, 'Failed to remove student record.'),
          };
        }
        const data = (await response.json()) as { deletedId: string; auditLog: AuditLogEntry };
        setStudents((prev) => prev.filter((s) => s.id !== data.deletedId));
        setAuditLogs((prev) => [data.auditLog, ...prev]);
        return { ok: true };
      } catch (error) {
        return {
          ok: false,
          error: error instanceof Error ? error.message : 'Failed to remove student record.',
        };
      }
    },
    [backendAvailable, makeLocalLog],
  );

  const savePrediction = useCallback(
    async (record: PredictionRecord) => {
      if (!backendAvailable) {
        setPredictions((prev) => (prev.some((p) => p.id === record.id) ? prev : [record, ...prev]));
        makeLocalLog(
          `Saved ${record.modelType} Prediction`,
          `${record.studentName} (${record.studentId})`,
          `Outcome: ${record.outcomeSummary} (${record.mainProbabilityPct.toFixed(1)}%).`,
          record.riskFlag ? 'review' : 'info',
        );
        return { ok: true };
      }

      try {
        const response = await authFetch('/api/predictions', {
          method: 'POST',
          body: JSON.stringify(record),
        });
        if (!response.ok) {
          return {
            ok: false,
            error: await parseErrorMessage(response, 'Failed to save prediction.'),
          };
        }
        const data = (await response.json()) as {
          prediction: PredictionRecord;
          auditLog: AuditLogEntry;
        };
        setPredictions((prev) => {
          if (prev.some((p) => p.id === data.prediction.id)) return prev;
          return [data.prediction, ...prev];
        });
        setAuditLogs((prev) => [data.auditLog, ...prev]);
        return { ok: true };
      } catch (error) {
        return {
          ok: false,
          error: error instanceof Error ? error.message : 'Failed to save prediction.',
        };
      }
    },
    [backendAvailable, makeLocalLog],
  );

  const updatePredictionReview = useCallback(
    async ({
      predictionId,
      reviewStatus,
      reviewNote,
    }: {
      predictionId: string;
      reviewStatus: ReviewStatus;
      reviewNote: string;
    }) => {
      if (!backendAvailable) {
        setPredictions((prev) =>
          prev.map((p) =>
            p.id === predictionId
              ? {
                  ...p,
                  reviewStatus,
                  reviewNote,
                  reviewedBy: user?.name ?? 'Staff',
                  reviewedAt: new Date().toISOString(),
                }
              : p,
          ),
        );
        makeLocalLog('Human Review Updated', predictionId, `Status set to "${reviewStatus}".`, 'review');
        return { ok: true };
      }

      try {
        const response = await authFetch(
          `/api/predictions/${encodeURIComponent(predictionId)}/review`,
          {
            method: 'PATCH',
            body: JSON.stringify({ reviewStatus, reviewNote }),
          },
        );
        if (!response.ok) {
          return {
            ok: false,
            error: await parseErrorMessage(response, 'Failed to update review status.'),
          };
        }
        const data = (await response.json()) as {
          prediction: PredictionRecord;
          auditLog: AuditLogEntry;
        };
        setPredictions((prev) => prev.map((p) => (p.id === predictionId ? data.prediction : p)));
        setAuditLogs((prev) => [data.auditLog, ...prev]);
        return { ok: true };
      } catch (error) {
        return {
          ok: false,
          error: error instanceof Error ? error.message : 'Failed to update review status.',
        };
      }
    },
    [backendAvailable, user, makeLocalLog],
  );

  const updateStaffRole = useCallback(
    async (userId: string, roleId: StaffRoleId) => {
      if (!backendAvailable) {
        const def = ROLE_DEFINITIONS.find((r) => r.id === roleId);
        setStaffUsers((prev) =>
          prev.map((u) =>
            u.id === userId ? { ...u, roleId, roleLabel: def?.name ?? roleId } : u,
          ),
        );
        return { ok: true };
      }

      try {
        const response = await authFetch(`/api/staff/${encodeURIComponent(userId)}`, {
          method: 'PATCH',
          body: JSON.stringify({ roleId }),
        });
        if (!response.ok) {
          return {
            ok: false,
            error: await parseErrorMessage(response, 'Failed to update staff role.'),
          };
        }
        const data = (await response.json()) as { staffUser: StaffUser; auditLog: AuditLogEntry };
        setStaffUsers((prev) => prev.map((u) => (u.id === userId ? data.staffUser : u)));
        setAuditLogs((prev) => [data.auditLog, ...prev]);
        return { ok: true };
      } catch (error) {
        return {
          ok: false,
          error: error instanceof Error ? error.message : 'Failed to update staff role.',
        };
      }
    },
    [backendAvailable],
  );

  const toggleStaffActive = useCallback(
    async (userId: string, nextActive: boolean) => {
      if (!backendAvailable) {
        setStaffUsers((prev) =>
          prev.map((u) => (u.id === userId ? { ...u, active: nextActive } : u)),
        );
        return { ok: true };
      }

      try {
        const response = await authFetch(`/api/staff/${encodeURIComponent(userId)}`, {
          method: 'PATCH',
          body: JSON.stringify({ active: nextActive }),
        });
        if (!response.ok) {
          return {
            ok: false,
            error: await parseErrorMessage(response, 'Failed to update staff account status.'),
          };
        }
        const data = (await response.json()) as { staffUser: StaffUser; auditLog: AuditLogEntry };
        setStaffUsers((prev) => prev.map((u) => (u.id === userId ? data.staffUser : u)));
        setAuditLogs((prev) => [data.auditLog, ...prev]);
        return { ok: true };
      } catch (error) {
        return {
          ok: false,
          error: error instanceof Error ? error.message : 'Failed to update staff account status.',
        };
      }
    },
    [backendAvailable],
  );

  const updateSettings = useCallback(
    async (patch: Partial<SchoolSettings>) => {
      if (!backendAvailable) {
        setSettings((prev) => ({ ...prev, ...patch }));
        makeLocalLog('Updated School Settings', settings.shortName, 'Updated settings.');
        return { ok: true };
      }

      try {
        const response = await authFetch('/api/settings', {
          method: 'PATCH',
          body: JSON.stringify(patch),
        });
        if (!response.ok) {
          return {
            ok: false,
            error: await parseErrorMessage(response, 'Failed to save school settings.'),
          };
        }
        const data = (await response.json()) as { settings: SchoolSettings; auditLog: AuditLogEntry };
        setSettings(data.settings);
        setAuditLogs((prev) => [data.auditLog, ...prev]);
        return { ok: true };
      } catch (error) {
        return {
          ok: false,
          error: error instanceof Error ? error.message : 'Failed to save school settings.',
        };
      }
    },
    [backendAvailable, settings.shortName, makeLocalLog],
  );

  const seedDemoStudents = useCallback(async () => {
    if (!backendAvailable) {
      let inserted = 0;
      let skipped = 0;
      setStudents((prev) => {
        const existingIds = new Set(prev.map((s) => s.id));
        const toAdd = DEMO_STUDENTS.filter((s) => !existingIds.has(s.id));
        inserted = toAdd.length;
        skipped = DEMO_STUDENTS.length - toAdd.length;
        return [...toAdd, ...prev];
      });
      makeLocalLog('Loaded Sample Roster', 'Students', `Added ${DEMO_STUDENTS.length} sample students.`);
      return { ok: true, inserted, skipped };
    }

    try {
      const response = await authFetch('/api/admin/seed-demo', { method: 'POST' });
      if (!response.ok) {
        return {
          ok: false,
          error: await parseErrorMessage(response, 'Failed to load sample students.'),
        };
      }
      const data = (await response.json()) as {
        inserted: number;
        skipped: number;
        students: Student[];
        auditLog: AuditLogEntry;
      };
      setStudents(data.students);
      setAuditLogs((prev) => [data.auditLog, ...prev]);
      return { ok: true, inserted: data.inserted, skipped: data.skipped };
    } catch (error) {
      return {
        ok: false,
        error: error instanceof Error ? error.message : 'Failed to load sample students.',
      };
    }
  }, [backendAvailable, makeLocalLog]);

  return (
    <AppDataContext.Provider
      value={{
        students,
        predictions,
        staffUsers,
        auditLogs,
        settings,
        isLoadingData,
        dataError,
        refreshData,
        addStudent,
        updateStudent,
        deleteStudent,
        savePrediction,
        updatePredictionReview,
        updateStaffRole,
        toggleStaffActive,
        updateSettings,
        seedDemoStudents,
      }}
    >
      {children}
    </AppDataContext.Provider>
  );
}

export function useAppData() {
  const ctx = useContext(AppDataContext);
  if (!ctx) throw new Error('useAppData must be used inside AppDataProvider');
  return ctx;
}
