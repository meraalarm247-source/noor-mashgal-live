import React, { useState } from 'react';
import { LogOut, RefreshCw, ShieldAlert, Clock, UserPlus, Sun, Moon, Languages } from 'lucide-react';
import { t } from '../lib/i18n';
import type { Karigar, Language, ThemeMode } from '../types/shop';
import { PWAInstallControl } from './PWAUI';

interface LoginScreenProps {
  lang: Language;
  theme: ThemeMode;
  onToggleLang: () => void;
  onToggleTheme: () => void;
  onSignIn: () => Promise<void>;
  signingIn: boolean;
  errorMsg: string | null;
  blockedNotice: string | null;
}

export const LoginScreen: React.FC<LoginScreenProps> = ({
  lang,
  theme,
  onToggleLang,
  onToggleTheme,
  onSignIn,
  signingIn,
  errorMsg,
  blockedNotice,
}) => {
  const tr = t(lang);

  return (
    <div className="min-h-screen flex flex-col bg-[#FDFBF7] dark:bg-[#140D0D] text-[#1E1414] dark:text-[#F5EFE6]">
      <header className="w-full max-w-6xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
        <span className="font-display text-lg font-bold tracking-tight text-[#8B0000] dark:text-[#F3D97E] whitespace-nowrap shrink-0">
          Mashgal Haifat Noor
        </span>
        <div className="flex items-center gap-2 shrink-0">
          <PWAInstallControl lang={lang} compact />
          <button
            type="button"
            onClick={onToggleLang}
            className="min-h-[44px] px-3 rounded-xl border border-[#D4AF37]/30 text-xs font-semibold flex items-center gap-1.5 hover:bg-black/5 dark:hover:bg-white/5 whitespace-nowrap"
          >
            <Languages className="h-4 w-4 text-[#D4AF37]" />
            <span>{lang === 'roman_ur' ? 'EN' : 'اردو / Roman'}</span>
          </button>
          <button
            type="button"
            onClick={onToggleTheme}
            aria-label="Toggle theme"
            className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl border border-[#D4AF37]/30 hover:bg-black/5 dark:hover:bg-white/5"
          >
            {theme === 'dark' ? <Sun className="h-4 w-4 text-[#D4AF37]" /> : <Moon className="h-4 w-4 text-[#8B0000]" />}
          </button>
        </div>
      </header>

      <main className="flex-1 w-full max-w-6xl mx-auto px-4 sm:px-6 py-8 lg:py-16 grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-stretch">
        <div className="lg:col-span-6 flex flex-col justify-center">
          <p className="text-xs font-semibold tracking-wider text-[#8B0000] dark:text-[#D4AF37]">
            مشغل هيفة نور للخياطة النسائية · {tr.brandSub}
          </p>
          <h1
            className="mt-3 font-display text-3xl sm:text-5xl font-bold leading-tight text-[#1E1414] dark:text-[#F5EFE6]"
            style={{ textWrap: 'balance' }}
          >
            {tr.signInTitle}
          </h1>
          <p className="mt-4 text-base leading-relaxed text-[#5E4B4B] dark:text-[#C9BABA] max-w-xl">
            {tr.signInSub}
          </p>

          {blockedNotice && (
            <div className="mt-6 flex items-start gap-3 rounded-2xl border border-red-500/40 bg-red-900/15 p-4 text-sm text-red-700 dark:text-red-300">
              <ShieldAlert className="h-5 w-5 shrink-0 mt-0.5" />
              <span>{blockedNotice}</span>
            </div>
          )}

          {errorMsg && (
            <div className="mt-4 rounded-2xl border border-amber-500/40 bg-amber-500/10 p-3.5 text-xs text-amber-800 dark:text-amber-200">
              {errorMsg}
            </div>
          )}

          <div className="mt-8 flex flex-wrap items-center gap-4">
            <button
              type="button"
              disabled={signingIn}
              onClick={onSignIn}
              className="min-h-[52px] px-6 py-3 rounded-2xl bg-[#8B0000] hover:bg-[#6E0000] disabled:opacity-60 text-[#F3D97E] font-semibold text-sm flex items-center gap-3 shadow-lg shadow-[#8B0000]/25 transition-transform active:scale-[0.98]"
            >
              <svg className="h-5 w-5 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
                <path
                  fill="#F3D97E"
                  d="M21.35 11.1h-9.17v2.73h6.51c-.33 3.81-3.5 5.44-6.5 5.44C8.36 19.27 5 16.25 5 12c0-4.1 3.2-7.27 7.2-7.27 3.09 0 4.9 1.97 4.9 1.97L19 4.72S16.56 2 12.1 2C6.42 2 2.03 6.8 2.03 12c0 5.05 4.13 10 10.22 10 5.35 0 9.25-3.67 9.25-9.09 0-1.15-.15-1.81-.15-1.81Z"
                />
              </svg>
              <span>{signingIn ? tr.signingIn : tr.signInBtn}</span>
            </button>
            <PWAInstallControl lang={lang} />
          </div>

          <div className="mt-8 pt-6 border-t border-[#8B0000]/15 dark:border-[#D4AF37]/15 flex flex-wrap items-center gap-x-4 gap-y-2 text-xs text-[#6F5C5C] dark:text-[#A99696]">
            <span>{tr.liveSyncLabel}</span>
            <span aria-hidden="true">·</span>
            <span>SAR Currency</span>
            <span aria-hidden="true">·</span>
            <span>Offline IndexedDB Ready</span>
          </div>
        </div>

        <div className="lg:col-span-6 flex">
          <div className="relative w-full min-h-[240px] lg:min-h-[420px] rounded-3xl overflow-hidden border border-[#D4AF37]/30 bg-[#2C1E1E] shadow-2xl">
            <img
              src="/src/assets/images/atelier_silk_banner_1797227040144.jpg"
              alt="Mashgal Haifat Noor tailoring atelier"
              referrerPolicy="no-referrer"
              className="h-full w-full object-cover"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-[#140D0D]/90 via-[#140D0D]/25 to-transparent" />
            <div className="absolute bottom-5 left-5 right-5 text-[#F5EFE6]">
              <p className="text-xs font-medium text-[#D4AF37]">
                {tr.brandSub}
              </p>
              <p className="mt-1 font-display text-xl font-semibold">
                مشغل هيفة نور للخياطة النسائية
              </p>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
};

interface KarigarOnboardingProps {
  lang: Language;
  userEmail: string;
  defaultName: string;
  karigarRecord: Karigar | null;
  onSubmitJoin: (name: string) => Promise<void>;
  onSignOut: () => Promise<void>;
}

export const KarigarOnboardingScreen: React.FC<KarigarOnboardingProps> = ({
  lang,
  userEmail,
  defaultName,
  karigarRecord,
  onSubmitJoin,
  onSignOut,
}) => {
  const tr = t(lang);
  const [name, setName] = useState(karigarRecord?.name || defaultName || '');
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    setSubmitting(true);
    try {
      await onSubmitJoin(name.trim());
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center p-4 bg-[#FDFBF7] dark:bg-[#140D0D] text-[#1E1414] dark:text-[#F5EFE6]">
      <div className="w-full max-w-md rounded-3xl border border-[#D4AF37]/30 bg-white dark:bg-[#2C1E1E] p-6 sm:p-8 shadow-2xl">
        <div className="flex items-center justify-between gap-2">
          <span className="font-display text-lg font-bold text-[#8B0000] dark:text-[#F3D97E]">
            Mashgal Haifat Noor
          </span>
          <button
            type="button"
            onClick={onSignOut}
            className="min-h-[44px] px-3 rounded-xl text-xs font-semibold flex items-center gap-1.5 text-[#8B0000] dark:text-[#D4AF37] hover:bg-black/5 dark:hover:bg-white/5"
          >
            <LogOut className="h-4 w-4" />
            <span>{tr.signOut}</span>
          </button>
        </div>

        <p className="mt-2 text-xs text-[#6F5C5C] dark:text-[#B4A3A3] truncate">{userEmail}</p>

        {!karigarRecord ? (
          <form onSubmit={handleSubmit} className="mt-6 space-y-4">
            <div className="flex items-center gap-3 text-[#8B0000] dark:text-[#F3D97E]">
              <UserPlus className="h-6 w-6 shrink-0" />
              <h2 className="font-display text-2xl font-bold">{tr.joinTitle}</h2>
            </div>
            <p className="text-sm leading-relaxed opacity-85">{tr.joinDesc}</p>
            <div>
              <label className="block text-xs font-semibold mb-1.5">{tr.yourName}</label>
              <input
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g. Muhammad Tariq"
                className="w-full min-h-[44px] rounded-xl border border-[#D4AF37]/35 bg-[#FDFBF7] dark:bg-[#140D0D] px-3.5 py-2.5 text-sm focus:outline-none focus:border-[#D4AF37]"
              />
            </div>
            <button
              type="submit"
              disabled={submitting || !name.trim()}
              className="w-full min-h-[48px] rounded-xl bg-[#8B0000] hover:bg-[#6E0000] disabled:opacity-50 text-[#F3D97E] font-semibold text-sm transition-colors"
            >
              {submitting ? '...' : tr.submitRequest}
            </button>
          </form>
        ) : karigarRecord.status === 'pending' ? (
          <div className="mt-6 space-y-4">
            <div className="flex items-center gap-3 text-[#D4AF37]">
              <Clock className="h-6 w-6 shrink-0" />
              <h2 className="font-display text-2xl font-bold text-[#8B0000] dark:text-[#F3D97E]">
                {tr.waitingTitle}
              </h2>
            </div>
            <p className="text-sm leading-relaxed opacity-85">{tr.waitingDesc}</p>
            <div className="rounded-2xl border border-[#D4AF37]/25 bg-[#FDFBF7] dark:bg-[#140D0D] p-4 text-xs space-y-1">
              <p className="font-semibold">{karigarRecord.name}</p>
              <p className="opacity-75">{karigarRecord.email}</p>
              <p className="text-[#D4AF37] font-semibold pt-1">Status: Pending Approval</p>
            </div>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="mt-6 space-y-4">
            <div className="flex items-center gap-3 text-red-500">
              <RefreshCw className="h-6 w-6 shrink-0" />
              <h2 className="font-display text-2xl font-bold">{tr.rejectedTitle}</h2>
            </div>
            <p className="text-sm leading-relaxed opacity-85">{tr.rejectedDesc}</p>
            <div>
              <label className="block text-xs font-semibold mb-1.5">{tr.yourName}</label>
              <input
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="w-full min-h-[44px] rounded-xl border border-[#D4AF37]/35 bg-[#FDFBF7] dark:bg-[#140D0D] px-3.5 py-2.5 text-sm"
              />
            </div>
            <button
              type="submit"
              disabled={submitting || !name.trim()}
              className="w-full min-h-[48px] rounded-xl bg-[#8B0000] hover:bg-[#6E0000] text-[#F3D97E] font-semibold text-sm"
            >
              {tr.reapply}
            </button>
          </form>
        )}
      </div>
    </div>
  );
};
