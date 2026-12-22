import { useState, type ReactNode } from 'react';
import { NavLink, useLocation, useNavigate } from 'react-router-dom';
import {
  LayoutDashboard,
  Users,
  Compass,
  TrendingUp,
  History,
  BarChart3,
  Settings,
  LogOut,
  Sun,
  Moon,
  Menu,
  X,
} from 'lucide-react';
import { ASSETS } from '../../config/assets';
import { useAuth } from '../../context/AuthContext';
import { useTheme } from '../../context/ThemeContext';
import { BackendStatusBanner } from '../ui/BackendStatusBanner';
import { SafeImage } from '../ui/SafeImage';

const NAV_ITEMS = [
  { to: '/dashboard', label: 'Home', icon: LayoutDashboard },
  { to: '/students', label: 'Students', icon: Users },
  { to: '/predict/combination', label: 'Choose A-Level', icon: Compass },
  { to: '/predict/success', label: 'Check Exam Risk', icon: TrendingUp },
  { to: '/history', label: 'Saved Results', icon: History },
  { to: '/analytics', label: 'Reports & Charts', icon: BarChart3 },
  { to: '/admin', label: 'Settings', icon: Settings },
];

const ROUTE_TITLES: Record<string, { title: string; section: string }> = {
  '/dashboard': { section: 'ESB', title: 'Home' },
  '/students': { section: 'ESB', title: 'Students' },
  '/predict/combination': { section: 'For S3', title: 'Choose A-Level Combination' },
  '/predict/success': { section: 'For S4–S6', title: 'Check Exam Readiness' },
  '/history': { section: 'Archive', title: 'Saved Results' },
  '/analytics': { section: 'Insights', title: 'Reports & Charts' },
  '/admin': { section: 'ESB', title: 'Settings & Staff' },
};

export function AppLayout({ children }: { children: ReactNode }) {
  const [mobileOpen, setMobileOpen] = useState(false);
  const { user, signOut } = useAuth();
  const { theme, toggleTheme } = useTheme();
  const location = useLocation();
  const navigate = useNavigate();

  const meta = location.pathname.startsWith('/students/')
    ? { section: 'Students', title: 'Student Profile' }
    : ROUTE_TITLES[location.pathname] ?? { section: 'ESB', title: 'Workspace' };

  const handleLogout = async () => {
    await signOut();
    navigate('/login');
  };

  const sidebarContent = (
    <div className="flex h-full flex-col bg-[#064E3B] text-white">
      <div className="flex items-center justify-between gap-3 px-5 py-5 border-b border-white/10">
        <div className="flex items-center gap-3 min-w-0">
          <SafeImage
            src={ASSETS.schoolCrest}
            alt="École des Sciences Byimana crest"
            className="h-10 w-10 rounded-lg object-cover shrink-0 border border-[#D4AF37]/40"
            fallbackLabel="ESB"
          />
          <div className="min-w-0">
            <p className="font-display text-sm font-semibold tracking-tight text-white truncate">
              Byimana ESB
            </p>
            <p className="text-[11px] text-white/70 truncate">
              Pathway &amp; Success System
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={() => setMobileOpen(false)}
          aria-label="Close navigation menu"
          className="lg:hidden text-white/80 hover:text-white p-1"
        >
          <X className="h-5 w-5" />
        </button>
      </div>

      <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-1" aria-label="Main navigation">
        {NAV_ITEMS.map(({ to, label, icon: Icon }) => (
          <NavLink
            key={to}
            to={to}
            onClick={() => setMobileOpen(false)}
            className={({ isActive }) =>
              `flex items-center gap-3 rounded-lg px-3.5 py-2.5 text-sm font-medium transition-colors whitespace-nowrap ${
                isActive
                  ? 'bg-white/15 text-[#F6E2A0]'
                  : 'text-white/80 hover:bg-white/[0.08] hover:text-white'
              }`
            }
          >
            <Icon className="h-4.5 w-4.5 shrink-0" />
            <span className="truncate">{label}</span>
          </NavLink>
        ))}
      </nav>

      <div className="border-t border-white/10 p-4">
        <div className="flex items-center gap-3">
          <SafeImage
            src={ASSETS.dosAvatar}
            alt={user?.name ?? 'Staff profile'}
            className="h-9 w-9 rounded-full object-cover shrink-0 border border-white/25"
          />
          <div className="min-w-0 flex-1">
            <p className="text-xs font-semibold text-white truncate">{user?.name ?? 'Staff Member'}</p>
            <p className="text-[11px] text-white/70 truncate">{user?.roleLabel ?? 'Staff'}</p>
          </div>
          <button
            type="button"
            onClick={() => void handleLogout()}
            title="Sign out"
            aria-label="Sign out"
            className="p-2 rounded-lg text-white/75 hover:text-white hover:bg-white/10 transition-colors shrink-0"
          >
            <LogOut className="h-4 w-4" />
          </button>
        </div>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen flex bg-[#F5F7F6] dark:bg-[#080B0A] text-[#080B0A] dark:text-[#F1F5F3]">
      <aside className="hidden lg:block lg:w-64 xl:w-[268px] shrink-0 sticky top-0 h-screen no-print">
        {sidebarContent}
      </aside>

      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex no-print">
          <div
            className="fixed inset-0 bg-black/55 backdrop-blur-[2px]"
            onClick={() => setMobileOpen(false)}
          />
          <aside className="relative z-10 w-72 max-w-[85vw] h-full shadow-2xl">
            {sidebarContent}
          </aside>
        </div>
      )}

      <div className="flex-1 min-w-0 flex flex-col">
        <header className="sticky top-0 z-30 h-16 border-b border-[#E2E7E4] dark:border-[#222B27] bg-white/95 dark:bg-[#101513]/95 backdrop-blur-sm px-4 sm:px-6 lg:px-8 flex items-center justify-between gap-4 no-print">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              aria-label="Open navigation menu"
              className="lg:hidden p-2 -ml-2 rounded-lg text-[#080B0A] dark:text-[#F1F5F3] hover:bg-[#F5F7F6] dark:hover:bg-[#161D1A]"
            >
              <Menu className="h-5 w-5" />
            </button>
            <div className="flex items-center gap-2 min-w-0 text-sm">
              <span className="hidden sm:inline text-[#64748B] dark:text-slate-400 whitespace-nowrap shrink-0">
                {meta.section}
              </span>
              <span className="hidden sm:inline text-[#CBD5D0] dark:text-slate-600" aria-hidden="true">
                /
              </span>
              <h1 className="font-display font-semibold text-[#080B0A] dark:text-[#F1F5F3] truncate">
                {meta.title}
              </h1>
            </div>
          </div>

          <div className="flex items-center gap-4 shrink-0">
            <div className="hidden md:block">
              <BackendStatusBanner compact />
            </div>
            <button
              type="button"
              onClick={toggleTheme}
              aria-label={theme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme'}
              className="p-2 rounded-lg border border-[#E2E7E4] dark:border-[#222B27] text-[#64748B] dark:text-slate-300 hover:text-[#080B0A] dark:hover:text-white hover:bg-[#F5F7F6] dark:hover:bg-[#161D1A] transition-colors shrink-0"
            >
              {theme === 'dark' ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
            </button>
          </div>
        </header>

        <main className="flex-1 px-4 sm:px-6 lg:px-8 py-6 max-w-[1440px] w-full mx-auto">
          {children}
        </main>
      </div>
    </div>
  );
}
