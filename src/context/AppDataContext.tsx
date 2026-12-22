import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react';
import { SCHOOL_DEFAULTS, type StaffRoleId } from '../config/constants';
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
  const { isAuthenticated } = useAuth();
  const [students, setStudents] = useState<Student[]>([]);
  const [predictions, setPredictions] = useState<PredictionRecord[]>([]);
  const [staffUsers, setStaffUsers] = useState<StaffUser[]>([]);
  const [auditLogs, setAuditLogs] = useState<AuditLogEntry[]>([]);
  const [settings, setSettings] = useState<SchoolSettings>(DEFAULT_SETTINGS);
  const [isLoadingData, setIsLoadingData] = useState(false);
  const [dataError, setDataError] = useState<string | null>(null);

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

    setIsLoadingData(true);
    setDataError(null);
    try {
      const response = await authFetch('/api/bootstrap');
      const contentType = response.headers.get('content-type') || '';
      if (!contentType.includes('application/json')) {
        setDataError(
          'The backend API (/api/*) is not running on this host. Publish from AI Studio to enable PostgreSQL storage and authenticated routes.',
        );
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
  }, [isAuthenticated]);

  useEffect(() => {
    void refreshData();
  }, [refreshData]);

  const addStudent = useCallback(
    async (student: Omit<Student, 'createdAt' | 'updatedAt' | 'isDemoData'>) => {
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
    [],
  );

  const updateStudent = useCallback(async (studentId: string, patch: Partial<Student>) => {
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
  }, []);

  const deleteStudent = useCallback(async (studentId: string) => {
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
  }, []);

  const savePrediction = useCallback(async (record: PredictionRecord) => {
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
  }, []);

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
    [],
  );

  const updateStaffRole = useCallback(async (userId: string, roleId: StaffRoleId) => {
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
  }, []);

  const toggleStaffActive = useCallback(async (userId: string, nextActive: boolean) => {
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
  }, []);

  const updateSettings = useCallback(async (patch: Partial<SchoolSettings>) => {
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
  }, []);

  const seedDemoStudents = useCallback(async () => {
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
  }, []);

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
