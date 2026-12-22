import { useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Search, UserPlus, X, Eye, Pencil, Trash2 } from 'lucide-react';
import {
  ALL_CLASS_OPTIONS,
  CAREER_INTEREST_OPTIONS,
  COMBINATION_CODES,
  GENDER_OPTIONS,
  LEVEL_OPTIONS,
  TREND_OPTIONS,
} from '../config/constants';
import { useAppData } from '../context/AppDataContext';
import { useToast } from '../components/ui/Toast';
import { ConfirmDialog } from '../components/ui/ConfirmDialog';
import { EmptyState } from '../components/ui/EmptyState';
import type { Student } from '../types';

const studentSchema = z.object({
  id: z
    .string()
    .trim()
    .min(3, 'Student ID is required (e.g. ESB-2026-013)')
    .max(30, 'Student ID is too long'),
  fullName: z.string().trim().min(2, 'Full name is required'),
  gender: z.enum(['Male', 'Female']),
  currentClass: z.enum(['S3', 'S4', 'S5', 'S6']),
  currentCombination: z.string().optional(),
  dateOfBirth: z.string().optional(),
  careerInterest: z.string().optional(),
  preferredCombo: z.string().optional(),
  learningResourceAccess: z.enum(['High', 'Medium', 'Low']),
  teacherSupportLevel: z.enum(['High', 'Medium', 'Low']),
  overallTrend: z.enum(['Improving', 'Stable', 'Declining']),
});

type StudentFormValues = z.infer<typeof studentSchema>;

export function StudentsPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const { students, predictions, isLoadingData, addStudent, updateStudent, deleteStudent, seedDemoStudents } = useAppData();
  const { showToast } = useToast();
  const [seeding, setSeeding] = useState(false);

  const [query, setQuery] = useState('');
  const [classFilter, setClassFilter] = useState<string>('ALL');
  const [genderFilter, setGenderFilter] = useState<string>('ALL');
  const [modalOpen, setModalOpen] = useState(false);
  const [editingStudent, setEditingStudent] = useState<Student | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Student | null>(null);
  const [formError, setFormError] = useState<string | null>(null);

  const form = useForm<StudentFormValues>({
    resolver: zodResolver(studentSchema),
    defaultValues: {
      id: '',
      fullName: '',
      gender: 'Female',
      currentClass: 'S3',
      currentCombination: 'PCM',
      dateOfBirth: '',
      careerInterest: 'Engineering',
      preferredCombo: 'PCM',
      learningResourceAccess: 'Medium',
      teacherSupportLevel: 'Medium',
      overallTrend: 'Stable',
    },
  });

  const watchedClass = form.watch('currentClass');

  useEffect(() => {
    if (searchParams.get('register') === '1') {
      openCreateModal();
      searchParams.delete('register');
      setSearchParams(searchParams, { replace: true });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searchParams]);

  const openCreateModal = () => {
    setEditingStudent(null);
    setFormError(null);
    form.reset({
      id: `ESB-2026-${String(students.length + 1).padStart(3, '0')}`,
      fullName: '',
      gender: 'Female',
      currentClass: 'S3',
      currentCombination: 'PCM',
      dateOfBirth: '',
      careerInterest: 'Engineering',
      preferredCombo: 'PCM',
      learningResourceAccess: 'Medium',
      teacherSupportLevel: 'Medium',
      overallTrend: 'Stable',
    });
    setModalOpen(true);
  };

  const openEditModal = (student: Student) => {
    setEditingStudent(student);
    setFormError(null);
    form.reset({
      id: student.id,
      fullName: student.fullName,
      gender: student.gender,
      currentClass: student.currentClass,
      currentCombination: student.currentCombination ?? 'PCM',
      dateOfBirth: student.dateOfBirth ?? '',
      careerInterest: student.oLevelRecord?.career_interest ?? 'Engineering',
      preferredCombo: student.oLevelRecord?.student_preferred_combination ?? 'PCM',
      learningResourceAccess:
        student.oLevelRecord?.learning_resource_access ??
        student.aLevelRecord?.learning_resource_access ??
        'Medium',
      teacherSupportLevel:
        student.oLevelRecord?.teacher_support_level ??
        student.aLevelRecord?.teacher_support_level ??
        'Medium',
      overallTrend:
        student.aLevelRecord?.performance_trend ??
        student.oLevelRecord?.mathematics_trend ??
        'Stable',
    });
    setModalOpen(true);
  };

  const onSubmit = async (values: StudentFormValues) => {
    setFormError(null);
    if (editingStudent) {
      const updateRes = await updateStudent(editingStudent.id, {
        fullName: values.fullName,
        gender: values.gender,
        currentClass: values.currentClass,
        currentCombination:
          values.currentClass === 'S3' ? undefined : values.currentCombination || 'PCM',
        dateOfBirth: values.dateOfBirth || undefined,
      });
      if (!updateRes.ok) {
        setFormError(updateRes.error ?? 'Could not update student.');
        return;
      }
      showToast({
        type: 'success',
        title: 'Student updated',
        description: `${values.fullName} (${editingStudent.id}) updated.`,
      });
      setModalOpen(false);
      return;
    }

    const basePayload: Omit<Student, 'createdAt' | 'updatedAt' | 'isDemoData'> = {
      id: values.id,
      fullName: values.fullName,
      gender: values.gender,
      currentClass: values.currentClass,
      currentCombination:
        values.currentClass === 'S3' ? undefined : values.currentCombination || 'PCM',
      dateOfBirth: values.dateOfBirth || undefined,
      ...(values.currentClass === 'S3'
        ? {
            oLevelRecord: {
              mathematics_mark: 70,
              physics_mark: 70,
              chemistry_mark: 70,
              biology_mark: 70,
              computer_science_mark: 70,
              english_mark: 70,
              geography_mark: 70,
              history_mark: 70,
              mathematics_trend: values.overallTrend,
              physics_trend: values.overallTrend,
              chemistry_trend: values.overallTrend,
              biology_trend: values.overallTrend,
              attendance_percentage: 90,
              homework_completion_percentage: 85,
              weekly_study_hours: 14,
              practical_performance: 72,
              mock_exam_average: 70,
              preferred_subjects: ['Mathematics', 'Physics'],
              career_interest: values.careerInterest || 'Engineering',
              learning_resource_access: values.learningResourceAccess,
              teacher_support_level: values.teacherSupportLevel,
              student_preferred_combination: values.preferredCombo || 'PCM',
            },
          }
        : {
            aLevelRecord: {
              current_combination: values.currentCombination || 'PCM',
              mathematics_average: 68,
              physics_average: 66,
              chemistry_average: 66,
              biology_average: 64,
              computer_science_average: 68,
              english_average: 70,
              continuous_assessment_average: 67,
              mock_exam_average: 65,
              practical_average: 68,
              attendance_percentage: 90,
              homework_completion_percentage: 82,
              weekly_study_hours: 14,
              past_paper_practice_hours: 4,
              learning_resource_access: values.learningResourceAccess,
              teacher_support_level: values.teacherSupportLevel,
              performance_trend: values.overallTrend,
            },
          }),
    };

    const result = await addStudent(basePayload);
    if (!result.ok) {
      setFormError(result.error ?? 'Could not register student.');
      return;
    }

    showToast({
      type: 'success',
      title: 'Student registered',
      description: `${values.fullName} saved to the school roster.`,
    });
    setModalOpen(false);
  };

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return students.filter((s) => {
      if (classFilter !== 'ALL' && s.currentClass !== classFilter) return false;
      if (genderFilter !== 'ALL' && s.gender !== genderFilter) return false;
      if (
        q &&
        !s.fullName.toLowerCase().includes(q) &&
        !s.id.toLowerCase().includes(q) &&
        !(s.currentCombination ?? '').toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [students, query, classFilter, genderFilter]);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <p className="text-xs text-[#64748B] dark:text-slate-400">
            {students.length} student{students.length === 1 ? '' : 's'} registered · Persistent institutional roster
          </p>
          <h2 className="mt-1 font-display text-2xl font-semibold tracking-tight text-[#080B0A] dark:text-[#F1F5F3]">
            Student Directory
          </h2>
        </div>

        <button
          type="button"
          onClick={openCreateModal}
          className="inline-flex items-center justify-center gap-2 rounded-lg bg-[#064E3B] hover:bg-[#04392B] text-white px-4 py-2.5 text-sm font-medium transition-colors whitespace-nowrap shrink-0"
        >
          <UserPlus className="h-4 w-4" />
          Register Student
        </button>
      </div>

      {/* Filters Toolbar */}
      <div className="rounded-xl border border-[#E2E7E4] dark:border-[#222B27] bg-white dark:bg-[#101513] p-4 flex flex-col md:flex-row gap-3">
        <div className="relative flex-1 min-w-0">
          <Search className="h-4 w-4 text-[#64748B] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search by student ID, full name, or combination..."
            className="w-full rounded-lg border border-[#CBD5D0] dark:border-[#2A3530] bg-[#F5F7F6] dark:bg-[#080B0A] pl-9 pr-3 py-2 text-sm text-[#080B0A] dark:text-[#F1F5F3] placeholder:text-[#94A3B8] focus:border-[#064E3B] outline-none"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            aria-label="Filter by class"
            value={classFilter}
            onChange={(e) => setClassFilter(e.target.value)}
            className="rounded-lg border border-[#CBD5D0] dark:border-[#2A3530] bg-white dark:bg-[#080B0A] px-3 py-2 text-sm text-[#080B0A] dark:text-[#F1F5F3] outline-none"
          >
            <option value="ALL">All Classes</option>
            {ALL_CLASS_OPTIONS.map((cls) => (
              <option key={cls} value={cls}>
                {cls}
              </option>
            ))}
          </select>

          <select
            aria-label="Filter by gender"
            value={genderFilter}
            onChange={(e) => setGenderFilter(e.target.value)}
            className="rounded-lg border border-[#CBD5D0] dark:border-[#2A3530] bg-white dark:bg-[#080B0A] px-3 py-2 text-sm text-[#080B0A] dark:text-[#F1F5F3] outline-none"
          >
            <option value="ALL">All Genders</option>
            {GENDER_OPTIONS.map((g) => (
              <option key={g} value={g}>
                {g}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Table */}
      {isLoadingData ? (
        <div className="rounded-xl border border-[#E2E7E4] dark:border-[#222B27] bg-white dark:bg-[#101513] p-10 text-center text-sm text-[#64748B]">
          Loading students...
        </div>
      ) : filtered.length === 0 ? (
        <EmptyState
          icon={Search}
          title={students.length === 0 ? 'No students registered yet' : 'No matching students found'}
          description={
            students.length === 0
              ? 'Register your first student or optionally import the 12 sample ESB student records to test Model A and Model B right away.'
              : 'Try adjusting your search query or filters, or register a new student.'
          }
          action={
            students.length === 0 ? (
              <>
                <button
                  type="button"
                  onClick={openCreateModal}
                  className="rounded-lg bg-[#064E3B] hover:bg-[#04392B] text-white px-4 py-2 text-xs font-medium"
                >
                  Register First Student
                </button>
                <button
                  type="button"
                  disabled={seeding}
                  onClick={async () => {
                    setSeeding(true);
                    const res = await seedDemoStudents();
                    setSeeding(false);
                    if (res.ok) {
                      showToast({
                        type: 'success',
                        title: 'Sample roster imported',
                        description: `Added ${res.inserted} sample student records.`,
                      });
                    } else {
                      showToast({
                        type: 'error',
                        title: 'Import failed',
                        description: res.error,
                      });
                    }
                  }}
                  className="rounded-lg border border-[#E2E7E4] dark:border-[#222B27] px-4 py-2 text-xs font-medium hover:bg-[#F5F7F6] dark:hover:bg-[#161D1A] disabled:opacity-50"
                >
                  {seeding ? 'Importing...' : 'Load 12 Sample Students'}
                </button>
              </>
            ) : undefined
          }
        />
      ) : (
        <div className="rounded-xl border border-[#E2E7E4] dark:border-[#222B27] bg-white dark:bg-[#101513] overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-[#E2E7E4] dark:border-[#222B27] bg-[#F5F7F6] dark:bg-[#161D1A] text-xs font-semibold text-[#64748B] dark:text-slate-400">
                <tr>
                  <th className="py-3 px-4">Student ID</th>
                  <th className="py-3 px-4">Full Name</th>
                  <th className="py-3 px-4">Class</th>
                  <th className="py-3 px-4">Gender</th>
                  <th className="py-3 px-4">Pathway / Combo</th>
                  <th className="py-3 px-4 text-right">Attendance</th>
                  <th className="py-3 px-4 text-right">Predictions</th>
                  <th className="py-3 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E2E7E4] dark:divide-[#222B27]">
                {filtered.map((s) => {
                  const attendance =
                    s.oLevelRecord?.attendance_percentage ??
                    s.aLevelRecord?.attendance_percentage ??
                    null;
                  const predCount = predictions.filter((p) => p.studentId === s.id).length;

                  return (
                    <tr
                      key={s.id}
                      className="hover:bg-[#F5F7F6]/70 dark:hover:bg-[#161D1A]/70 transition-colors"
                    >
                      <td className="py-3 px-4 font-mono text-xs text-[#64748B] dark:text-slate-400 whitespace-nowrap tabular-nums">
                        {s.id}
                      </td>
                      <td className="py-3 px-4 font-medium text-[#080B0A] dark:text-[#F1F5F3] whitespace-nowrap">
                        <Link
                          to={`/students/${encodeURIComponent(s.id)}`}
                          className="hover:text-[#064E3B] dark:hover:text-[#D4AF37] hover:underline"
                        >
                          {s.fullName}
                        </Link>
                        {s.isDemoData && (
                          <span className="ml-2 text-[11px] font-normal text-[#64748B] dark:text-slate-500">
                            · Demo
                          </span>
                        )}
                      </td>
                      <td className="py-3 px-4 text-[#080B0A] dark:text-[#F1F5F3] whitespace-nowrap">
                        {s.currentClass}
                      </td>
                      <td className="py-3 px-4 text-[#64748B] dark:text-slate-400 whitespace-nowrap">
                        {s.gender}
                      </td>
                      <td className="py-3 px-4 text-[#64748B] dark:text-slate-400 whitespace-nowrap">
                        {s.currentClass === 'S3'
                          ? `O-Level (Pref: ${s.oLevelRecord?.student_preferred_combination ?? '—'})`
                          : s.currentCombination ?? '—'}
                      </td>
                      <td className="py-3 px-4 text-right font-mono text-xs text-[#080B0A] dark:text-[#F1F5F3] tabular-nums whitespace-nowrap">
                        {attendance !== null ? `${attendance}%` : '—'}
                      </td>
                      <td className="py-3 px-4 text-right font-mono text-xs text-[#64748B] dark:text-slate-400 tabular-nums whitespace-nowrap">
                        {predCount}
                      </td>
                      <td className="py-3 px-4 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1">
                          <Link
                            to={`/students/${encodeURIComponent(s.id)}`}
                            title="View profile"
                            aria-label={`View ${s.fullName}`}
                            className="p-1.5 rounded-md text-[#64748B] hover:text-[#064E3B] dark:hover:text-[#D4AF37] hover:bg-[#064E3B]/5 dark:hover:bg-white/5"
                          >
                            <Eye className="h-4 w-4" />
                          </Link>
                          <button
                            type="button"
                            onClick={() => openEditModal(s)}
                            title="Edit student"
                            aria-label={`Edit ${s.fullName}`}
                            className="p-1.5 rounded-md text-[#64748B] hover:text-[#080B0A] dark:hover:text-white hover:bg-slate-100 dark:hover:bg-white/5"
                          >
                            <Pencil className="h-4 w-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setDeleteTarget(s)}
                            title="Remove student"
                            aria-label={`Remove ${s.fullName}`}
                            className="p-1.5 rounded-md text-[#64748B] hover:text-red-600 dark:hover:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/30"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Register / Edit Modal */}
      {modalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4 backdrop-blur-[2px]"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-xl max-h-[90vh] overflow-y-auto rounded-xl border border-[#E2E7E4] dark:border-[#222B27] bg-white dark:bg-[#101513] p-6 shadow-2xl">
            <div className="flex items-start justify-between gap-4 pb-4 border-b border-[#E2E7E4] dark:border-[#222B27]">
              <div>
                <h3 className="font-display text-lg font-semibold text-[#080B0A] dark:text-[#F1F5F3]">
                  {editingStudent ? 'Edit Student Information' : 'Register New Student'}
                </h3>
                <p className="text-xs text-[#64748B] dark:text-slate-400 mt-0.5">
                  Student IDs must be unique across the school roster.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                aria-label="Close modal"
                className="text-[#64748B] hover:text-[#080B0A] dark:hover:text-white"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={form.handleSubmit(onSubmit)} className="mt-5 space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-[#080B0A] dark:text-[#F1F5F3] mb-1">
                    Student ID
                  </label>
                  <input
                    {...form.register('id')}
                    disabled={Boolean(editingStudent)}
                    className="w-full rounded-lg border border-[#CBD5D0] dark:border-[#2A3530] bg-white dark:bg-[#080B0A] px-3 py-2 text-sm font-mono disabled:opacity-60 outline-none"
                  />
                  {form.formState.errors.id && (
                    <p className="mt-1 text-xs text-red-600">{form.formState.errors.id.message}</p>
                  )}
                </div>

                <div>
                  <label className="block text-xs font-medium text-[#080B0A] dark:text-[#F1F5F3] mb-1">
                    Full Name
                  </label>
                  <input
                    {...form.register('fullName')}
                    className="w-full rounded-lg border border-[#CBD5D0] dark:border-[#2A3530] bg-white dark:bg-[#080B0A] px-3 py-2 text-sm outline-none"
                  />
                  {form.formState.errors.fullName && (
                    <p className="mt-1 text-xs text-red-600">
                      {form.formState.errors.fullName.message}
                    </p>
                  )}
                </div>

                <div>
                  <label className="block text-xs font-medium text-[#080B0A] dark:text-[#F1F5F3] mb-1">
                    Gender
                  </label>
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
                  <label className="block text-xs font-medium text-[#080B0A] dark:text-[#F1F5F3] mb-1">
                    Current Class
                  </label>
                  <select
                    {...form.register('currentClass')}
                    className="w-full rounded-lg border border-[#CBD5D0] dark:border-[#2A3530] bg-white dark:bg-[#080B0A] px-3 py-2 text-sm outline-none"
                  >
                    {ALL_CLASS_OPTIONS.map((cls) => (
                      <option key={cls} value={cls}>
                        {cls}
                      </option>
                    ))}
                  </select>
                </div>

                {watchedClass !== 'S3' ? (
                  <div>
                    <label className="block text-xs font-medium text-[#080B0A] dark:text-[#F1F5F3] mb-1">
                      Current Combination
                    </label>
                    <select
                      {...form.register('currentCombination')}
                      className="w-full rounded-lg border border-[#CBD5D0] dark:border-[#2A3530] bg-white dark:bg-[#080B0A] px-3 py-2 text-sm outline-none"
                    >
                      {COMBINATION_CODES.map((c) => (
                        <option key={c} value={c}>
                          {c}
                        </option>
                      ))}
                    </select>
                  </div>
                ) : (
                  <>
                    <div>
                      <label className="block text-xs font-medium text-[#080B0A] dark:text-[#F1F5F3] mb-1">
                        Preferred Combination
                      </label>
                      <select
                        {...form.register('preferredCombo')}
                        className="w-full rounded-lg border border-[#CBD5D0] dark:border-[#2A3530] bg-white dark:bg-[#080B0A] px-3 py-2 text-sm outline-none"
                      >
                        {COMBINATION_CODES.map((c) => (
                          <option key={c} value={c}>
                            {c}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-[#080B0A] dark:text-[#F1F5F3] mb-1">
                        Career Interest
                      </label>
                      <select
                        {...form.register('careerInterest')}
                        className="w-full rounded-lg border border-[#CBD5D0] dark:border-[#2A3530] bg-white dark:bg-[#080B0A] px-3 py-2 text-sm outline-none"
                      >
                        {CAREER_INTEREST_OPTIONS.map((c) => (
                          <option key={c} value={c}>
                            {c}
                          </option>
                        ))}
                      </select>
                    </div>
                  </>
                )}

                <div>
                  <label className="block text-xs font-medium text-[#080B0A] dark:text-[#F1F5F3] mb-1">
                    Date of Birth (Optional)
                  </label>
                  <input
                    type="date"
                    {...form.register('dateOfBirth')}
                    className="w-full rounded-lg border border-[#CBD5D0] dark:border-[#2A3530] bg-white dark:bg-[#080B0A] px-3 py-2 text-sm outline-none"
                  />
                </div>

                {!editingStudent && (
                  <>
                    <div>
                      <label className="block text-xs font-medium text-[#080B0A] dark:text-[#F1F5F3] mb-1">
                        Learning Resource Access
                      </label>
                      <select
                        {...form.register('learningResourceAccess')}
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
                      <label className="block text-xs font-medium text-[#080B0A] dark:text-[#F1F5F3] mb-1">
                        Teacher Support Level
                      </label>
                      <select
                        {...form.register('teacherSupportLevel')}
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
                      <label className="block text-xs font-medium text-[#080B0A] dark:text-[#F1F5F3] mb-1">
                        Initial Performance Trend
                      </label>
                      <select
                        {...form.register('overallTrend')}
                        className="w-full rounded-lg border border-[#CBD5D0] dark:border-[#2A3530] bg-white dark:bg-[#080B0A] px-3 py-2 text-sm outline-none"
                      >
                        {TREND_OPTIONS.map((t) => (
                          <option key={t} value={t}>
                            {t}
                          </option>
                        ))}
                      </select>
                    </div>
                  </>
                )}
              </div>

              {formError && (
                <p role="alert" className="text-xs font-medium text-red-700 dark:text-red-400">
                  {formError}
                </p>
              )}

              <div className="pt-4 border-t border-[#E2E7E4] dark:border-[#222B27] flex items-center justify-end gap-3">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="px-4 py-2 text-sm font-medium rounded-lg border border-[#E2E7E4] dark:border-[#222B27] hover:bg-[#F5F7F6] dark:hover:bg-[#161D1A]"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 text-sm font-medium rounded-lg bg-[#064E3B] hover:bg-[#04392B] text-white"
                >
                  {editingStudent ? 'Save Changes' : 'Register Student'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Remove student record?"
        description={
          deleteTarget
            ? `This permanently removes ${deleteTarget.fullName} (${deleteTarget.id}) from the school roster.`
            : ''
        }
        confirmLabel="Remove"
        variant="danger"
        onCancel={() => setDeleteTarget(null)}
        onConfirm={async () => {
          if (deleteTarget) {
            const target = deleteTarget;
            setDeleteTarget(null);
            const res = await deleteStudent(target.id);
            if (res.ok) {
              showToast({
                type: 'info',
                title: 'Student removed',
                description: `${target.fullName} was removed from the school roster.`,
              });
            } else {
              showToast({
                type: 'error',
                title: 'Could not remove student',
                description: res.error,
              });
            }
          }
        }}
      />
    </div>
  );
}
