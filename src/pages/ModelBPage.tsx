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
  ReferenceLine,
} from 'recharts';
import {
  TrendingUp,
  Loader2,
  AlertCircle,
  BookmarkCheck,
  Download,
  Printer,
  HeartHandshake,
  CheckCircle2,
} from 'lucide-react';
import {
  A_LEVEL_CLASS_OPTIONS,
  COMBINATION_CODES,
  GENDER_OPTIONS,
  LEVEL_OPTIONS,
  SCHOOL_DEFAULTS,
  TREND_OPTIONS,
} from '../config/constants';
import { useAppData } from '../context/AppDataContext';
import { useAuth } from '../context/AuthContext';
import { useApiStatus } from '../context/ApiStatusContext';
import { useToast } from '../components/ui/Toast';
import { ApiError, predictSuccess } from '../services/api';
import { downloadModelBReport } from '../services/pdfReport';
import { BackendStatusBanner } from '../components/ui/BackendStatusBanner';
import { DisclaimerNote } from '../components/ui/DisclaimerNote';
import type { ModelBFeatures, ModelBResponse } from '../types';

const scoreSchema = z.coerce
  .number({ message: 'Enter a valid number' })
  .min(0, 'Must be 0–100')
  .max(100, 'Must be 0–100');

const modelBSchema = z.object({
  studentId: z.string().trim().min(1, 'Student ID is required'),
  studentName: z.string().trim().min(1, 'Student name is required'),
  gender: z.enum(['Male', 'Female']),
  current_class: z.enum(['S4', 'S5', 'S6']),
  current_combination: z.string().min(1, 'Select combination'),
  mathematics_average: scoreSchema,
  physics_average: scoreSchema,
  chemistry_average: scoreSchema,
  biology_average: scoreSchema,
  computer_science_average: scoreSchema,
  english_average: scoreSchema,
  continuous_assessment_average: scoreSchema,
  mock_exam_average: scoreSchema,
  practical_average: scoreSchema,
  attendance_percentage: scoreSchema,
  homework_completion_percentage: scoreSchema,
  weekly_study_hours: z.coerce.number().min(0, 'Must be 0+').max(80, 'Max 80 hrs/week'),
  past_paper_practice_hours: z.coerce.number().min(0, 'Must be 0+').max(60, 'Max 60 hrs/week'),
  learning_resource_access: z.enum(['High', 'Medium', 'Low']),
  teacher_support_level: z.enum(['High', 'Medium', 'Low']),
  performance_trend: z.enum(['Improving', 'Stable', 'Declining']),
});

type ModelBFormValues = z.infer<typeof modelBSchema>;

export function ModelBPage() {
  const [searchParams] = useSearchParams();
  const { students, savePrediction } = useAppData();
  const { user } = useAuth();
  const { status } = useApiStatus();
  const { showToast } = useToast();

  const aLevelStudents = students.filter((s) => s.currentClass !== 'S3');
  const [selectedStudentId, setSelectedStudentId] = useState<string>('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isSlowRequest, setIsSlowRequest] = useState(false);
  const [apiError, setApiError] = useState<{ message: string; details?: string[] } | null>(null);
  const [result, setResult] = useState<{
    recordId: string;
    studentId: string;
    studentName: string;
    createdAt: string;
    latencyMs: number;
    features: ModelBFeatures;
    response: ModelBResponse;
    saved: boolean;
  } | null>(null);

  const form = useForm<ModelBFormValues>({
    resolver: zodResolver(modelBSchema) as Resolver<ModelBFormValues>,
    defaultValues: {
      studentId: '',
      studentName: '',
      gender: 'Female',
      current_class: 'S6',
      current_combination: 'PCM',
      mathematics_average: 68,
      physics_average: 64,
      chemistry_average: 62,
      biology_average: 60,
      computer_science_average: 70,
      english_average: 70,
      continuous_assessment_average: 66,
      mock_exam_average: 63,
      practical_average: 67,
      attendance_percentage: 89,
      homework_completion_percentage: 80,
      weekly_study_hours: 15,
      past_paper_practice_hours: 5,
      learning_resource_access: 'Medium',
      teacher_support_level: 'High',
      performance_trend: 'Stable',
    },
  });

  const applyStudentProfile = (studentId: string) => {
    setSelectedStudentId(studentId);
    const st = students.find((s) => s.id === studentId);
    if (!st || st.currentClass === 'S3') return;
    const rec = st.aLevelRecord;
    form.reset({
      studentId: st.id,
      studentName: st.fullName,
      gender: st.gender,
      current_class: st.currentClass,
      current_combination: rec?.current_combination ?? st.currentCombination ?? 'PCM',
      mathematics_average: rec?.mathematics_average ?? 65,
      physics_average: rec?.physics_average ?? 65,
      chemistry_average: rec?.chemistry_average ?? 65,
      biology_average: rec?.biology_average ?? 65,
      computer_science_average: rec?.computer_science_average ?? 65,
      english_average: rec?.english_average ?? 65,
      continuous_assessment_average: rec?.continuous_assessment_average ?? 65,
      mock_exam_average: rec?.mock_exam_average ?? 62,
      practical_average: rec?.practical_average ?? 66,
      attendance_percentage: rec?.attendance_percentage ?? 88,
      homework_completion_percentage: rec?.homework_completion_percentage ?? 80,
      weekly_study_hours: rec?.weekly_study_hours ?? 14,
      past_paper_practice_hours: rec?.past_paper_practice_hours ?? 4,
      learning_resource_access: rec?.learning_resource_access ?? 'Medium',
      teacher_support_level: rec?.teacher_support_level ?? 'Medium',
      performance_trend: rec?.performance_trend ?? 'Stable',
    });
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

  const onSubmit = async (values: ModelBFormValues) => {
    setApiError(null);
    setIsSubmitting(true);
    setIsSlowRequest(false);

    const slowTimer = window.setTimeout(() => setIsSlowRequest(true), 4000);

    const features: ModelBFeatures = {
      gender: values.gender,
      current_class: values.current_class,
      current_combination: values.current_combination,
      mathematics_average: values.mathematics_average,
      physics_average: values.physics_average,
      chemistry_average: values.chemistry_average,
      biology_average: values.biology_average,
      computer_science_average: values.computer_science_average,
      english_average: values.english_average,
      continuous_assessment_average: values.continuous_assessment_average,
      mock_exam_average: values.mock_exam_average,
      practical_average: values.practical_average,
      attendance_percentage: values.attendance_percentage,
      homework_completion_percentage: values.homework_completion_percentage,
      weekly_study_hours: values.weekly_study_hours,
      past_paper_practice_hours: values.past_paper_practice_hours,
      learning_resource_access: values.learning_resource_access,
      teacher_support_level: values.teacher_support_level,
      performance_trend: values.performance_trend,
    };

    try {
      const { data, latencyMs } = await predictSuccess(features);
      setResult({
        recordId: `MB-${Date.now().toString().slice(-6)}`,
        studentId: values.studentId,
        studentName: values.studentName,
        createdAt: new Date().toISOString(),
        latencyMs,
        features,
        response: data,
        saved: false,
      });
      showToast({
        type: 'success',
        title: `Live Model B result received (${data.success_percentage.toFixed(1)}% success est.)`,
        description: `Returned by FastAPI backend in ${latencyMs} ms.`,
      });
    } catch (err) {
      if (err instanceof ApiError) {
        setApiError({ message: err.message, details: err.details });
      } else {
        setApiError({ message: 'An unexpected error occurred while calling Model B.' });
      }
      showToast({
        type: 'error',
        title: 'Model B prediction failed',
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
    const saveRes = await savePrediction({
      id: result.recordId,
      studentId: result.studentId,
      studentName: result.studentName,
      studentClass: result.features.current_class,
      modelType: 'Model B',
      createdAt: result.createdAt,
      performedBy: user?.name ?? 'Staff User',
      performedByRole: user?.roleId ?? 'director_of_studies',
      reviewStatus: 'Pending Review',
      outcomeSummary: result.response.risk_flag
        ? `${result.response.predicted_outcome} · Support suggested`
        : result.response.predicted_outcome,
      mainProbabilityPct: result.response.success_percentage,
      riskFlag: result.response.risk_flag,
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
      description: 'Marked as Pending Review for human academic follow-up.',
    });
  };

  const chartData = result
    ? [
        {
          label: 'Estimated Success',
          value: result.response.success_percentage,
          color: '#064E3B',
        },
        {
          label: 'Estimated Risk',
          value: result.response.risk_percentage,
          color: result.response.risk_flag ? '#D4AF37' : '#64748B',
        },
      ]
    : [];

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 no-print">
        <div>
          <p className="text-xs text-[#64748B] dark:text-slate-400">
            1. Pick a student (or type averages) · 2. Click Check Readiness · 3. Save or download PDF
          </p>
          <h2 className="mt-1 font-display text-2xl font-semibold tracking-tight text-[#080B0A] dark:text-[#F1F5F3]">
            Check National Exam Readiness
          </h2>
        </div>

        <div className="w-full md:w-72">
          <label className="block text-[11px] font-medium text-[#64748B] dark:text-slate-400 mb-1">
            Auto-fill from saved S4–S6 students
          </label>
          <select
            value={selectedStudentId}
            onChange={(e) => applyStudentProfile(e.target.value)}
            className="w-full rounded-lg border border-[#CBD5D0] dark:border-[#2A3530] bg-white dark:bg-[#101513] px-3 py-2 text-sm outline-none"
          >
            <option value="">Choose an S4–S6 student...</option>
            {aLevelStudents.map((s) => (
              <option key={s.id} value={s.id}>
                {s.fullName} · {s.currentClass} {s.currentCombination}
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
        <form onSubmit={form.handleSubmit(onSubmit)} className="xl:col-span-7 space-y-6 no-print">
          {/* Student info */}
          <section className="rounded-xl border border-[#E2E7E4] dark:border-[#222B27] bg-white dark:bg-[#101513] p-5 sm:p-6 space-y-4">
            <h3 className="text-base font-semibold text-[#080B0A] dark:text-[#F1F5F3]">
              01. Student Information
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              <div>
                <label className="block text-xs font-medium mb-1">Student ID</label>
                <input
                  {...form.register('studentId')}
                  placeholder="ESB-2026-005"
                  className="w-full rounded-lg border border-[#CBD5D0] dark:border-[#2A3530] bg-white dark:bg-[#080B0A] px-3 py-2 text-sm font-mono outline-none"
                />
                {form.formState.errors.studentId && (
                  <p className="mt-1 text-xs text-red-600">
                    {form.formState.errors.studentId.message}
                  </p>
                )}
              </div>
              <div className="lg:col-span-2">
                <label className="block text-xs font-medium mb-1">Full Name</label>
                <input
                  {...form.register('studentName')}
                  placeholder="Student full name"
                  className="w-full rounded-lg border border-[#CBD5D0] dark:border-[#2A3530] bg-white dark:bg-[#080B0A] px-3 py-2 text-sm outline-none"
                />
                {form.formState.errors.studentName && (
                  <p className="mt-1 text-xs text-red-600">
                    {form.formState.errors.studentName.message}
                  </p>
                )}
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
              <div>
                <label className="block text-xs font-medium mb-1">Current Class</label>
                <select
                  {...form.register('current_class')}
                  className="w-full rounded-lg border border-[#CBD5D0] dark:border-[#2A3530] bg-white dark:bg-[#080B0A] px-3 py-2 text-sm outline-none"
                >
                  {A_LEVEL_CLASS_OPTIONS.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium mb-1">Current Combination</label>
                <select
                  {...form.register('current_combination')}
                  className="w-full rounded-lg border border-[#CBD5D0] dark:border-[#2A3530] bg-white dark:bg-[#080B0A] px-3 py-2 text-sm outline-none"
                >
                  {COMBINATION_CODES.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          </section>

          {/* Subject Averages */}
          <section className="rounded-xl border border-[#E2E7E4] dark:border-[#222B27] bg-white dark:bg-[#101513] p-5 sm:p-6 space-y-4">
            <h3 className="text-base font-semibold text-[#080B0A] dark:text-[#F1F5F3]">
              02. Subject Averages (0–100)
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {(
                [
                  { name: 'mathematics_average', label: 'Mathematics Average (%)' },
                  { name: 'physics_average', label: 'Physics Average (%)' },
                  { name: 'chemistry_average', label: 'Chemistry Average (%)' },
                  { name: 'biology_average', label: 'Biology Average (%)' },
                  { name: 'computer_science_average', label: 'Computer Science Avg (%)' },
                  { name: 'english_average', label: 'English Average (%)' },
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
          </section>

          {/* Assessment Performance */}
          <section className="rounded-xl border border-[#E2E7E4] dark:border-[#222B27] bg-white dark:bg-[#101513] p-5 sm:p-6 space-y-4">
            <h3 className="text-base font-semibold text-[#080B0A] dark:text-[#F1F5F3]">
              03. Assessment Performance
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div>
                <label className="block text-xs font-medium mb-1">Continuous Assessment (%)</label>
                <input
                  type="number"
                  step="0.5"
                  min="0"
                  max="100"
                  {...form.register('continuous_assessment_average')}
                  className="w-full rounded-lg border border-[#CBD5D0] dark:border-[#2A3530] bg-white dark:bg-[#080B0A] px-3 py-2 text-sm font-mono tabular-nums outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-medium mb-1">Mock Examination (%)</label>
                <input
                  type="number"
                  step="0.5"
                  min="0"
                  max="100"
                  {...form.register('mock_exam_average')}
                  className="w-full rounded-lg border border-[#CBD5D0] dark:border-[#2A3530] bg-white dark:bg-[#080B0A] px-3 py-2 text-sm font-mono tabular-nums outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-medium mb-1">Practical Average (%)</label>
                <input
                  type="number"
                  step="0.5"
                  min="0"
                  max="100"
                  {...form.register('practical_average')}
                  className="w-full rounded-lg border border-[#CBD5D0] dark:border-[#2A3530] bg-white dark:bg-[#080B0A] px-3 py-2 text-sm font-mono tabular-nums outline-none"
                />
              </div>
            </div>
          </section>

          {/* Engagement */}
          <section className="rounded-xl border border-[#E2E7E4] dark:border-[#222B27] bg-white dark:bg-[#101513] p-5 sm:p-6 space-y-4">
            <h3 className="text-base font-semibold text-[#080B0A] dark:text-[#F1F5F3]">
              04. Academic Engagement &amp; Study Habits
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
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
                <label className="block text-xs font-medium mb-1">Past-Paper Hours/wk</label>
                <input
                  type="number"
                  min="0"
                  max="60"
                  step="0.5"
                  {...form.register('past_paper_practice_hours')}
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
              <div className="sm:col-span-2">
                <label className="block text-xs font-medium mb-1">Overall Performance Trend</label>
                <select
                  {...form.register('performance_trend')}
                  className="w-full rounded-lg border border-[#CBD5D0] dark:border-[#2A3530] bg-white dark:bg-[#080B0A] px-3 py-2 text-sm outline-none"
                >
                  {TREND_OPTIONS.map((t) => (
                    <option key={t} value={t}>
                      {t}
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
                  Checking readiness...
                </>
              ) : (
                <>
                  <TrendingUp className="h-4 w-4" />
                  Check Readiness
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

        {/* Result Column */}
        <div className="xl:col-span-5 xl:sticky xl:top-22 space-y-5">
          {!result ? (
            <div className="rounded-xl border border-dashed border-[#CBD5D0] dark:border-[#2A3530] bg-white/70 dark:bg-[#101513]/70 p-8 text-center">
              <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl bg-[#064E3B]/10 dark:bg-[#064E3B]/35 text-[#064E3B] dark:text-[#D4AF37]">
                <TrendingUp className="h-6 w-6" />
              </div>
              <h3 className="mt-4 text-base font-semibold text-[#080B0A] dark:text-[#F1F5F3]">
                Awaiting live readiness estimate
              </h3>
              <p className="mt-1.5 text-sm text-[#64748B] dark:text-slate-400 leading-relaxed">
                Complete the 19-feature A-Level form to query Model B directly on the FastAPI
                backend. Probabilities and risk flags are never simulated.
              </p>
            </div>
          ) : (
            <div className="rounded-xl border border-[#E2E7E4] dark:border-[#222B27] bg-white dark:bg-[#101513] p-6 space-y-6 print-card">
              <div className="border-b border-[#E2E7E4] dark:border-[#222B27] pb-4">
                <p className="text-xs text-[#64748B] dark:text-slate-400">
                  {result.response.model} · Ref {result.recordId} · {result.latencyMs} ms
                </p>
                <div className="mt-1.5 flex items-center gap-2.5">
                  {result.response.risk_flag ? (
                    <HeartHandshake className="h-6 w-6 text-[#B8962E] dark:text-[#D4AF37] shrink-0" />
                  ) : (
                    <CheckCircle2 className="h-6 w-6 text-[#064E3B] dark:text-emerald-400 shrink-0" />
                  )}
                  <h3 className="font-display text-xl font-semibold text-[#080B0A] dark:text-[#F1F5F3]">
                    {result.response.risk_flag
                      ? 'Additional Academic Support Suggested'
                      : 'Standard Monitoring Trajectory'}
                  </h3>
                </div>
                <p className="mt-1 text-xs text-[#64748B] dark:text-slate-400">
                  {result.studentName} ({result.studentId}) · {result.features.current_class}{' '}
                  {result.features.current_combination} · Predicted outcome:{' '}
                  <strong className="text-[#080B0A] dark:text-[#F1F5F3]">
                    {result.response.predicted_outcome}
                  </strong>
                </p>
              </div>

              <div className="grid grid-cols-3 gap-3">
                <div className="rounded-lg bg-[#F5F7F6] dark:bg-[#161D1A] p-3.5">
                  <p className="text-[11px] text-[#64748B] dark:text-slate-400">Success Est.</p>
                  <p className="mt-1 font-mono text-xl font-semibold text-[#064E3B] dark:text-emerald-300 tabular-nums">
                    {result.response.success_percentage.toFixed(1)}%
                  </p>
                </div>
                <div className="rounded-lg bg-[#F5F7F6] dark:bg-[#161D1A] p-3.5">
                  <p className="text-[11px] text-[#64748B] dark:text-slate-400">Risk Est.</p>
                  <p className="mt-1 font-mono text-xl font-semibold text-[#9A7A16] dark:text-[#D4AF37] tabular-nums">
                    {result.response.risk_percentage.toFixed(1)}%
                  </p>
                </div>
                <div className="rounded-lg bg-[#F5F7F6] dark:bg-[#161D1A] p-3.5">
                  <p className="text-[11px] text-[#64748B] dark:text-slate-400">Exp. Threshold</p>
                  <p className="mt-1 font-mono text-xl font-semibold text-[#080B0A] dark:text-[#F1F5F3] tabular-nums">
                    {(result.response.risk_threshold * 100).toFixed(1)}%
                  </p>
                </div>
              </div>

              <div>
                <h4 className="text-xs font-semibold text-[#64748B] dark:text-slate-400 mb-3">
                  Probability Comparison vs. Experimental Risk Threshold
                </h4>
                <div className="h-52 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={chartData} margin={{ top: 10, right: 20, left: -12, bottom: 0 }}>
                      <CartesianGrid strokeDasharray="3 3" stroke="rgba(100,116,139,0.2)" />
                      <XAxis dataKey="label" tick={{ fill: '#64748B', fontSize: 12 }} />
                      <YAxis
                        domain={[0, 100]}
                        tickFormatter={(v) => `${v}%`}
                        tick={{ fill: '#64748B', fontSize: 11 }}
                      />
                      <Tooltip formatter={(v) => [`${Number(v).toFixed(1)}%`, 'Probability']} />
                      <ReferenceLine
                        y={result.response.risk_threshold * 100}
                        stroke="#B8962E"
                        strokeDasharray="4 4"
                        label={{
                          value: `Threshold ${(result.response.risk_threshold * 100).toFixed(1)}%`,
                          fill: '#9A7A16',
                          fontSize: 10,
                          position: 'insideTopRight',
                        }}
                      />
                      <Bar dataKey="value" radius={[6, 6, 0, 0]} maxBarSize={72}>
                        {chartData.map((d) => (
                          <Cell key={d.label} fill={d.color} />
                        ))}
                      </Bar>
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </div>

              {/* Constructive Support Suggestions */}
              <div className="rounded-lg bg-[#F5F7F6] dark:bg-[#161D1A] p-4 space-y-2">
                <h4 className="text-xs font-semibold text-[#080B0A] dark:text-[#F1F5F3]">
                  {result.response.risk_flag
                    ? 'Constructive Academic Support Recommendations'
                    : 'Maintenance & Readiness Recommendations'}
                </h4>
                <ul className="space-y-1.5 text-xs text-[#475569] dark:text-slate-300 leading-relaxed list-disc pl-4">
                  {result.response.risk_flag ? (
                    <>
                      <li>Schedule supportive one-on-one tutoring in lower-scoring subjects.</li>
                      <li>Conduct individual academic follow-up with the Class Teacher and DoS.</li>
                      <li>Establish structured weekly past-paper practice with feedback.</li>
                      <li>Review access to laboratory materials, textbooks, and study time.</li>
                      <li>Encourage open teacher consultation without labeling or penalizing.</li>
                    </>
                  ) : (
                    <>
                      <li>Sustain steady attendance and continuous assessment participation.</li>
                      <li>Continue regular timed past-paper review ahead of national exams.</li>
                      <li>Address emerging subject gaps promptly during term check-ins.</li>
                    </>
                  )}
                </ul>
                <p className="text-[11px] text-[#64748B] dark:text-slate-400 pt-1">
                  Support actions are suggested guidance only and are not guaranteed to alter model
                  predictions or exam outcomes.
                </p>
              </div>

              <DisclaimerNote text={result.response.notice} />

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
                    downloadModelBReport({
                      recordId: result.recordId,
                      studentId: result.studentId,
                      studentName: result.studentName,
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
