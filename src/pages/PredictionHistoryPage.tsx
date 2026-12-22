import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Search, Download, History, Eye, X, Compass, TrendingUp } from 'lucide-react';
import { useAppData } from '../context/AppDataContext';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../components/ui/Toast';
import { downloadPredictionRecordReport } from '../services/pdfReport';
import { EmptyState } from '../components/ui/EmptyState';
import { DisclaimerNote } from '../components/ui/DisclaimerNote';
import type { ModelAResponse, ModelBResponse, PredictionRecord, ReviewStatus } from '../types';

export function PredictionHistoryPage() {
  const { predictions, updatePredictionReview } = useAppData();
  const { showToast } = useToast();

  const [query, setQuery] = useState('');
  const [modelFilter, setModelFilter] = useState<'ALL' | 'Model A' | 'Model B'>('ALL');
  const [statusFilter, setStatusFilter] = useState<'ALL' | ReviewStatus>('ALL');
  const [sortBy, setSortBy] = useState<'newest' | 'oldest' | 'prob_desc'>('newest');
  const [selected, setSelected] = useState<PredictionRecord | null>(null);
  const [reviewStatusDraft, setReviewStatusDraft] = useState<ReviewStatus>('Pending Review');
  const [reviewNoteDraft, setReviewNoteDraft] = useState('');

  const openDetails = (record: PredictionRecord) => {
    setSelected(record);
    setReviewStatusDraft(record.reviewStatus);
    setReviewNoteDraft(record.reviewNote ?? '');
  };

  const handleSaveReview = async () => {
    if (!selected) return;
    const res = await updatePredictionReview({
      predictionId: selected.id,
      reviewStatus: reviewStatusDraft,
      reviewNote: reviewNoteDraft.trim(),
    });
    if (!res.ok) {
      showToast({
        type: 'error',
        title: 'Could not save review',
        description: res.error,
      });
      return;
    }
    setSelected((prev) =>
      prev
        ? {
            ...prev,
            reviewStatus: reviewStatusDraft,
            reviewNote: reviewNoteDraft.trim(),
            reviewedAt: new Date().toISOString(),
          }
        : null,
    );
    showToast({
      type: 'success',
      title: 'Human review recorded',
      description: `Status updated to "${reviewStatusDraft}".`,
    });
  };

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = predictions.filter((p) => {
      if (modelFilter !== 'ALL' && p.modelType !== modelFilter) return false;
      if (statusFilter !== 'ALL' && p.reviewStatus !== statusFilter) return false;
      if (
        q &&
        !p.studentName.toLowerCase().includes(q) &&
        !p.studentId.toLowerCase().includes(q) &&
        !p.outcomeSummary.toLowerCase().includes(q) &&
        !p.id.toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });

    return [...list].sort((a, b) => {
      if (sortBy === 'newest') return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
      if (sortBy === 'oldest') return new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime();
      return b.mainProbabilityPct - a.mainProbabilityPct;
    });
  }, [predictions, query, modelFilter, statusFilter, sortBy]);

  return (
    <div className="space-y-6">
      <div>
        <p className="text-xs text-[#64748B] dark:text-slate-400">
          Persistent prediction archive · {predictions.length} saved prediction
          {predictions.length === 1 ? '' : 's'} · Zero fabricated historical records
        </p>
        <h2 className="mt-1 font-display text-2xl font-semibold tracking-tight text-[#080B0A] dark:text-[#F1F5F3]">
          Prediction History &amp; Human Review Log
        </h2>
      </div>

      <DisclaimerNote text="Every prediction shown in this archive originates exclusively from a real HTTP response from the live Byimana ML backend. Historical predictions are never fabricated or simulated." />

      {predictions.length === 0 ? (
        <EmptyState
          icon={History}
          title="No real prediction history stored yet"
          description="Historical records are never fabricated or seeded with mock outputs. Run Model A or Model B against the live backend and click Save Prediction to begin recording auditable results."
          action={
            <>
              <Link
                to="/predict/combination"
                className="inline-flex items-center gap-2 rounded-lg bg-[#064E3B] hover:bg-[#04392B] text-white px-4 py-2 text-sm font-medium transition-colors"
              >
                <Compass className="h-4 w-4" /> Launch Model A
              </Link>
              <Link
                to="/predict/success"
                className="inline-flex items-center gap-2 rounded-lg border border-[#E2E7E4] dark:border-[#222B27] bg-white dark:bg-[#101513] hover:bg-[#F5F7F6] dark:hover:bg-[#161D1A] px-4 py-2 text-sm font-medium transition-colors"
              >
                <TrendingUp className="h-4 w-4" /> Launch Model B
              </Link>
            </>
          }
        />
      ) : (
        <>
          <div className="rounded-xl border border-[#E2E7E4] dark:border-[#222B27] bg-white dark:bg-[#101513] p-4 flex flex-col md:flex-row gap-3">
            <div className="relative flex-1 min-w-0">
              <Search className="h-4 w-4 text-[#64748B] absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search by student, ID, reference, or outcome..."
                className="w-full rounded-lg border border-[#CBD5D0] dark:border-[#2A3530] bg-[#F5F7F6] dark:bg-[#080B0A] pl-9 pr-3 py-2 text-sm outline-none"
              />
            </div>

            <div className="flex flex-wrap gap-2">
              <select
                value={modelFilter}
                onChange={(e) => setModelFilter(e.target.value as 'ALL' | 'Model A' | 'Model B')}
                className="rounded-lg border border-[#CBD5D0] dark:border-[#2A3530] bg-white dark:bg-[#080B0A] px-3 py-2 text-sm outline-none"
              >
                <option value="ALL">All Models</option>
                <option value="Model A">Model A</option>
                <option value="Model B">Model B</option>
              </select>

              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value as 'ALL' | ReviewStatus)}
                className="rounded-lg border border-[#CBD5D0] dark:border-[#2A3530] bg-white dark:bg-[#080B0A] px-3 py-2 text-sm outline-none"
              >
                <option value="ALL">All Review Statuses</option>
                <option value="Pending Review">Pending Review</option>
                <option value="Reviewed">Reviewed</option>
                <option value="Follow-up Scheduled">Follow-up Scheduled</option>
              </select>

              <select
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value as 'newest' | 'oldest' | 'prob_desc')}
                className="rounded-lg border border-[#CBD5D0] dark:border-[#2A3530] bg-white dark:bg-[#080B0A] px-3 py-2 text-sm outline-none"
              >
                <option value="newest">Newest First</option>
                <option value="oldest">Oldest First</option>
                <option value="prob_desc">Highest Probability</option>
              </select>
            </div>
          </div>

          <div className="rounded-xl border border-[#E2E7E4] dark:border-[#222B27] bg-white dark:bg-[#101513] overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-[#E2E7E4] dark:border-[#222B27] bg-[#F5F7F6] dark:bg-[#161D1A] text-xs font-semibold text-[#64748B] dark:text-slate-400">
                  <tr>
                    <th className="py-3 px-4">Student</th>
                    <th className="py-3 px-4">Model</th>
                    <th className="py-3 px-4">Prediction Date</th>
                    <th className="py-3 px-4">Outcome</th>
                    <th className="py-3 px-4 text-right">Main Prob.</th>
                    <th className="py-3 px-4">Review Status</th>
                    <th className="py-3 px-4 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E2E7E4] dark:divide-[#222B27]">
                  {filtered.map((p) => (
                    <tr
                      key={p.id}
                      className="hover:bg-[#F5F7F6]/70 dark:hover:bg-[#161D1A]/70 transition-colors"
                    >
                      <td className="py-3 px-4 whitespace-nowrap">
                        <p className="font-medium text-[#080B0A] dark:text-[#F1F5F3]">
                          {p.studentName}
                        </p>
                        <p className="font-mono text-xs text-[#64748B] dark:text-slate-400">
                          {p.studentId} · {p.studentClass}
                        </p>
                      </td>
                      <td className="py-3 px-4 whitespace-nowrap text-[#080B0A] dark:text-[#F1F5F3]">
                        {p.modelType}
                      </td>
                      <td className="py-3 px-4 whitespace-nowrap font-mono text-xs text-[#64748B] dark:text-slate-400 tabular-nums">
                        {new Date(p.createdAt).toLocaleString()}
                      </td>
                      <td className="py-3 px-4 whitespace-nowrap text-[#080B0A] dark:text-[#F1F5F3]">
                        {p.outcomeSummary}
                      </td>
                      <td className="py-3 px-4 text-right font-mono font-semibold text-[#064E3B] dark:text-emerald-300 tabular-nums whitespace-nowrap">
                        {p.mainProbabilityPct.toFixed(1)}%
                      </td>
                      <td className="py-3 px-4 whitespace-nowrap text-xs text-[#64748B] dark:text-slate-300">
                        {p.reviewStatus}
                      </td>
                      <td className="py-3 px-4 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => openDetails(p)}
                            className="inline-flex items-center gap-1 rounded-md border border-[#E2E7E4] dark:border-[#222B27] px-2.5 py-1 text-xs font-medium hover:bg-[#F5F7F6] dark:hover:bg-[#161D1A]"
                          >
                            <Eye className="h-3.5 w-3.5" /> Details
                          </button>
                          <button
                            type="button"
                            onClick={() => downloadPredictionRecordReport(p)}
                            className="inline-flex items-center gap-1 rounded-md border border-[#E2E7E4] dark:border-[#222B27] px-2.5 py-1 text-xs font-medium hover:bg-[#F5F7F6] dark:hover:bg-[#161D1A]"
                          >
                            <Download className="h-3.5 w-3.5" /> PDF
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}

      {/* Detail & Review Modal */}
      {selected && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4 backdrop-blur-[2px]"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-2xl max-h-[90vh] overflow-y-auto rounded-xl border border-[#E2E7E4] dark:border-[#222B27] bg-white dark:bg-[#101513] p-6 shadow-2xl space-y-5">
            <div className="flex items-start justify-between gap-4 border-b border-[#E2E7E4] dark:border-[#222B27] pb-4">
              <div>
                <p className="text-xs font-mono text-[#64748B] dark:text-slate-400">
                  {selected.id} · {selected.modelType} · Live API Result
                </p>
                <h3 className="mt-1 font-display text-xl font-semibold text-[#080B0A] dark:text-[#F1F5F3]">
                  {selected.studentName} ({selected.studentId})
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setSelected(null)}
                aria-label="Close details"
                className="text-[#64748B] hover:text-[#080B0A] dark:hover:text-white"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {selected.modelType === 'Model A' ? (
              <div className="space-y-2 text-sm">
                <p>
                  Top Recommendation:{' '}
                  <strong className="text-[#064E3B] dark:text-[#F6E2A0]">
                    {(selected.responsePayload as ModelAResponse).top_recommendation}
                  </strong>
                </p>
                <div className="divide-y divide-[#E2E7E4] dark:divide-[#222B27] rounded-lg border border-[#E2E7E4] dark:border-[#222B27]">
                  {(selected.responsePayload as ModelAResponse).recommendations.map((rec) => (
                    <div key={rec.combination} className="px-3.5 py-2 flex justify-between text-xs">
                      <span className="font-semibold">{rec.combination}</span>
                      <span className="font-mono tabular-nums">
                        {rec.probability_percentage.toFixed(1)}%
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            ) : (
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
                {(() => {
                  const res = selected.responsePayload as ModelBResponse;
                  return (
                    <>
                      <div className="rounded-lg bg-[#F5F7F6] dark:bg-[#161D1A] p-3">
                        <p className="text-[#64748B]">Success Prob.</p>
                        <p className="mt-1 font-mono text-lg font-semibold tabular-nums">
                          {res.success_percentage.toFixed(1)}%
                        </p>
                      </div>
                      <div className="rounded-lg bg-[#F5F7F6] dark:bg-[#161D1A] p-3">
                        <p className="text-[#64748B]">Risk Prob.</p>
                        <p className="mt-1 font-mono text-lg font-semibold tabular-nums">
                          {res.risk_percentage.toFixed(1)}%
                        </p>
                      </div>
                      <div className="rounded-lg bg-[#F5F7F6] dark:bg-[#161D1A] p-3">
                        <p className="text-[#64748B]">Outcome</p>
                        <p className="mt-1 font-semibold">{res.predicted_outcome}</p>
                      </div>
                      <div className="rounded-lg bg-[#F5F7F6] dark:bg-[#161D1A] p-3">
                        <p className="text-[#64748B]">Support Flag</p>
                        <p className="mt-1 font-semibold">{res.risk_flag ? 'Yes' : 'No'}</p>
                      </div>
                    </>
                  );
                })()}
              </div>
            )}

            <div className="pt-4 border-t border-[#E2E7E4] dark:border-[#222B27] space-y-3">
              <h4 className="text-sm font-semibold text-[#080B0A] dark:text-[#F1F5F3]">
                Educator Review &amp; Decision Sign-Off
              </h4>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium mb-1">Review Status</label>
                  <select
                    value={reviewStatusDraft}
                    onChange={(e) => setReviewStatusDraft(e.target.value as ReviewStatus)}
                    className="w-full rounded-lg border border-[#CBD5D0] dark:border-[#2A3530] bg-white dark:bg-[#080B0A] px-3 py-2 text-sm outline-none"
                  >
                    <option value="Pending Review">Pending Review</option>
                    <option value="Reviewed">Reviewed</option>
                    <option value="Follow-up Scheduled">Follow-up Scheduled</option>
                  </select>
                </div>
                <div className="sm:col-span-2">
                  <label className="block text-xs font-medium mb-1">Review Note</label>
                  <textarea
                    rows={3}
                    value={reviewNoteDraft}
                    onChange={(e) => setReviewNoteDraft(e.target.value)}
                    placeholder="Document counselor observations, student discussion, or academic support plan..."
                    className="w-full rounded-lg border border-[#CBD5D0] dark:border-[#2A3530] bg-white dark:bg-[#080B0A] px-3 py-2 text-sm outline-none"
                  />
                </div>
              </div>
              <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => downloadPredictionRecordReport(selected)}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-[#E2E7E4] dark:border-[#222B27] px-3.5 py-2 text-xs font-medium hover:bg-[#F5F7F6] dark:hover:bg-[#161D1A]"
                >
                  <Download className="h-4 w-4" /> Export PDF
                </button>
                <button
                  type="button"
                  onClick={handleSaveReview}
                  className="rounded-lg bg-[#064E3B] hover:bg-[#04392B] text-white px-4 py-2 text-xs font-semibold transition-colors"
                >
                  Save Review Status
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
