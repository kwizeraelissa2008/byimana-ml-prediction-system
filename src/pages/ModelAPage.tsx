import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useForm, type Resolver } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  Cell,
} from 'recharts';
import {
  Compass,
  Loader2,
  AlertCircle,
  BookmarkCheck,
  Download,
  Printer,
  Check,
} from 'lucide-react';
import {
  A_LEVEL_COMBINATIONS,
  CAREER_INTEREST_OPTIONS,
  COMBINATION_CODES,
  GENDER_OPTIONS,
  LEVEL_OPTIONS,
  SUBJECT_INTEREST_OPTIONS,
  TREND_OPTIONS,
} from '../config/constants';
import { useAppData } from '../context/AppDataContext';
import { useAuth } from '../context/AuthContext';
import { useApiStatus } from '../context/ApiStatusContext';
import { useToast } from '../components/ui/Toast';
import { ApiError, predictCombination } from '../services/api';
import { downloadModelAReport } from '../services/pdfReport';
import { BackendStatusBanner } from '../components/ui/BackendStatusBanner';
import { DisclaimerNote } from '../components/ui/DisclaimerNote';
import type { ModelAFeatures, ModelAResponse } from '../types';

const scoreSchema = z.coerce
  .number({ message: 'Enter a valid number' })
  .min(0, 'Must be 0–100')
  .max(100, 'Must be 0–100');

const modelASchema = z.object({
  studentId: z.string().trim().min(1, 'Student ID is required'),
  studentName: z.string().trim().min(1, 'Student name is required'),
  currentClass: z.string().trim().min(1, 'Class is required'),
  gender: z.enum(['Male', 'Female']),
  mathematics_mark: scoreSchema,
  physics_mark: scoreSchema,
  chemistry_mark: scoreSchema,
  biology_mark: scoreSchema,
  computer_science_mark: scoreSchema,
  english_mark: scoreSchema,
  geography_mark: scoreSchema,
  history_mark: scoreSchema,
  mathematics_trend: z.enum(['Improving', 'Stable', 'Declining']),
  physics_trend: z.enum(['Improving', 'Stable', 'Declining']),
  chemistry_trend: z.enum(['Improving', 'Stable', 'Declining']),
  biology_trend: z.enum(['Improving', 'Stable', 'Declining']),
  attendance_percentage: scoreSchema,
  homework_completion_percentage: scoreSchema,
  weekly_study_hours: z.coerce.number().min(0, 'Must be 0+').max(80, 'Max 80 hrs/week'),
  practical_performance: scoreSchema,
  mock_exam_average: scoreSchema,
  career_interest: z.string().min(1, 'Select career interest'),
  learning_resource_access: z.enum(['High', 'Medium', 'Low']),
  teacher_support_level: z.enum(['High', 'Medium', 'Low']),
  student_preferred_combination: z.string().min(1, 'Select preferred combination'),
});

type ModelAFormValues = z.infer<typeof modelASchema>;

export function ModelAPage() {
  const [searchParams] = useSearchParams();
  const { students, savePrediction } = useAppData();
  const { user } = useAuth();
  const { status } = useApiStatus();
  const { showToast } = useToast();

  const s3Students = students.filter((s) => s.currentClass === 'S3');
  const [selectedStudentId, setSelectedStudentId] = useState<string>('');
  const [preferredSubjects, setPreferredSubjects] = useState<string[]>(['Mathematics', 'Physics']);
  const [subjectError, setSubjectError] = useState<string | null>(null);

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isSlowRequest, setIsSlowRequest] = useState(false);
  const [apiError, setApiError] = useState<{ message: string; details?: string[] } | null>(null);
  const [result, setResult] = useState<{
    recordId: string;
    studentId: string;
    studentName: string;
    currentClass: string;
    createdAt: string;
    latencyMs: number;
    features: ModelAFeatures;
    response: ModelAResponse;
    saved: boolean;
  } | null>(null);

  const form = useForm<ModelAFormValues>({
    resolver: zodResolver(modelASchema) as Resolver<ModelAFormValues>,
    defaultValues: {
      studentId: '',
      studentName: '',
      currentClass: 'S3',
      gender: 'Male',
      mathematics_mark: 75,
      physics_mark: 72,
      chemistry_mark: 70,
      biology_mark: 68,
      computer_science_mark: 76,
      english_mark: 74,
      geography_mark: 72,
      history_mark: 68,
      mathematics_trend: 'Improving',
      physics_trend: 'Stable',
      chemistry_trend: 'Stable',
      biology_trend: 'Stable',
      attendance_percentage: 92,
      homework_completion_percentage: 86,
      weekly_study_hours: 16,
      practical_performance: 75,
      mock_exam_average: 73,
      career_interest: 'Engineering',
      learning_resource_access: 'High',
      teacher_support_level: 'Medium',
      student_preferred_combination: 'PCM',
    },
  });

  const applyStudentProfile = (studentId: string) => {
    setSelectedStudentId(studentId);
    const st = students.find((s) => s.id === studentId);
    if (!st) return;
    const rec = st.oLevelRecord;
    form.reset({
      studentId: st.id,
      studentName: st.fullName,
      currentClass: st.currentClass,
      gender: st.gender,
      mathematics_mark: rec?.mathematics_mark ?? 70,
      physics_mark: rec?.physics_mark ?? 70,
      chemistry_mark: rec?.chemistry_mark ?? 70,
      biology_mark: rec?.biology_mark ?? 70,
      computer_science_mark: rec?.computer_science_mark ?? 70,
      english_mark: rec?.english_mark ?? 70,
      geography_mark: rec?.geography_mark ?? 70,
      history_mark: rec?.history_mark ?? 70,
      mathematics_trend: rec?.mathematics_trend ?? 'Stable',
      physics_trend: rec?.physics_trend ?? 'Stable',
      chemistry_trend: rec?.chemistry_trend ?? 'Stable',
      biology_trend: rec?.biology_trend ?? 'Stable',
      attendance_percentage: rec?.attendance_percentage ?? 90,
      homework_completion_percentage: rec?.homework_completion_percentage ?? 85,
      weekly_study_hours: rec?.weekly_study_hours ?? 15,
      practical_performance: rec?.practical_performance ?? 72,
      mock_exam_average: rec?.mock_exam_average ?? 70,
      career_interest: rec?.career_interest ?? 'Engineering',
      learning_resource_access: rec?.learning_resource_access ?? 'Medium',
      teacher_support_level: rec?.teacher_support_level ?? 'Medium',
      student_preferred_combination: rec?.student_preferred_combination ?? 'PCM',
    });
    if (rec?.preferred_subjects?.length) {
      setPreferredSubjects(rec.preferred_subjects);
    }
    setSubjectError(null);
    setResult(null);
    setApiError(null);
  };

  useEffect(() => {
    const prefillId = searchParams.get('studentId');
    if (prefillId) {
      applyStudentProfile(prefillId);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searchParams]);

  const toggleSubject = (subject: string) => {
    setPreferredSubjects((prev) => {
      const next = prev.includes(subject)
        ? prev.filter((item) => item !== subject)
        : [...prev, subject];
      if (next.length > 0) setSubjectError(null);
      return next;
    });
  };

  const onSubmit = async (values: ModelAFormValues) => {
    if (preferredSubjects.length === 0) {
      setSubjectError('Select at least one preferred subject.');
      return;
    }

    setApiError(null);
    setIsSubmitting(true);
    setIsSlowRequest(false);

    const slowTimer = window.setTimeout(() => setIsSlowRequest(true), 4000);

    const features: ModelAFeatures = {
      gender: values.gender,
      mathematics_mark: values.mathematics_mark,
      physics_mark: values.physics_mark,
      chemistry_mark: values.chemistry_mark,
      biology_mark: values.biology_mark,
      computer_science_mark: values.computer_science_mark,
      english_mark: values.english_mark,
      geography_mark: values.geography_mark,
      history_mark: values.history_mark,
      mathematics_trend: values.mathematics_trend,
      physics_trend: values.physics_trend,
      chemistry_trend: values.chemistry_trend,
      biology_trend: values.biology_trend,
      attendance_percentage: values.attendance_percentage,
      homework_completion_percentage: values.homework_completion_percentage,
      weekly_study_hours: values.weekly_study_hours,
      practical_performance: values.practical_performance,
      mock_exam_average: values.mock_exam_average,
      preferred_subjects: preferredSubjects.join(', '),
      career_interest: values.career_interest,
      learning_resource_access: values.learning_resource_access,
      teacher_support_level: values.teacher_support_level,
      student_preferred_combination: values.student_preferred_combination,
    };

    try {
      const { data, latencyMs } = await predictCombination(features);
      setResult({
        recordId: `MA-${Date.now().toString().slice(-6)}`,
        studentId: values.studentId,
        studentName: values.studentName,
        currentClass: values.currentClass,
        createdAt: new Date().toISOString(),
        latencyMs,
        features,
        response: data,
        saved: false,
      });
      showToast({
        type: 'success',
        title: `Live Model A result received (${data.top_recommendation})`,
        description: `Returned by FastAPI backend in ${latencyMs} ms. Review before saving.`,
      });
    } catch (err) {
      if (err instanceof ApiError) {
        setApiError({ message: err.message, details: err.details });
      } else {
        setApiError({ message: 'An unexpected error occurred while calling Model A.' });
      }
      showToast({
        type: 'error',
        title: 'Model A prediction failed',
        description: 'No prediction was recorded or simulated.',
      });
    } finally {
      window.clearTimeout(slowTimer);
      setIsSubmitting(false);
      setIsSlowRequest(false);
    }
  };

  const handleSaveResult = async () => {
    if (!result || result.saved) return;
    const topRec = result.response.recommendations.find(
      (r) => r.combination === result.response.top_recommendation,
    );
    const saveRes = await savePrediction({
      id: result.recordId,
      studentId: result.studentId,
      studentName: result.studentName,
      studentClass: 'S3',
      modelType: 'Model A',
      createdAt: result.createdAt,
      performedBy: user?.name ?? 'Staff User',
      performedByRole: user?.roleId ?? 'director_of_studies',
      reviewStatus: 'Pending Review',
      outcomeSummary: `Top: ${result.response.top_recommendation}`,
      mainProbabilityPct:
        topRec?.probability_percentage ??
        result.response.recommendations[0]?.probability_percentage ??
        0,
      isLiveApiResult: true,
      requestPayload: result.features,
      responsePayload: result.response,
    });
    if (!saveRes.ok) {
      showToast({
        type: 'error',
        title: 'Could not save prediction',
        description: saveRes.error,
      });
      return;
    }
    setResult((prev) => (prev ? { ...prev, saved: true } : null));
    showToast({
      type: 'success',
      title: 'Prediction saved',
      description: 'Marked as Pending Review for mandatory educator sign-off.',
    });
  };

  const topComboMeta = result
    ? A_LEVEL_COMBINATIONS.find((c) => c.code === result.response.top_recommendation)
    : undefined;

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 no-print">
        <div>
          <p className="text-xs text-[#64748B] dark:text-slate-400">
            1. Pick a student (or type marks) · 2. Click Get Recommendations · 3. Save or download PDF
          </p>
          <h2 className="mt-1 font-display text-2xl font-semibold tracking-tight text-[#080B0A] dark:text-[#F1F5F3]">
            Choose Best A-Level Combination
          </h2>
        </div>

        <div className="w-full md:w-72">
          <label className="block text-[11px] font-medium text-[#64748B] dark:text-slate-400 mb-1">
            Auto-fill from saved S3 students
          </label>
          <select
            value={selectedStudentId}
            onChange={(e) => applyStudentProfile(e.target.value)}
            className="w-full rounded-lg border border-[#CBD5D0] dark:border-[#2A3530] bg-white dark:bg-[#101513] px-3 py-2 text-sm outline-none"
          >
            <option value="">Choose an S3 student...</option>
            {s3Students.map((s) => (
              <option key={s.id} value={s.id}>
                {s.fullName} ({s.id})
              </option>
            ))}
          </select>
        </div>
      </div>

      {status.state !== 'connected' && (
        <div className="no-print">
          <BackendStatusBanner />
        </div>
      )}

      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        {/* Form Column */}
        <form
          onSubmit={form.handleSubmit(onSubmit)}
          className="xl:col-span-7 space-y-6 no-print"
        >
          {/* Section 1: Student Info */}
          <section className="rounded-xl border border-[#E2E7E4] dark:border-[#222B27] bg-white dark:bg-[#101513] p-5 sm:p-6 space-y-4">
            <h3 className="text-base font-semibold text-[#080B0A] dark:text-[#F1F5F3]">
              01. Student Information
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              <div>
                <label className="block text-xs font-medium mb-1">Student ID</label>
                <input
                  {...form.register('studentId')}
                  placeholder="ESB-2026-001"
                  className="w-full rounded-lg border border-[#CBD5D0] dark:border-[#2A3530] bg-white dark:bg-[#080B0A] px-3 py-2 text-sm font-mono outline-none"
                />
                {form.formState.errors.studentId && (
                  <p className="mt-1 text-xs text-red-600">
                    {form.formState.errors.studentId.message}
                  </p>
                )}
              </div>
              <div className="sm:col-span-2 lg:col-span-1">
                <label className="block text-xs font-medium mb-1">Full Name</label>
                <input
                  {...form.register('studentName')}
                  placeholder="Student name"
                  className="w-full rounded-lg border border-[#CBD5D0] dark:border-[#2A3530] bg-white dark:bg-[#080B0A] px-3 py-2 text-sm outline-none"
                />
                {form.formState.errors.studentName && (
                  <p className="mt-1 text-xs text-red-600">
                    {form.formState.errors.studentName.message}
                  </p>
                )}
              </div>
              <div>
                <label className="block text-xs font-medium mb-1">Class</label>
                <input
                  {...form.register('currentClass')}
                  className="w-full rounded-lg border border-[#CBD5D0] dark:border-[#2A3530] bg-white dark:bg-[#080B0A] px-3 py-2 text-sm outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-medium mb-1">Gender</label>
                <select
                  {...form.register('gender')}
                  className="w-full rounded-lg border border-[#CBD5D0] dark:border-[#2A3530] bg-white dark:bg-[#080B0A] px-3 py-2 text-sm outline-none"
                >
                  {GENDER_OPTIONS.map((g) => (
                    <option key={g} value={g}>
                      {g}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          </section>

          {/* Section 2: Subject Marks & Trends */}
          <section className="rounded-xl border border-[#E2E7E4] dark:border-[#222B27] bg-white dark:bg-[#101513] p-5 sm:p-6 space-y-4">
            <div>
              <h3 className="text-base font-semibold text-[#080B0A] dark:text-[#F1F5F3]">
                02. O-Level Academic Performance &amp; Trends
              </h3>
              <p className="text-xs text-[#64748B] dark:text-slate-400 mt-0.5">
                Enter subject marks on a 0–100 scale and recent directional trends.
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              {(
                [
                  { name: 'mathematics_mark', label: 'Mathematics (%)' },
                  { name: 'physics_mark', label: 'Physics (%)' },
                  { name: 'chemistry_mark', label: 'Chemistry (%)' },
                  { name: 'biology_mark', label: 'Biology (%)' },
                  { name: 'computer_science_mark', label: 'Computer Science (%)' },
                  { name: 'english_mark', label: 'English (%)' },
                  { name: 'geography_mark', label: 'Geography (%)' },
                  { name: 'history_mark', label: 'History (%)' },
                ] as const
              ).map((field) => (
                <div key={field.name}>
                  <label className="block text-xs font-medium mb-1">{field.label}</label>
                  <input
                    type="number"
                    step="0.5"
                    min="0"
                    max="100"
                    {...form.register(field.name)}
                    className="w-full rounded-lg border border-[#CBD5D0] dark:border-[#2A3530] bg-white dark:bg-[#080B0A] px-3 py-2 text-sm font-mono tabular-nums outline-none"
                  />
                  {form.formState.errors[field.name] && (
                    <p className="mt-1 text-xs text-red-600">
                      {form.formState.errors[field.name]?.message}
                    </p>
                  )}
                </div>
              ))}
            </div>

            <div className="pt-3 border-t border-[#E2E7E4] dark:border-[#222B27] grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              {(
                [
                  { name: 'mathematics_trend', label: 'Math Trend' },
                  { name: 'physics_trend', label: 'Physics Trend' },
                  { name: 'chemistry_trend', label: 'Chemistry Trend' },
                  { name: 'biology_trend', label: 'Biology Trend' },
                ] as const
              ).map((field) => (
                <div key={field.name}>
                  <label className="block text-xs font-medium mb-1">{field.label}</label>
                  <select
                    {...form.register(field.name)}
                    className="w-full rounded-lg border border-[#CBD5D0] dark:border-[#2A3530] bg-white dark:bg-[#080B0A] px-3 py-2 text-sm outline-none"
                  >
                    {TREND_OPTIONS.map((t) => (
                      <option key={t} value={t}>
                        {t}
                      </option>
                    ))}
                  </select>
                </div>
              ))}
            </div>
          </section>

          {/* Section 3: Engagement & Assessments */}
          <section className="rounded-xl border border-[#E2E7E4] dark:border-[#222B27] bg-white dark:bg-[#101513] p-5 sm:p-6 space-y-4">
            <h3 className="text-base font-semibold text-[#080B0A] dark:text-[#F1F5F3]">
              03. Academic Engagement &amp; Support Context
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              <div>
                <label className="block text-xs font-medium mb-1">Attendance (%)</label>
                <input
                  type="number"
                  min="0"
                  max="100"
                  {...form.register('attendance_percentage')}
                  className="w-full rounded-lg border border-[#CBD5D0] dark:border-[#2A3530] bg-white dark:bg-[#080B0A] px-3 py-2 text-sm font-mono tabular-nums outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-medium mb-1">Homework Completion (%)</label>
                <input
                  type="number"
                  min="0"
                  max="100"
                  {...form.register('homework_completion_percentage')}
                  className="w-full rounded-lg border border-[#CBD5D0] dark:border-[#2A3530] bg-white dark:bg-[#080B0A] px-3 py-2 text-sm font-mono tabular-nums outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-medium mb-1">Weekly Study Hours</label>
                <input
                  type="number"
                  min="0"
                  max="80"
                  step="0.5"
                  {...form.register('weekly_study_hours')}
                  className="w-full rounded-lg border border-[#CBD5D0] dark:border-[#2A3530] bg-white dark:bg-[#080B0A] px-3 py-2 text-sm font-mono tabular-nums outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-medium mb-1">Practical Performance (%)</label>
                <input
                  type="number"
                  min="0"
                  max="100"
                  {...form.register('practical_performance')}
                  className="w-full rounded-lg border border-[#CBD5D0] dark:border-[#2A3530] bg-white dark:bg-[#080B0A] px-3 py-2 text-sm font-mono tabular-nums outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-medium mb-1">Mock Exam Average (%)</label>
                <input
                  type="number"
                  min="0"
                  max="100"
                  {...form.register('mock_exam_average')}
                  className="w-full rounded-lg border border-[#CBD5D0] dark:border-[#2A3530] bg-white dark:bg-[#080B0A] px-3 py-2 text-sm font-mono tabular-nums outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-medium mb-1">Learning Resource Access</label>
                <select
                  {...form.register('learning_resource_access')}
                  className="w-full rounded-lg border border-[#CBD5D0] dark:border-[#2A3530] bg-white dark:bg-[#080B0A] px-3 py-2 text-sm outline-none"
                >
                  {LEVEL_OPTIONS.map((l) => (
                    <option key={l} value={l}>
                      {l}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium mb-1">Teacher Support Level</label>
                <select
                  {...form.register('teacher_support_level')}
                  className="w-full rounded-lg border border-[#CBD5D0] dark:border-[#2A3530] bg-white dark:bg-[#080B0A] px-3 py-2 text-sm outline-none"
                >
                  {LEVEL_OPTIONS.map((l) => (
                    <option key={l} value={l}>
                      {l}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          </section>

          {/* Section 4: Preferences */}
          <section className="rounded-xl border border-[#E2E7E4] dark:border-[#222B27] bg-white dark:bg-[#101513] p-5 sm:p-6 space-y-4">
            <h3 className="text-base font-semibold text-[#080B0A] dark:text-[#F1F5F3]">
              04. Student Preferences &amp; Career Direction
            </h3>

            <div>
              <label className="block text-xs font-medium mb-2">
                Preferred Subjects (Select one or more)
              </label>
              <div className="flex flex-wrap gap-2">
                {SUBJECT_INTEREST_OPTIONS.map((subject) => {
                  const selected = preferredSubjects.includes(subject);
                  return (
                    <button
                      key={subject}
                      type="button"
                      onClick={() => toggleSubject(subject)}
                      className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                        selected
                          ? 'border-[#064E3B] bg-[#064E3B] text-white'
                          : 'border-[#CBD5D0] dark:border-[#2A3530] text-[#080B0A] dark:text-[#F1F5F3] hover:bg-[#F5F7F6] dark:hover:bg-[#161D1A]'
                      }`}
                    >
                      {selected && <Check className="h-3.5 w-3.5" />}
                      {subject}
                    </button>
                  );
                })}
              </div>
              {subjectError && <p className="mt-1.5 text-xs text-red-600">{subjectError}</p>}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2">
              <div>
                <label className="block text-xs font-medium mb-1">Career Interest</label>
                <select
                  {...form.register('career_interest')}
                  className="w-full rounded-lg border border-[#CBD5D0] dark:border-[#2A3530] bg-white dark:bg-[#080B0A] px-3 py-2 text-sm outline-none"
                >
                  {CAREER_INTEREST_OPTIONS.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium mb-1">
                  Student-Preferred Combination
                </label>
                <select
                  {...form.register('student_preferred_combination')}
                  className="w-full rounded-lg border border-[#CBD5D0] dark:border-[#2A3530] bg-white dark:bg-[#080B0A] px-3 py-2 text-sm outline-none"
                >
                  {COMBINATION_CODES.map((code) => (
                    <option key={code} value={code}>
                      {code}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          </section>

          {apiError && (
            <div
              role="alert"
              className="rounded-xl border border-red-300 dark:border-red-900 bg-red-50 dark:bg-red-950/30 p-4 text-sm text-red-800 dark:text-red-200 space-y-1.5"
            >
              <div className="flex items-start gap-2.5 font-semibold">
                <AlertCircle className="h-4.5 w-4.5 shrink-0 mt-0.5" />
                <span>{apiError.message}</span>
              </div>
              {apiError.details && apiError.details.length > 0 && (
                <ul className="list-disc pl-7 text-xs space-y-0.5">
                  {apiError.details.map((d) => (
                    <li key={d}>{d}</li>
                  ))}
                </ul>
              )}
            </div>
          )}

          <div className="flex flex-wrap items-center gap-3">
            <button
              type="submit"
              disabled={isSubmitting}
              className="inline-flex items-center justify-center gap-2 rounded-lg bg-[#064E3B] hover:bg-[#04392B] disabled:opacity-60 text-white font-semibold px-6 py-2.5 text-sm transition-colors"
            >
              {isSubmitting ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Getting recommendations...
                </>
              ) : (
                <>
                  <Compass className="h-4 w-4" />
                  Get Recommendations
                </>
              )}
            </button>
            {isSubmitting && isSlowRequest && (
              <span className="text-xs text-[#64748B] dark:text-slate-400">
                Waking Render backend instance—please wait...
              </span>
            )}
          </div>
        </form>

        {/* Live Result Column */}
        <div className="xl:col-span-5 xl:sticky xl:top-22 space-y-5">
          {!result ? (
            <div className="rounded-xl border border-dashed border-[#CBD5D0] dark:border-[#2A3530] bg-white/70 dark:bg-[#101513]/70 p-8 text-center">
              <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl bg-[#064E3B]/10 dark:bg-[#064E3B]/35 text-[#064E3B] dark:text-[#D4AF37]">
                <Compass className="h-6 w-6" />
              </div>
              <h3 className="mt-4 text-base font-semibold text-[#080B0A] dark:text-[#F1F5F3]">
                Awaiting live prediction
              </h3>
              <p className="mt-1.5 text-sm text-[#64748B] dark:text-slate-400 leading-relaxed">
                Complete the 23-feature O-Level form and submit to receive real ranked combination
                probabilities directly from the FastAPI backend.
              </p>
            </div>
          ) : (
            <div className="rounded-xl border border-[#E2E7E4] dark:border-[#222B27] bg-white dark:bg-[#101513] p-6 space-y-6 print-card">
              <div className="flex items-start justify-between gap-4 border-b border-[#E2E7E4] dark:border-[#222B27] pb-4">
                <div>
                  <p className="text-xs text-[#64748B] dark:text-slate-400">
                    {result.response.model} · Ref {result.recordId} · {result.latencyMs} ms
                  </p>
                  <h3 className="mt-1 font-display text-2xl font-semibold text-[#064E3B] dark:text-[#F6E2A0]">
                    Top Recommendation: {result.response.top_recommendation}
                  </h3>
                  {topComboMeta && (
                    <p className="mt-1 text-sm text-[#080B0A] dark:text-[#F1F5F3]">
                      {topComboMeta.name}
                    </p>
                  )}
                  <p className="mt-0.5 text-xs text-[#64748B] dark:text-slate-400">
                    Student: {result.studentName} ({result.studentId})
                  </p>
                </div>
              </div>

              {/* Ranked Probability Chart */}
              <div>
                <h4 className="text-xs font-semibold text-[#64748B] dark:text-slate-400 mb-3">
                  Ranked Combination Probabilities (Live Model Output)
                </h4>
                <div className="h-56 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart
                      data={result.response.recommendations}
                      layout="vertical"
                      margin={{ top: 0, right: 20, left: 4, bottom: 0 }}
                    >
                      <CartesianGrid strokeDasharray="3 3" stroke="rgba(100,116,139,0.2)" />
                      <XAxis
                        type="number"
                        domain={[0, 100]}
                        tickFormatter={(v) => `${v}%`}
                        tick={{ fill: '#64748B', fontSize: 11 }}
                      />
                      <YAxis
                        type="category"
                        dataKey="combination"
                        width={46}
                        tick={{ fill: '#64748B', fontSize: 12, fontWeight: 600 }}
                      />
                      <Tooltip
                        formatter={(value) => [`${Number(value).toFixed(1)}%`, 'Probability']}
                      />
                      <Bar dataKey="probability_percentage" radius={[0, 4, 4, 0]}>
                        {result.response.recommendations.map((entry, idx) => (
                          <Cell
                            key={entry.combination}
                            fill={idx === 0 ? '#064E3B' : idx === 1 ? '#D4AF37' : '#64748B'}
                          />
                        ))}
                      </Bar>
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </div>

              {/* Ranked Table */}
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead className="border-b border-[#E2E7E4] dark:border-[#222B27] text-xs text-[#64748B] dark:text-slate-400">
                    <tr>
                      <th className="py-2 text-left">Rank</th>
                      <th className="py-2 text-left">Combination</th>
                      <th className="py-2 text-right">Probability</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E2E7E4] dark:divide-[#222B27]">
                    {result.response.recommendations.map((rec, idx) => {
                      const info = A_LEVEL_COMBINATIONS.find((c) => c.code === rec.combination);
                      return (
                        <tr key={rec.combination}>
                          <td className="py-2 font-mono text-xs text-[#64748B] tabular-nums">
                            #{idx + 1}
                          </td>
                          <td className="py-2">
                            <span className="font-semibold text-[#080B0A] dark:text-[#F1F5F3]">
                              {rec.combination}
                            </span>
                            {info && (
                              <span className="ml-2 text-xs text-[#64748B] dark:text-slate-400">
                                {info.name}
                              </span>
                            )}
                          </td>
                          <td className="py-2 text-right font-mono font-semibold text-[#064E3B] dark:text-emerald-300 tabular-nums">
                            {rec.probability_percentage.toFixed(1)}%
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>

              {/* Interpretation */}
              <div className="rounded-lg bg-[#F5F7F6] dark:bg-[#161D1A] p-4 text-xs leading-relaxed text-[#475569] dark:text-slate-300 space-y-1.5">
                <p className="font-semibold text-[#080B0A] dark:text-[#F1F5F3]">
                  How to interpret this estimate
                </p>
                <p>
                  Model A is a multi-class classifier. A probability score (such as{' '}
                  {result.response.recommendations[0]?.probability_percentage.toFixed(1)}%) reflects
                  relative model preference among the six combinations—it is{' '}
                  <strong>not</strong> a guaranteed probability that the student will succeed in{' '}
                  {result.response.top_recommendation}.
                </p>
                {topComboMeta && <p>Pathway focus: {topComboMeta.pathway}.</p>}
              </div>

              <DisclaimerNote text={result.response.notice} />

              {/* Actions */}
              <div className="flex flex-wrap items-center gap-2.5 pt-2 no-print">
                <button
                  type="button"
                  onClick={handleSaveResult}
                  disabled={result.saved}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-[#064E3B] hover:bg-[#04392B] disabled:opacity-60 text-white px-4 py-2 text-xs font-medium transition-colors"
                >
                  <BookmarkCheck className="h-4 w-4" />
                  {result.saved ? 'Saved to History' : 'Save Prediction'}
                </button>
                <button
                  type="button"
                  onClick={() =>
                    downloadModelAReport({
                      recordId: result.recordId,
                      studentId: result.studentId,
                      studentName: result.studentName,
                      currentClass: result.currentClass,
                      performedBy: user?.name ?? 'Staff User',
                      createdAt: result.createdAt,
                      features: result.features,
                      response: result.response,
                    })
                  }
                  className="inline-flex items-center gap-1.5 rounded-lg border border-[#E2E7E4] dark:border-[#222B27] px-3.5 py-2 text-xs font-medium hover:bg-[#F5F7F6] dark:hover:bg-[#161D1A]"
                >
                  <Download className="h-4 w-4" />
                  PDF Report
                </button>
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-[#E2E7E4] dark:border-[#222B27] px-3.5 py-2 text-xs font-medium hover:bg-[#F5F7F6] dark:hover:bg-[#161D1A]"
                >
                  <Printer className="h-4 w-4" />
                  Print
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
