import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  Legend,
} from 'recharts';
import { BarChart3 } from 'lucide-react';
import { A_LEVEL_COMBINATIONS } from '../config/constants';
import { useAppData } from '../context/AppDataContext';
import { DisclaimerNote } from '../components/ui/DisclaimerNote';
import { EmptyState } from '../components/ui/EmptyState';
import type { ModelAResponse } from '../types';

export function AnalyticsPage() {
  const { students, predictions } = useAppData();

  const modelAPredictions = predictions.filter((p) => p.modelType === 'Model A');
  const modelBPredictions = predictions.filter((p) => p.modelType === 'Model B');

  // Class-level academic averages computed from actual stored student roster
  const classAverages = (['S3', 'S4', 'S5', 'S6'] as const).map((cls) => {
    const group = students.filter((s) => s.currentClass === cls);
    if (group.length === 0) return { className: cls, 'Mock Avg': 0, Attendance: 0 };

    const mockSum = group.reduce((acc, s) => {
      const m = s.oLevelRecord?.mock_exam_average ?? s.aLevelRecord?.mock_exam_average ?? 0;
      return acc + m;
    }, 0);
    const attSum = group.reduce((acc, s) => {
      const a =
        s.oLevelRecord?.attendance_percentage ?? s.aLevelRecord?.attendance_percentage ?? 0;
      return acc + a;
    }, 0);

    return {
      className: cls,
      'Mock Avg': Number((mockSum / group.length).toFixed(1)),
      Attendance: Number((attSum / group.length).toFixed(1)),
    };
  });

  // Model A recommended combination counts from live session runs ONLY
  const recDistribution = A_LEVEL_COMBINATIONS.map((c) => ({
    combination: c.code,
    Recommendations: modelAPredictions.filter(
      (p) => (p.responsePayload as ModelAResponse).top_recommendation === c.code,
    ).length,
  }));

  // Subject mean performance across roster
  const s3Group = students.filter((s) => s.oLevelRecord);
  const subjectAverages =
    s3Group.length > 0
      ? [
          {
            subject: 'Math',
            avg: Math.round(
              s3Group.reduce((a, s) => a + (s.oLevelRecord?.mathematics_mark ?? 0), 0) /
                s3Group.length,
            ),
          },
          {
            subject: 'Physics',
            avg: Math.round(
              s3Group.reduce((a, s) => a + (s.oLevelRecord?.physics_mark ?? 0), 0) / s3Group.length,
            ),
          },
          {
            subject: 'Chemistry',
            avg: Math.round(
              s3Group.reduce((a, s) => a + (s.oLevelRecord?.chemistry_mark ?? 0), 0) /
                s3Group.length,
            ),
          },
          {
            subject: 'Biology',
            avg: Math.round(
              s3Group.reduce((a, s) => a + (s.oLevelRecord?.biology_mark ?? 0), 0) / s3Group.length,
            ),
          },
          {
            subject: 'CS',
            avg: Math.round(
              s3Group.reduce((a, s) => a + (s.oLevelRecord?.computer_science_mark ?? 0), 0) /
                s3Group.length,
            ),
          },
          {
            subject: 'English',
            avg: Math.round(
              s3Group.reduce((a, s) => a + (s.oLevelRecord?.english_mark ?? 0), 0) / s3Group.length,
            ),
          },
        ]
      : [];

  return (
    <div className="space-y-6">
      <div>
        <p className="text-xs text-[#64748B] dark:text-slate-400">
          Academic analytics · Clearly separates demonstration roster metrics from live ML outputs
        </p>
        <h2 className="mt-1 font-display text-2xl font-semibold tracking-tight text-[#080B0A] dark:text-[#F1F5F3]">
          Analytics &amp; Institutional Reports
        </h2>
      </div>

      <DisclaimerNote text="Charts derived from the student directory reflect demonstration seed data unless replaced by real institutional records. Synthetic model evaluation metrics are never presented as verified school performance." />

      {/* Usage KPIs */}
      <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="rounded-xl border border-[#E2E7E4] dark:border-[#222B27] bg-white dark:bg-[#101513] p-5">
          <p className="text-xs text-[#64748B] dark:text-slate-400">Total Live Predictions</p>
          <p className="mt-2 font-mono text-2xl font-semibold tabular-nums">{predictions.length}</p>
        </div>
        <div className="rounded-xl border border-[#E2E7E4] dark:border-[#222B27] bg-white dark:bg-[#101513] p-5">
          <p className="text-xs text-[#64748B] dark:text-slate-400">Model A Usage</p>
          <p className="mt-2 font-mono text-2xl font-semibold text-[#064E3B] dark:text-emerald-300 tabular-nums">
            {modelAPredictions.length}
          </p>
        </div>
        <div className="rounded-xl border border-[#E2E7E4] dark:border-[#222B27] bg-white dark:bg-[#101513] p-5">
          <p className="text-xs text-[#64748B] dark:text-slate-400">Model B Usage</p>
          <p className="mt-2 font-mono text-2xl font-semibold text-[#9A7A16] dark:text-[#D4AF37] tabular-nums">
            {modelBPredictions.length}
          </p>
        </div>
        <div className="rounded-xl border border-[#E2E7E4] dark:border-[#222B27] bg-white dark:bg-[#101513] p-5">
          <p className="text-xs text-[#64748B] dark:text-slate-400">Flagged for Follow-up</p>
          <p className="mt-2 font-mono text-2xl font-semibold tabular-nums">
            {modelBPredictions.filter((p) => p.riskFlag).length}
          </p>
        </div>
      </section>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <div className="rounded-xl border border-[#E2E7E4] dark:border-[#222B27] bg-white dark:bg-[#101513] p-6">
          <div className="mb-4">
            <h3 className="text-base font-semibold text-[#080B0A] dark:text-[#F1F5F3]">
              Class-Level Averages (Demo Roster)
            </h3>
            <p className="text-xs text-[#64748B] dark:text-slate-400">
              Mean mock examination score vs. attendance across S3–S6
            </p>
          </div>
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={classAverages}>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(100,116,139,0.2)" />
                <XAxis dataKey="className" tick={{ fill: '#64748B', fontSize: 12 }} />
                <YAxis domain={[0, 100]} tick={{ fill: '#64748B', fontSize: 12 }} />
                <Tooltip />
                <Legend wrapperStyle={{ fontSize: '12px' }} />
                <Bar dataKey="Mock Avg" fill="#064E3B" radius={[4, 4, 0, 0]} />
                <Bar dataKey="Attendance" fill="#D4AF37" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="rounded-xl border border-[#E2E7E4] dark:border-[#222B27] bg-white dark:bg-[#101513] p-6">
          <div className="mb-4">
            <h3 className="text-base font-semibold text-[#080B0A] dark:text-[#F1F5F3]">
              S3 Subject Performance Distribution (Demo Roster)
            </h3>
            <p className="text-xs text-[#64748B] dark:text-slate-400">
              Average O-Level marks across core science and language subjects
            </p>
          </div>
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={subjectAverages}>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(100,116,139,0.2)" />
                <XAxis dataKey="subject" tick={{ fill: '#64748B', fontSize: 12 }} />
                <YAxis domain={[0, 100]} tick={{ fill: '#64748B', fontSize: 12 }} />
                <Tooltip />
                <Bar dataKey="avg" name="Mean Mark (%)" fill="#0A6B52" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Live Model A Distribution */}
      <section className="rounded-xl border border-[#E2E7E4] dark:border-[#222B27] bg-white dark:bg-[#101513] p-6">
        <div className="mb-4">
          <h3 className="text-base font-semibold text-[#080B0A] dark:text-[#F1F5F3]">
            Top Model A Recommendations (Live API Results Only)
          </h3>
          <p className="text-xs text-[#64748B] dark:text-slate-400">
            Counts increment only when live Model A predictions are saved in session history
          </p>
        </div>

        {modelAPredictions.length === 0 ? (
          <EmptyState
            icon={BarChart3}
            title="No saved Model A predictions yet"
            description="Run and save Model A recommendations to visualize real combination recommendation trends."
          />
        ) : (
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={recDistribution}>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(100,116,139,0.2)" />
                <XAxis dataKey="combination" tick={{ fill: '#64748B', fontSize: 12 }} />
                <YAxis allowDecimals={false} tick={{ fill: '#64748B', fontSize: 12 }} />
                <Tooltip />
                <Bar dataKey="Recommendations" fill="#064E3B" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        )}
      </section>
    </div>
  );
}
