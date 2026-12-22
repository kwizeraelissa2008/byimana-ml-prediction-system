import { useEffect, useState, type FormEvent } from 'react';
import { ExternalLink, Download, RefreshCw, ShieldCheck, Database, Server, Users, FileText, Settings } from 'lucide-react';
import { API_BASE_URL, ROLE_DEFINITIONS, type StaffRoleId } from '../config/constants';
import { useAppData } from '../context/AppDataContext';
import { useApiStatus } from '../context/ApiStatusContext';
import { useToast } from '../components/ui/Toast';
import { getBackendDocsUrl } from '../services/api';
import { BackendStatusBanner } from '../components/ui/BackendStatusBanner';
import schemaSql from '../db/schema.sql?raw';

type AdminTab = 'users' | 'roles' | 'backend' | 'data' | 'audit' | 'school';

export function AdminPage() {
  const [tab, setTab] = useState<AdminTab>('users');
  const {
    students,
    predictions,
    staffUsers,
    auditLogs,
    settings,
    updateStaffRole,
    toggleStaffActive,
    updateSettings,
    seedDemoStudents,
  } = useAppData();
  const { status, refreshHealth } = useApiStatus();
  const { showToast } = useToast();
  const [seeding, setSeeding] = useState(false);

  const [schoolName, setSchoolName] = useState(settings.name);
  const [location, setLocation] = useState(settings.location);
  const [academicYear, setAcademicYear] = useState(settings.academicYear);
  const [term, setTerm] = useState(settings.term);
  const [contactEmail, setContactEmail] = useState(settings.contactEmail);
  const [requireBanner, setRequireBanner] = useState(settings.requireHumanReviewBanner);

  useEffect(() => {
    setSchoolName(settings.name);
    setLocation(settings.location);
    setAcademicYear(settings.academicYear);
    setTerm(settings.term);
    setContactEmail(settings.contactEmail);
    setRequireBanner(settings.requireHumanReviewBanner);
  }, [settings]);

  const tabs: Array<{ id: AdminTab; label: string; icon: typeof Users }> = [
    { id: 'users', label: 'Users', icon: Users },
    { id: 'roles', label: 'Roles & RBAC', icon: ShieldCheck },
    { id: 'backend', label: 'Backend Monitor', icon: Server },
    { id: 'data', label: 'Data & Schema', icon: Database },
    { id: 'audit', label: 'Audit Logs', icon: FileText },
    { id: 'school', label: 'School Settings', icon: Settings },
  ];

  const handleSaveSchool = async (e: FormEvent) => {
    e.preventDefault();
    const res = await updateSettings({
      name: schoolName.trim(),
      location: location.trim(),
      academicYear: academicYear.trim(),
      term: term.trim(),
      contactEmail: contactEmail.trim(),
      requireHumanReviewBanner: requireBanner,
    });
    if (res.ok) {
      showToast({
        type: 'success',
        title: 'School settings updated',
        description: 'Changes have been saved.',
      });
    } else {
      showToast({
        type: 'error',
        title: 'Could not save settings',
        description: res.error,
      });
    }
  };

  const downloadSchemaSql = () => {
    const blob = new Blob([schemaSql], { type: 'text/sql;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'byimana_esb_postgresql_schema.sql';
    a.click();
    URL.revokeObjectURL(url);
  };

  const exportSessionJson = () => {
    const payload = {
      exportedAt: new Date().toISOString(),
      studentsCount: students.length,
      predictionsCount: predictions.length,
      students,
      predictions,
      auditLogs,
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `ESB_records_export_${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6">
      <div>
        <p className="text-xs text-[#64748B] dark:text-slate-400">
          Institutional administration · Backend-enforced RBAC architecture required in production
        </p>
        <h2 className="mt-1 font-display text-2xl font-semibold tracking-tight text-[#080B0A] dark:text-[#F1F5F3]">
          Administration &amp; System Configuration
        </h2>
      </div>

      {/* Tabs */}
      <div className="flex items-center gap-1 overflow-x-auto border-b border-[#E2E7E4] dark:border-[#222B27] pb-px">
        {tabs.map(({ id, label, icon: Icon }) => (
          <button
            key={id}
            type="button"
            onClick={() => setTab(id)}
            className={`inline-flex items-center gap-2 px-4 py-2.5 text-sm font-medium border-b-2 transition-colors whitespace-nowrap shrink-0 ${
              tab === id
                ? 'border-[#064E3B] dark:border-[#D4AF37] text-[#064E3B] dark:text-[#F6E2A0]'
                : 'border-transparent text-[#64748B] hover:text-[#080B0A] dark:hover:text-white'
            }`}
          >
            <Icon className="h-4 w-4" />
            {label}
          </button>
        ))}
      </div>

      {/* Users */}
      {tab === 'users' && (
        <div className="rounded-xl border border-[#E2E7E4] dark:border-[#222B27] bg-white dark:bg-[#101513] overflow-hidden">
          <div className="p-5 border-b border-[#E2E7E4] dark:border-[#222B27]">
            <h3 className="text-base font-semibold">Staff Directory</h3>
            <p className="text-xs text-[#64748B] dark:text-slate-400 mt-0.5">
              Students and parents do not have accounts in this system. Administrator permissions
              are enforced server-side.
            </p>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-[#F5F7F6] dark:bg-[#161D1A] text-xs font-semibold text-[#64748B] dark:text-slate-400">
                <tr>
                  <th className="py-3 px-4">Staff Member</th>
                  <th className="py-3 px-4">Department</th>
                  <th className="py-3 px-4">Assigned Role</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E2E7E4] dark:divide-[#222B27]">
                {staffUsers.map((st) => (
                  <tr key={st.id}>
                    <td className="py-3 px-4 whitespace-nowrap">
                      <p className="font-medium text-[#080B0A] dark:text-[#F1F5F3]">{st.name}</p>
                      <p className="text-xs text-[#64748B] dark:text-slate-400">{st.email}</p>
                    </td>
                    <td className="py-3 px-4 text-xs text-[#64748B] dark:text-slate-400 whitespace-nowrap">
                      {st.department}
                    </td>
                    <td className="py-3 px-4 whitespace-nowrap">
                      <select
                        value={st.roleId}
                        onChange={async (e) => {
                          const nextRoleId = e.target.value as StaffRoleId;
                          const def = ROLE_DEFINITIONS.find((r) => r.id === nextRoleId);
                          const res = await updateStaffRole(st.id, nextRoleId);
                          if (res.ok) {
                            showToast({
                              type: 'success',
                              title: 'Role updated',
                              description: `${st.name} assigned ${def?.name}.`,
                            });
                          } else {
                            showToast({
                              type: 'error',
                              title: 'Role update denied',
                              description: res.error,
                            });
                          }
                        }}
                        className="rounded-md border border-[#CBD5D0] dark:border-[#2A3530] bg-white dark:bg-[#080B0A] px-2.5 py-1.5 text-xs outline-none"
                      >
                        {ROLE_DEFINITIONS.map((r) => (
                          <option key={r.id} value={r.id}>
                            {r.name}
                          </option>
                        ))}
                      </select>
                    </td>
                    <td className="py-3 px-4 text-xs whitespace-nowrap">
                      {st.active ? 'Active' : 'Suspended'}
                    </td>
                    <td className="py-3 px-4 text-right whitespace-nowrap">
                      <button
                        type="button"
                        onClick={async () => {
                          const res = await toggleStaffActive(st.id, !st.active);
                          if (!res.ok) {
                            showToast({
                              type: 'error',
                              title: 'Update denied',
                              description: res.error,
                            });
                          }
                        }}
                        className="text-xs font-medium text-[#064E3B] dark:text-[#D4AF37] hover:underline"
                      >
                        {st.active ? 'Deactivate' : 'Activate'}
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Roles */}
      {tab === 'roles' && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {ROLE_DEFINITIONS.map((role) => (
            <div
              key={role.id}
              className="rounded-xl border border-[#E2E7E4] dark:border-[#222B27] bg-white dark:bg-[#101513] p-5 space-y-2.5"
            >
              <h3 className="text-sm font-semibold text-[#080B0A] dark:text-[#F1F5F3]">
                {role.name}
              </h3>
              <p className="text-xs text-[#64748B] dark:text-slate-400 leading-relaxed">
                {role.scope}
              </p>
              <p className="text-xs text-[#064E3B] dark:text-emerald-300 pt-1">
                {role.permissions.join(' · ')}
              </p>
            </div>
          ))}
        </div>
      )}

      {/* Backend Monitor */}
      {tab === 'backend' && (
        <div className="space-y-5">
          <BackendStatusBanner />

          <div className="rounded-xl border border-[#E2E7E4] dark:border-[#222B27] bg-white dark:bg-[#101513] p-6 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h3 className="text-base font-semibold">Live FastAPI Endpoints</h3>
                <p className="text-xs font-mono text-[#64748B] dark:text-slate-400 mt-0.5">
                  Base URL: {API_BASE_URL}
                </p>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => void refreshHealth()}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-[#E2E7E4] dark:border-[#222B27] px-3.5 py-2 text-xs font-medium hover:bg-[#F5F7F6] dark:hover:bg-[#161D1A]"
                >
                  <RefreshCw className="h-3.5 w-3.5" /> Re-check Health
                </button>
                <a
                  href={getBackendDocsUrl()}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1.5 rounded-lg bg-[#064E3B] hover:bg-[#04392B] text-white px-3.5 py-2 text-xs font-medium"
                >
                  Open /docs <ExternalLink className="h-3.5 w-3.5" />
                </a>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
              <div className="rounded-lg bg-[#F5F7F6] dark:bg-[#161D1A] p-3.5">
                <p className="text-[#64748B]">Service Status</p>
                <p className="mt-1 font-semibold capitalize">{status.state}</p>
              </div>
              <div className="rounded-lg bg-[#F5F7F6] dark:bg-[#161D1A] p-3.5">
                <p className="text-[#64748B]">Model A Loaded</p>
                <p className="mt-1 font-semibold">
                  {status.health ? (status.health.model_a_loaded ? 'Yes' : 'No') : '—'}
                </p>
              </div>
              <div className="rounded-lg bg-[#F5F7F6] dark:bg-[#161D1A] p-3.5">
                <p className="text-[#64748B]">Model B Loaded</p>
                <p className="mt-1 font-semibold">
                  {status.health ? (status.health.model_b_loaded ? 'Yes' : 'No') : '—'}
                </p>
              </div>
              <div className="rounded-lg bg-[#F5F7F6] dark:bg-[#161D1A] p-3.5">
                <p className="text-[#64748B]">Last Latency</p>
                <p className="mt-1 font-mono font-semibold tabular-nums">
                  {status.latencyMs !== null ? `${status.latencyMs} ms` : '—'}
                </p>
              </div>
            </div>

            <div className="divide-y divide-[#E2E7E4] dark:divide-[#222B27] text-xs font-mono">
              <div className="py-2.5 flex justify-between gap-4">
                <span>GET /</span>
                <span className="text-[#64748B]">API information &amp; running status</span>
              </div>
              <div className="py-2.5 flex justify-between gap-4">
                <span>GET /health</span>
                <span className="text-[#64748B]">Model A &amp; Model B load verification</span>
              </div>
              <div className="py-2.5 flex justify-between gap-4">
                <span>POST /predict/combination</span>
                <span className="text-[#64748B]">Model A · 23 O-Level features</span>
              </div>
              <div className="py-2.5 flex justify-between gap-4">
                <span>POST /predict/success</span>
                <span className="text-[#64748B]">Model B · 19 A-Level features</span>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Data & PostgreSQL Schema */}
      {tab === 'data' && (
        <div className="space-y-5">
          <div className="rounded-xl border border-[#E2E7E4] dark:border-[#222B27] bg-white dark:bg-[#101513] p-6 space-y-4">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <h3 className="text-base font-semibold">PostgreSQL Database Integration Blueprint</h3>
                <p className="text-xs text-[#64748B] dark:text-slate-400 mt-0.5">
                  Sensitive student records are deliberately NOT stored in browser localStorage. Use
                  this relational DDL schema to wire production persistence.
                </p>
              </div>
              <div className="flex flex-wrap gap-2">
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
                        description: `Added ${res.inserted} student record(s), skipped ${res.skipped} existing.`,
                      });
                    } else {
                      showToast({
                        type: 'error',
                        title: 'Import failed',
                        description: res.error,
                      });
                    }
                  }}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-[#064E3B] text-[#064E3B] dark:border-[#D4AF37] dark:text-[#F6E2A0] px-3.5 py-2 text-xs font-medium disabled:opacity-50"
                >
                  {seeding ? 'Importing...' : 'Load 12 Sample Students'}
                </button>
                <button
                  type="button"
                  onClick={downloadSchemaSql}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-[#064E3B] hover:bg-[#04392B] text-white px-3.5 py-2 text-xs font-medium"
                >
                  <Download className="h-3.5 w-3.5" /> Download schema.sql
                </button>
                <button
                  type="button"
                  onClick={exportSessionJson}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-[#E2E7E4] dark:border-[#222B27] px-3.5 py-2 text-xs font-medium hover:bg-[#F5F7F6] dark:hover:bg-[#161D1A]"
                >
                  <Download className="h-3.5 w-3.5" /> Export JSON
                </button>
              </div>
            </div>
            <pre className="max-h-96 overflow-auto rounded-lg bg-[#080B0A] text-slate-200 p-4 text-[11px] font-mono leading-relaxed">
              {schemaSql}
            </pre>
          </div>
        </div>
      )}

      {/* Audit Logs */}
      {tab === 'audit' && (
        <div className="rounded-xl border border-[#E2E7E4] dark:border-[#222B27] bg-white dark:bg-[#101513] overflow-hidden">
          <div className="p-5 border-b border-[#E2E7E4] dark:border-[#222B27]">
            <h3 className="text-base font-semibold">Institutional Audit Trail</h3>
            <p className="text-xs text-[#64748B] dark:text-slate-400 mt-0.5">
              Tracks student changes, saved live predictions, human reviews, and administrative
              updates.
            </p>
          </div>
          <div className="divide-y divide-[#E2E7E4] dark:divide-[#222B27]">
            {auditLogs.map((log) => (
              <div key={log.id} className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div>
                  <p className="text-sm font-medium text-[#080B0A] dark:text-[#F1F5F3]">
                    {log.action} · <span className="font-normal text-[#64748B]">{log.target}</span>
                  </p>
                  <p className="text-xs text-[#64748B] dark:text-slate-400 mt-0.5">
                    {log.details}
                  </p>
                </div>
                <div className="text-xs text-[#64748B] dark:text-slate-400 sm:text-right shrink-0">
                  <p>{log.actorName}</p>
                  <p className="font-mono text-[11px] tabular-nums">
                    {new Date(log.timestamp).toLocaleString()}
                  </p>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* School Settings */}
      {tab === 'school' && (
        <form
          onSubmit={handleSaveSchool}
          className="rounded-xl border border-[#E2E7E4] dark:border-[#222B27] bg-white dark:bg-[#101513] p-6 space-y-4 max-w-2xl"
        >
          <h3 className="text-base font-semibold">School Information Settings</h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="sm:col-span-2">
              <label className="block text-xs font-medium mb-1">Institution Name</label>
              <input
                value={schoolName}
                onChange={(e) => setSchoolName(e.target.value)}
                className="w-full rounded-lg border border-[#CBD5D0] dark:border-[#2A3530] bg-white dark:bg-[#080B0A] px-3 py-2 text-sm outline-none"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="block text-xs font-medium mb-1">Location</label>
              <input
                value={location}
                onChange={(e) => setLocation(e.target.value)}
                className="w-full rounded-lg border border-[#CBD5D0] dark:border-[#2A3530] bg-white dark:bg-[#080B0A] px-3 py-2 text-sm outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">Academic Year</label>
              <input
                value={academicYear}
                onChange={(e) => setAcademicYear(e.target.value)}
                className="w-full rounded-lg border border-[#CBD5D0] dark:border-[#2A3530] bg-white dark:bg-[#080B0A] px-3 py-2 text-sm outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">Current Term</label>
              <input
                value={term}
                onChange={(e) => setTerm(e.target.value)}
                className="w-full rounded-lg border border-[#CBD5D0] dark:border-[#2A3530] bg-white dark:bg-[#080B0A] px-3 py-2 text-sm outline-none"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="block text-xs font-medium mb-1">Academic Office Contact Email</label>
              <input
                type="email"
                value={contactEmail}
                onChange={(e) => setContactEmail(e.target.value)}
                className="w-full rounded-lg border border-[#CBD5D0] dark:border-[#2A3530] bg-white dark:bg-[#080B0A] px-3 py-2 text-sm outline-none"
              />
            </div>
          </div>

          <label className="flex items-center gap-2.5 text-sm text-[#64748B] dark:text-slate-300 pt-1">
            <input
              type="checkbox"
              checked={requireBanner}
              onChange={(e) => setRequireBanner(e.target.checked)}
              className="h-4 w-4 rounded"
            />
            Display mandatory human-review disclaimer banner on dashboard
          </label>

          <div className="pt-2">
            <button
              type="submit"
              className="rounded-lg bg-[#064E3B] hover:bg-[#04392B] text-white px-5 py-2 text-sm font-semibold transition-colors"
            >
              Save Settings
            </button>
          </div>
        </form>
      )}
    </div>
  );
}
