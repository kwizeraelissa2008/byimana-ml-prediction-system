import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Sun, Moon, Loader2, ShieldCheck, AlertCircle } from 'lucide-react';
import { ASSETS } from '../config/assets';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import { useToast } from '../components/ui/Toast';
import { SafeImage } from '../components/ui/SafeImage';

export function LoginPage() {
  const [signingIn, setSigningIn] = useState(false);
  const { signIn, authError } = useAuth();
  const { theme, toggleTheme } = useTheme();
  const { showToast } = useToast();
  const navigate = useNavigate();

  const handleGoogleSignIn = async () => {
    setSigningIn(true);
    const res = await signIn();
    setSigningIn(false);

    if (res.ok) {
      showToast({
        type: 'success',
        title: 'Signed in',
        description: 'Your staff session is verified and ready.',
      });
      navigate('/dashboard');
    }
  };

  return (
    <div className="min-h-screen grid grid-cols-1 lg:grid-cols-2 bg-[#F5F7F6] dark:bg-[#080B0A]">
      {/* Left Institutional Visual Panel */}
      <div className="relative hidden lg:flex flex-col justify-between overflow-hidden bg-[#064E3B] text-white p-10">
        <SafeImage
          src={ASSETS.campusLogin}
          alt="École des Sciences Byimana campus surrounded by emerald hills"
          className="absolute inset-0 h-full w-full object-cover"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-[#04241B]/95 via-[#064E3B]/70 to-[#04241B]/50" />

        <div className="relative z-10 flex items-center gap-3.5">
          <SafeImage
            src={ASSETS.schoolCrest}
            alt="École des Sciences Byimana crest"
            className="h-12 w-12 rounded-xl object-cover border border-[#D4AF37]/60"
            fallbackLabel="ESB"
          />
          <div>
            <p className="font-display text-lg font-semibold tracking-tight">
              École des Sciences Byimana
            </p>
            <p className="text-xs text-[#F6E2A0]">Ruhango District · Southern Province, Rwanda</p>
          </div>
        </div>

        <div className="relative z-10 max-w-lg space-y-4">
          <p className="text-xs font-medium text-[#F6E2A0]">
            Academic Decision-Support Platform
          </p>
          <h2 className="font-display text-3xl xl:text-4xl font-semibold leading-tight tracking-tight text-white">
            Byimana Student Success &amp; Pathway Prediction System
          </h2>
          <p className="text-sm leading-relaxed text-white/85">
            Supports S3 pathway exploration and A-Level national examination readiness reviews
            using live machine learning services. Every prediction requires mandatory educator
            review before any academic action.
          </p>
          <div className="pt-2 border-t border-white/20 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-white/75">
            <span>Model A · Combination Recommendation</span>
            <span aria-hidden="true">·</span>
            <span>Model B · Exam Readiness</span>
          </div>
        </div>
      </div>

      {/* Right Authentication Panel */}
      <div className="flex flex-col justify-between p-6 sm:p-10 lg:p-14">
        <div className="flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 lg:hidden">
            <SafeImage
              src={ASSETS.schoolCrest}
              alt="ESB Crest"
              className="h-10 w-10 rounded-lg object-cover border border-[#D4AF37]/50"
              fallbackLabel="ESB"
            />
            <span className="font-display text-sm font-semibold text-[#064E3B] dark:text-[#F6E2A0]">
              Byimana ESB
            </span>
          </div>
          <div className="ml-auto">
            <button
              type="button"
              onClick={toggleTheme}
              aria-label="Toggle color theme"
              className="p-2 rounded-lg border border-[#E2E7E4] dark:border-[#222B27] bg-white dark:bg-[#101513] text-[#64748B] dark:text-slate-300 hover:text-[#080B0A] dark:hover:text-white transition-colors"
            >
              {theme === 'dark' ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
            </button>
          </div>
        </div>

        <div className="w-full max-w-md mx-auto my-auto py-8">
          <div className="mb-8">
            <h1 className="font-display text-2xl sm:text-3xl font-semibold tracking-tight text-[#080B0A] dark:text-[#F1F5F3]">
              Staff Sign In
            </h1>
            <p className="mt-2 text-sm text-[#64748B] dark:text-slate-400 leading-relaxed">
              Sign in with your verified Google account to access École des Sciences Byimana
              student records, pathway predictions, and human review workflows.
            </p>
          </div>

          <div className="rounded-xl border border-[#E2E7E4] dark:border-[#222B27] bg-white dark:bg-[#101513] p-6 space-y-5">
            <button
              type="button"
              onClick={() => void handleGoogleSignIn()}
              disabled={signingIn}
              className="w-full inline-flex items-center justify-center gap-3 rounded-lg bg-[#064E3B] hover:bg-[#04392B] disabled:opacity-60 text-white font-semibold py-3 px-4 text-sm transition-colors"
            >
              {signingIn ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Signing in...
                </>
              ) : (
                <>
                  <svg className="h-4.5 w-4.5 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
                    <path
                      fill="#FFFFFF"
                      d="M21.8 12.23c0-.72-.06-1.42-.18-2.09H12v3.96h5.5a4.7 4.7 0 0 1-2.04 3.08v2.56h3.3c1.93-1.78 3.04-4.4 3.04-7.51Z"
                    />
                    <path
                      fill="#F6E2A0"
                      d="M12 22c2.76 0 5.07-.91 6.76-2.47l-3.3-2.56c-.91.61-2.08.98-3.46.98-2.66 0-4.92-1.8-5.73-4.22H2.86v2.64A10 10 0 0 0 12 22Z"
                    />
                    <path
                      fill="#E2E8F0"
                      d="M6.27 13.73A5.97 5.97 0 0 1 5.96 12c0-.6.11-1.18.31-1.73V7.63H2.86A10 10 0 0 0 2 12c0 1.61.39 3.14 1.08 4.49l3.19-2.76Z"
                    />
                    <path
                      fill="#FFFFFF"
                      d="M12 6.05c1.5 0 2.85.52 3.91 1.53l2.93-2.93C17.06 2.98 14.75 2 12 2a10 10 0 0 0-9.14 5.63l3.41 2.64C7.08 7.85 9.34 6.05 12 6.05Z"
                    />
                  </svg>
                  Sign in with Google
                </>
              )}
            </button>

            {authError && (
              <div
                role="alert"
                className="flex items-start gap-2.5 rounded-lg border border-red-300 dark:border-red-900 bg-red-50 dark:bg-red-950/30 p-3 text-xs text-red-800 dark:text-red-200"
              >
                <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
                <span>{authError}</span>
              </div>
            )}

            <div className="flex items-start gap-2.5 pt-2 border-t border-[#E2E7E4] dark:border-[#222B27] text-xs text-[#64748B] dark:text-slate-400 leading-relaxed">
              <ShieldCheck className="h-4 w-4 shrink-0 mt-0.5 text-[#064E3B] dark:text-[#D4AF37]" />
              <p>
                Authorized staff access only. Protected records are synced securely and role-based
                permissions are enforced server-side.
              </p>
            </div>
          </div>
        </div>

        <p className="text-center text-xs text-[#64748B] dark:text-slate-500">
          École des Sciences Byimana · Staff-only portal (Students &amp; parents do not require accounts)
        </p>
      </div>
    </div>
  );
}
