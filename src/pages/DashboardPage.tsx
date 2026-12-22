import { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
} from 'recharts';
import {
  ArrowRight,
  Compass,
  TrendingUp,
  UserPlus,
  FileCheck2,
  Loader2,
} from 'lucide-react';
import { useAppData } from '../context/AppDataContext';
import { useAuth } from '../context/AuthContext';
import { useApiStatus } from '../context/ApiStatusContext';
import { useToast } from '../components/ui/Toast';
import { BackendStatusBanner } from '../components/ui/BackendStatusBanner';
import { DisclaimerNote } from '../components/ui/DisclaimerNote';

export function DashboardPage() {
  const { students, predictions, settings, isLoadingData, seedDemoStudents } = useAppData();
  const { user } = useAuth();
  const { status } = useApiStatus();
  const { showToast } = useToast();
  const [seeding, setSeeding] = useState(false);

  const totalStudents = students.length;
  const s3Students = students.filter((s) => s.currentClass === 'S3').length;
  const aLevelStudents = students.filter((s) => s.currentClass !== 'S3').length;
  const totalPredictions = predictions.length;
  const pendingReview = predictions.filter((p) => p.reviewStatus === 'Pending Review');

  const classData = (['S3', 'S4', 'S5', 'S6'] as const).map((cls) => ({
    className: cls,
    Students: students.filter((s) => s.currentClass === cls).length,
  }));

  const handleLoadSamples = async () => {
    setSeeding(true);
    const res = await seedDemoStudents();
    setSeeding(false);
    if (res.ok) {
      showToast({
        type: 'success',
        title: 'Sample students added',
        description: `Loaded ${res.inserted} sample student profiles so you can try both tools right away.`,
      });
    } else {
      showToast({
        type: 'error',
        title: 'Could not load sample students',
        description: res.error,
      });
    }
  };

  return (
    <div className="space-y-8 max-w-6xl">
      {/* Simple Welcome */}
      <div className="space-y-1.5">
        <p className="text-xs text-[#64748B] dark:text-slate-400">
          {settings.name} · {settings.academicYear}
        </p>
        <h2 className="font-display text-2xl sm:text-3xl font-semibold tracking-tight text-[#080B0A] dark:text-[#F1F5F3]">
          Hello, {user?.name?.split(' ')[0] ?? 'Educator'}. What would you like to do today?
        </h2>
        <p className="text-sm text-[#64748B] dark:text-slate-400 max-w-2xl">
          This app helps staff guide S3 students toward A-Level combinations and check which
          S4–S6 students may need extra exam support.
        </p>
      </div>

      {/* Show backend warning ONLY when unavailable or slow connecting */}
      {status.state !== 'connected' && <BackendStatusBanner />}

      {/* 3 Simple Steps — Unmistakable How-To Guide */}
      <section className="space-y-3">
        <h3 className="text-sm font-semibold text-[#080B0A] dark:text-[#F1F5F3]">
          How to use this app (3 simple steps)
        </h3>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {/* Step 1 */}
          <div className="rounded-xl border border-[#E2E7E4] dark:border-[#222B27] bg-white dark:bg-[#101513] p-5 flex flex-col justify-between gap-4">
            <div className="space-y-2">
              <p className="text-xs font-mono font-semibold text-[#064E3B] dark:text-[#D4AF37]">
                Step 1
              </p>
              <div className="flex items-center gap-2.5">
                <UserPlus className="h-5 w-5 text-[#064E3B] dark:text-emerald-400 shrink-0" />
                <h4 className="font-semibold text-[#080B0A] dark:text-[#F1F5F3]">
                  Add or pick a student
                </h4>
              </div>
              <p className="text-xs leading-relaxed text-[#64748B] dark:text-slate-400">
                Save your students once so you can auto-fill their marks anytime without retyping.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <Link
                to="/students"
                className="inline-flex items-center gap-1.5 rounded-lg border border-[#E2E7E4] dark:border-[#222B27] px-3.5 py-2 text-xs font-medium text-[#080B0A] dark:text-[#F1F5F3] hover:bg-[#F5F7F6] dark:hover:bg-[#161D1A] transition-colors whitespace-nowrap"
              >
                Open Students <ArrowRight className="h-3.5 w-3.5" />
              </Link>
              {totalStudents === 0 && !isLoadingData && (
                <button
                  type="button"
                  disabled={seeding}
                  onClick={() => void handleLoadSamples()}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-[#064E3B]/10 dark:bg-[#D4AF37]/15 text-[#064E3B] dark:text-[#F6E2A0] px-3 py-2 text-xs font-medium hover:bg-[#064E3B]/20 transition-colors disabled:opacity-50 whitespace-nowrap"
                >
                  {seeding ? (
                    <>
                      <Loader2 className="h-3.5 w-3.5 animate-spin" /> Loading...
                    </>
                  ) : (
                    'Load 12 samples'
                  )}
                </button>
              )}
            </div>
          </div>

          {/* Step 2 */}
          <div className="rounded-xl border border-[#E2E7E4] dark:border-[#222B27] bg-white dark:bg-[#101513] p-5 flex flex-col justify-between gap-4">
            <div className="space-y-2">
              <p className="text-xs font-mono font-semibold text-[#064E3B] dark:text-[#D4AF37]">
                Step 2
              </p>
              <div className="flex items-center gap-2.5">
                <Compass className="h-5 w-5 text-[#064E3B] dark:text-emerald-400 shrink-0" />
                <h4 className="font-semibold text-[#080B0A] dark:text-[#F1F5F3]">
                  Run a prediction
                </h4>
              </div>
              <p className="text-xs leading-relaxed text-[#64748B] dark:text-slate-400">
                Choose the tool that matches the student&apos;s class: S3 pathway choice or S4–S6
                exam readiness.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <Link
                to="/predict/combination"
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#064E3B] hover:bg-[#04392B] text-white px-3.5 py-2 text-xs font-medium transition-colors whitespace-nowrap"
              >
                For S3
              </Link>
              <Link
                to="/predict/success"
                className="inline-flex items-center gap-1.5 rounded-lg border border-[#064E3B] dark:border-[#D4AF37] text-[#064E3B] dark:text-[#F6E2A0] hover:bg-[#064E3B]/5 dark:hover:bg-[#D4AF37]/10 px-3.5 py-2 text-xs font-medium transition-colors whitespace-nowrap"
              >
                For S4–S6
              </Link>
            </div>
          </div>

          {/* Step 3 */}
          <div className="rounded-xl border border-[#E2E7E4] dark:border-[#222B27] bg-white dark:bg-[#101513] p-5 flex flex-col justify-between gap-4">
            <div className="space-y-2">
              <p className="text-xs font-mono font-semibold text-[#064E3B] dark:text-[#D4AF37]">
                Step 3
              </p>
              <div className="flex items-center gap-2.5">
                <FileCheck2 className="h-5 w-5 text-[#064E3B] dark:text-emerald-400 shrink-0" />
                <h4 className="font-semibold text-[#080B0A] dark:text-[#F1F5F3]">
                  Review &amp; download PDF
                </h4>
              </div>
              <p className="text-xs leading-relaxed text-[#64748B] dark:text-slate-400">
                Save the result, add your own teacher notes, and print or download a clean PDF
                report for review.
              </p>
            </div>
            <div>
              <Link
                to="/history"
                className="inline-flex items-center gap-1.5 rounded-lg border border-[#E2E7E4] dark:border-[#222B27] px-3.5 py-2 text-xs font-medium text-[#080B0A] dark:text-[#F1F5F3] hover:bg-[#F5F7F6] dark:hover:bg-[#161D1A] transition-colors whitespace-nowrap"
              >
                Saved Results ({totalPredictions}) <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* Two Main Tools — Clear Side-by-Side Choices */}
      <section className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <Link
          to="/predict/combination"
          className="group rounded-xl border border-[#E2E7E4] dark:border-[#222B27] bg-white dark:bg-[#101513] p-6 hover:border-[#064E3B] dark:hover:border-[#D4AF37] transition-colors flex flex-col justify-between gap-4"
        >
          <div className="space-y-2">
            <div className="flex items-center gap-2.5 text-[#064E3B] dark:text-[#D4AF37]">
              <Compass className="h-5 w-5" />
              <span className="text-xs font-semibold">For S3 Students (Model A)</span>
            </div>
            <h3 className="font-display text-lg font-semibold text-[#080B0A] dark:text-[#F1F5F3]">
              Choose Best A-Level Combination
            </h3>
            <p className="text-sm text-[#64748B] dark:text-slate-400 leading-relaxed">
              Enter O-Level marks, study habits, and interests to see ranked options across PCM,
              PCB, MCB, MPC, MEG, and BCG.
            </p>
          </div>
          <span className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#064E3B] dark:text-[#F6E2A0]">
            Open S3 Tool <ArrowRight className="h-4 w-4 group-hover:translate-x-0.5 transition-transform" />
          </span>
        </Link>

        <Link
          to="/predict/success"
          className="group rounded-xl border border-[#E2E7E4] dark:border-[#222B27] bg-white dark:bg-[#101513] p-6 hover:border-[#064E3B] dark:hover:border-[#D4AF37] transition-colors flex flex-col justify-between gap-4"
        >
          <div className="space-y-2">
            <div className="flex items-center gap-2.5 text-[#9A7A16] dark:text-[#D4AF37]">
              <TrendingUp className="h-5 w-5" />
              <span className="text-xs font-semibold">For S4–S6 Students (Model B)</span>
            </div>
            <h3 className="font-display text-lg font-semibold text-[#080B0A] dark:text-[#F1F5F3]">
              Check National Exam Readiness
            </h3>
            <p className="text-sm text-[#64748B] dark:text-slate-400 leading-relaxed">
              Enter subject averages, mock results, and attendance to spot students who may benefit
              from extra tutoring or practice.
            </p>
          </div>
          <span className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#064E3B] dark:text-[#F6E2A0]">
            Open Exam Check <ArrowRight className="h-4 w-4 group-hover:translate-x-0.5 transition-transform" />
          </span>
        </Link>
      </section>

      {/* Simple 4-Number Summary */}
      <section className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="rounded-xl border border-[#E2E7E4] dark:border-[#222B27] bg-white dark:bg-[#101513] p-5">
          <p className="text-xs text-[#64748B] dark:text-slate-400">Total Students</p>
          <p className="mt-1.5 font-mono text-2xl font-semibold tabular-nums">{totalStudents}</p>
        </div>
        <div className="rounded-xl border border-[#E2E7E4] dark:border-[#222B27] bg-white dark:bg-[#101513] p-5">
          <p className="text-xs text-[#64748B] dark:text-slate-400">S3 Students</p>
          <p className="mt-1.5 font-mono text-2xl font-semibold text-[#064E3B] dark:text-emerald-400 tabular-nums">
            {s3Students}
          </p>
        </div>
        <div className="rounded-xl border border-[#E2E7E4] dark:border-[#222B27] bg-white dark:bg-[#101513] p-5">
          <p className="text-xs text-[#64748B] dark:text-slate-400">S4–S6 Students</p>
          <p className="mt-1.5 font-mono text-2xl font-semibold tabular-nums">{aLevelStudents}</p>
        </div>
        <div className="rounded-xl border border-[#E2E7E4] dark:border-[#222B27] bg-white dark:bg-[#101513] p-5">
          <p className="text-xs text-[#64748B] dark:text-slate-400">Waiting for Review</p>
          <p className="mt-1.5 font-mono text-2xl font-semibold text-[#9A7A16] dark:text-[#D4AF37] tabular-nums">
            {pendingReview.length}
          </p>
        </div>
      </section>

      {/* Clean 2-Panel Overview: Students by Class + Recent Results */}
      <section className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <div className="rounded-xl border border-[#E2E7E4] dark:border-[#222B27] bg-white dark:bg-[#101513] p-6">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-sm font-semibold text-[#080B0A] dark:text-[#F1F5F3]">
              Students by Class
            </h3>
            <Link
              to="/students"
              className="text-xs font-medium text-[#064E3B] dark:text-[#D4AF37] hover:underline"
            >
              Manage
            </Link>
          </div>
          {totalStudents === 0 ? (
            <div className="py-10 text-center space-y-3">
              <p className="text-sm text-[#64748B] dark:text-slate-400">
                No students added yet.
              </p>
              <button
                type="button"
                disabled={seeding}
                onClick={() => void handleLoadSamples()}
                className="rounded-lg bg-[#064E3B] hover:bg-[#04392B] text-white px-4 py-2 text-xs font-medium disabled:opacity-50"
              >
                {seeding ? 'Loading...' : 'Load 12 Sample Students'}
              </button>
            </div>
          ) : (
            <div className="h-52 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={classData} margin={{ top: 6, right: 8, left: -20, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="rgba(100,116,139,0.2)" />
                  <XAxis dataKey="className" tick={{ fill: '#64748B', fontSize: 12 }} />
                  <YAxis allowDecimals={false} tick={{ fill: '#64748B', fontSize: 12 }} />
                  <Tooltip />
                  <Bar dataKey="Students" fill="#064E3B" radius={[4, 4, 0, 0]} maxBarSize={56} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>

        <div className="rounded-xl border border-[#E2E7E4] dark:border-[#222B27] bg-white dark:bg-[#101513] p-6">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-sm font-semibold text-[#080B0A] dark:text-[#F1F5F3]">
              Recent Saved Results
            </h3>
            <Link
              to="/history"
              className="text-xs font-medium text-[#064E3B] dark:text-[#D4AF37] hover:underline"
            >
              See all
            </Link>
          </div>
          {predictions.length === 0 ? (
            <div className="py-10 text-center space-y-2">
              <p className="text-sm text-[#64748B] dark:text-slate-400">
                No results saved yet.
              </p>
              <p className="text-xs text-[#64748B] dark:text-slate-500">
                Run the S3 or S4–S6 tool above and click Save Prediction to see it here.
              </p>
            </div>
          ) : (
            <div className="divide-y divide-[#E2E7E4] dark:divide-[#222B27]">
              {predictions.slice(0, 4).map((p) => (
                <div key={p.id} className="py-3 flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-[#080B0A] dark:text-[#F1F5F3] truncate">
                      {p.studentName}
                    </p>
                    <p className="text-xs text-[#64748B] dark:text-slate-400">
                      {p.studentClass} · {p.outcomeSummary}
                    </p>
                  </div>
                  <div className="text-right shrink-0">
                    <p className="font-mono text-sm font-semibold text-[#064E3B] dark:text-emerald-300 tabular-nums">
                      {p.mainProbabilityPct.toFixed(1)}%
                    </p>
                    <p className="text-[11px] text-[#64748B] dark:text-slate-400">
                      {p.reviewStatus}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </section>

      {settings.requireHumanReviewBanner && (
        <DisclaimerNote text="Reminder: Results are estimates for staff guidance only. Teachers and school leaders always make the final decision for every student." />
      )}
    </div>
  );
}
