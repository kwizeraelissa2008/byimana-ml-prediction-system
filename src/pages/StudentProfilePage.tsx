import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, Compass, TrendingUp, Download } from 'lucide-react';
import { useAppData } from '../context/AppDataContext';
import { downloadPredictionRecordReport } from '../services/pdfReport';
import { EmptyState } from '../components/ui/EmptyState';

export function StudentProfilePage() {
  const { id } = useParams<{ id: string }>();
  const { students, predictions } = useAppData();
  const decodedId = id ? decodeURIComponent(id) : '';
  const student = students.find((s) => s.id === decodedId);

  if (!student) {
    return (
      <div className="space-y-4">
        <Link
          to="/students"
          className="inline-flex items-center gap-2 text-sm text-[#64748B] hover:text-[#080B0A] dark:hover:text-white"
        >
          <ArrowLeft className="h-4 w-4" /> Back to Students
        </Link>
        <EmptyState
          icon={Compass}
          title="Student record not found"
          description="This student ID is not present in the current session roster."
        />
      </div>
    );
  }

  const studentPredictions = predictions.filter((p) => p.studentId === student.id);
  const oRec = student.oLevelRecord;
  const aRec = student.aLevelRecord;

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
        <div>
          <Link
            to="/students"
            className="inline-flex items-center gap-1.5 text-xs font-medium text-[#64748B] hover:text-[#064E3B] dark:hover:text-[#D4AF37]"
          >
            <ArrowLeft className="h-3.5 w-3.5" /> Back to Student Directory
          </Link>
          <h2 className="mt-2 font-display text-2xl sm:text-3xl font-semibold text-[#080B0A] dark:text-[#F1F5F3]">
            {student.fullName}
          </h2>
          <p className="mt-1 text-sm text-[#64748B] dark:text-slate-400">
            <span className="font-mono">{student.id}</span> · {student.currentClass}
            {student.currentCombination ? ` · ${student.currentCombination}` : ''} · {student.gender}
            {student.dateOfBirth ? ` · Born ${student.dateOfBirth}` : ''}
            {student.isDemoData ? ' · Demonstration record' : ''}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {student.currentClass === 'S3' ? (
            <Link
              to={`/predict/combination?studentId=${encodeURIComponent(student.id)}`}
              className="inline-flex items-center gap-2 rounded-lg bg-[#064E3B] hover:bg-[#04392B] text-white px-4 py-2 text-sm font-medium transition-colors whitespace-nowrap shrink-0"
            >
              <Compass className="h-4 w-4" />
              Run Model A
            </Link>
          ) : (
            <Link
              to={`/predict/success?studentId=${encodeURIComponent(student.id)}`}
              className="inline-flex items-center gap-2 rounded-lg bg-[#064E3B] hover:bg-[#04392B] text-white px-4 py-2 text-sm font-medium transition-colors whitespace-nowrap shrink-0"
            >
              <TrendingUp className="h-4 w-4" />
              Run Model B
            </Link>
          )}
        </div>
      </div>

      {/* Academic Performance */}
      {oRec && (
        <section className="rounded-xl border border-[#E2E7E4] dark:border-[#222B27] bg-white dark:bg-[#101513] p-6 space-y-5">
          <div>
            <h3 className="text-base font-semibold text-[#080B0A] dark:text-[#F1F5F3]">
              O-Level Academic Record &amp; Pathway Preferences
            </h3>
            <p className="text-xs text-[#64748B] dark:text-slate-400 mt-0.5">
              Career interest: {oRec.career_interest} · Preferred combination:{' '}
              {oRec.student_preferred_combination} · Preferred subjects:{' '}
              {oRec.preferred_subjects.join(', ')}
            </p>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
            {[
              { label: 'Mathematics', mark: oRec.mathematics_mark, trend: oRec.mathematics_trend },
              { label: 'Physics', mark: oRec.physics_mark, trend: oRec.physics_trend },
              { label: 'Chemistry', mark: oRec.chemistry_mark, trend: oRec.chemistry_trend },
              { label: 'Biology', mark: oRec.biology_mark, trend: oRec.biology_trend },
              { label: 'Computer Science', mark: oRec.computer_science_mark },
              { label: 'English', mark: oRec.english_mark },
              { label: 'Geography', mark: oRec.geography_mark },
              { label: 'History', mark: oRec.history_mark },
            ].map((item) => (
              <div
                key={item.label}
                className="rounded-lg bg-[#F5F7F6] dark:bg-[#161D1A] p-3.5"
              >
                <p className="text-xs text-[#64748B] dark:text-slate-400">{item.label}</p>
                <p className="mt-1 font-mono text-xl font-semibold text-[#080B0A] dark:text-[#F1F5F3] tabular-nums">
                  {item.mark}%
                </p>
                {item.trend && (
                  <p className="mt-0.5 text-[11px] text-[#64748B] dark:text-slate-400">
                    {item.trend}
                  </p>
                )}
              </div>
            ))}
          </div>

          <div className="pt-4 border-t border-[#E2E7E4] dark:border-[#222B27] grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-4 text-xs">
            <div>
              <span className="text-[#64748B] dark:text-slate-400">Attendance</span>
              <p className="mt-0.5 font-mono font-semibold text-sm tabular-nums">
                {oRec.attendance_percentage}%
              </p>
            </div>
            <div>
              <span className="text-[#64748B] dark:text-slate-400">Homework</span>
              <p className="mt-0.5 font-mono font-semibold text-sm tabular-nums">
                {oRec.homework_completion_percentage}%
              </p>
            </div>
            <div>
              <span className="text-[#64748B] dark:text-slate-400">Weekly Study</span>
              <p className="mt-0.5 font-mono font-semibold text-sm tabular-nums">
                {oRec.weekly_study_hours} hrs
              </p>
            </div>
            <div>
              <span className="text-[#64748B] dark:text-slate-400">Practical</span>
              <p className="mt-0.5 font-mono font-semibold text-sm tabular-nums">
                {oRec.practical_performance}%
              </p>
            </div>
            <div>
              <span className="text-[#64748B] dark:text-slate-400">Mock Exam Avg</span>
              <p className="mt-0.5 font-mono font-semibold text-sm tabular-nums">
                {oRec.mock_exam_average}%
              </p>
            </div>
            <div>
              <span className="text-[#64748B] dark:text-slate-400">Resources / Support</span>
              <p className="mt-0.5 font-semibold text-sm">
                {oRec.learning_resource_access} / {oRec.teacher_support_level}
              </p>
            </div>
          </div>
        </section>
      )}

      {aRec && (
        <section className="rounded-xl border border-[#E2E7E4] dark:border-[#222B27] bg-white dark:bg-[#101513] p-6 space-y-5">
          <div>
            <h3 className="text-base font-semibold text-[#080B0A] dark:text-[#F1F5F3]">
              A-Level Academic Record ({aRec.current_combination})
            </h3>
            <p className="text-xs text-[#64748B] dark:text-slate-400 mt-0.5">
              Overall performance trend: {aRec.performance_trend} · Resource access:{' '}
              {aRec.learning_resource_access} · Teacher support: {aRec.teacher_support_level}
            </p>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-4">
            {[
              { label: 'Mathematics', val: aRec.mathematics_average },
              { label: 'Physics', val: aRec.physics_average },
              { label: 'Chemistry', val: aRec.chemistry_average },
              { label: 'Biology', val: aRec.biology_average },
              { label: 'Computer Sci', val: aRec.computer_science_average },
              { label: 'English', val: aRec.english_average },
            ].map((item) => (
              <div
                key={item.label}
                className="rounded-lg bg-[#F5F7F6] dark:bg-[#161D1A] p-3.5"
              >
                <p className="text-xs text-[#64748B] dark:text-slate-400">{item.label}</p>
                <p className="mt-1 font-mono text-xl font-semibold text-[#080B0A] dark:text-[#F1F5F3] tabular-nums">
                  {item.val}%
                </p>
              </div>
            ))}
          </div>

          <div className="pt-4 border-t border-[#E2E7E4] dark:border-[#222B27] grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-4 text-xs">
            <div>
              <span className="text-[#64748B] dark:text-slate-400">Continuous Assess.</span>
              <p className="mt-0.5 font-mono font-semibold text-sm tabular-nums">
                {aRec.continuous_assessment_average}%
              </p>
            </div>
            <div>
              <span className="text-[#64748B] dark:text-slate-400">Mock Exam Avg</span>
              <p className="mt-0.5 font-mono font-semibold text-sm tabular-nums">
                {aRec.mock_exam_average}%
              </p>
            </div>
            <div>
              <span className="text-[#64748B] dark:text-slate-400">Practical Avg</span>
              <p className="mt-0.5 font-mono font-semibold text-sm tabular-nums">
                {aRec.practical_average}%
              </p>
            </div>
            <div>
              <span className="text-[#64748B] dark:text-slate-400">Attendance</span>
              <p className="mt-0.5 font-mono font-semibold text-sm tabular-nums">
                {aRec.attendance_percentage}%
              </p>
            </div>
            <div>
              <span className="text-[#64748B] dark:text-slate-400">Homework</span>
              <p className="mt-0.5 font-mono font-semibold text-sm tabular-nums">
                {aRec.homework_completion_percentage}%
              </p>
            </div>
            <div>
              <span className="text-[#64748B] dark:text-slate-400">Study Hours/wk</span>
              <p className="mt-0.5 font-mono font-semibold text-sm tabular-nums">
                {aRec.weekly_study_hours} hrs
              </p>
            </div>
            <div>
              <span className="text-[#64748B] dark:text-slate-400">Past Papers/wk</span>
              <p className="mt-0.5 font-mono font-semibold text-sm tabular-nums">
                {aRec.past_paper_practice_hours} hrs
              </p>
            </div>
          </div>
        </section>
      )}

      {/* Prediction History for this student */}
      <section className="rounded-xl border border-[#E2E7E4] dark:border-[#222B27] bg-white dark:bg-[#101513] p-6">
        <h3 className="text-base font-semibold text-[#080B0A] dark:text-[#F1F5F3] mb-4">
          Prediction History for {student.fullName}
        </h3>
        {studentPredictions.length === 0 ? (
          <EmptyState
            icon={student.currentClass === 'S3' ? Compass : TrendingUp}
            title="No predictions saved for this student"
            description="Run the live prediction model to evaluate this student and save the official backend output here."
          />
        ) : (
          <div className="divide-y divide-[#E2E7E4] dark:divide-[#222B27]">
            {studentPredictions.map((p) => (
              <div key={p.id} className="py-3.5 flex flex-wrap items-center justify-between gap-3">
                <div>
                  <p className="text-sm font-semibold text-[#080B0A] dark:text-[#F1F5F3]">
                    {p.modelType} · {p.outcomeSummary}
                  </p>
                  <p className="text-xs text-[#64748B] dark:text-slate-400">
                    {new Date(p.createdAt).toLocaleString()} · {p.reviewStatus} · By {p.performedBy}
                  </p>
                </div>
                <div className="flex items-center gap-3">
                  <span className="font-mono text-sm font-semibold text-[#064E3B] dark:text-emerald-300 tabular-nums">
                    {p.mainProbabilityPct.toFixed(1)}%
                  </span>
                  <button
                    type="button"
                    onClick={() => downloadPredictionRecordReport(p)}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-[#E2E7E4] dark:border-[#222B27] px-3 py-1.5 text-xs font-medium hover:bg-[#F5F7F6] dark:hover:bg-[#161D1A]"
                  >
                    <Download className="h-3.5 w-3.5" /> PDF
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
