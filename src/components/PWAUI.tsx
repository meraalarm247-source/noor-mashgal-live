import React, { useState } from 'react';
import { Download, Share, Smartphone, WifiOff, X, Bell, CheckCircle2, AlertTriangle } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';
import { useOnlineStatus } from '../hooks/useOnlineStatus';
import { t } from '../lib/i18n';
import type { Language, ToastNotice } from '../types/shop';

export const PWAInstallControl: React.FC<{ lang: Language; compact?: boolean }> = ({ lang, compact }) => {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showGuide, setShowGuide] = useState(false);
  const tr = t(lang);

  if (isInstalled) return null;

  const handleClick = async () => {
    if (isInstallable) {
      const accepted = await install();
      if (accepted) return;
    }
    setShowGuide(true);
  };

  return (
    <>
      <button
        type="button"
        onClick={handleClick}
        className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl bg-[#D4AF37] px-3 py-1.5 text-xs font-semibold text-[#140D0D] transition-transform active:scale-[0.98] hover:bg-[#E2C258] whitespace-nowrap shrink-0"
      >
        <Download className="h-3.5 w-3.5 shrink-0" />
        <span>{compact ? 'Install' : tr.installApp}</span>
      </button>

      {showGuide && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/70 backdrop-blur-sm p-0 sm:p-4">
          <div className="w-full max-w-md rounded-t-3xl sm:rounded-3xl border border-[#D4AF37]/30 bg-[#FDFBF7] dark:bg-[#2C1E1E] p-6 text-[#1E1414] dark:text-[#F5EFE6] shadow-2xl">
            <div className="mx-auto mb-4 h-1.5 w-10 rounded-full bg-[#D4AF37]/40 sm:hidden" />
            <div className="flex items-start justify-between gap-4">
              <h3 className="font-display text-xl font-bold text-[#8B0000] dark:text-[#F3D97E]">
                {isIOS ? tr.iosInstallTitle : tr.androidInstallTitle}
              </h3>
              <button
                type="button"
                onClick={() => setShowGuide(false)}
                aria-label={tr.close}
                className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl hover:bg-black/5 dark:hover:bg-white/10"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            {isIOS ? (
              <ol className="mt-4 space-y-3 text-sm leading-relaxed">
                <li className="flex items-start gap-3">
                  <span className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-lg bg-[#8B0000] text-xs font-bold text-[#F3D97E]">
                    1
                  </span>
                  <span>
                    {tr.iosInstallStep1}{' '}
                    <Share className="inline h-4 w-4 text-[#D4AF37] align-text-bottom" />
                  </span>
                </li>
                <li className="flex items-start gap-3">
                  <span className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-lg bg-[#8B0000] text-xs font-bold text-[#F3D97E]">
                    2
                  </span>
                  <span>{tr.iosInstallStep2}</span>
                </li>
              </ol>
            ) : (
              <ol className="mt-4 space-y-3 text-sm leading-relaxed">
                <li className="flex items-start gap-3">
                  <span className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-lg bg-[#8B0000] text-xs font-bold text-[#F3D97E]">
                    1
                  </span>
                  <span>{tr.androidInstallStep1}</span>
                </li>
                <li className="flex items-start gap-3">
                  <span className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-lg bg-[#8B0000] text-xs font-bold text-[#F3D97E]">
                    2
                  </span>
                  <span>{tr.androidInstallStep2}</span>
                </li>
                <li className="flex items-start gap-3">
                  <span className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-lg bg-[#8B0000] text-xs font-bold text-[#F3D97E]">
                    3
                  </span>
                  <span>{tr.androidInstallStep3}</span>
                </li>
              </ol>
            )}
            <button
              type="button"
              onClick={() => setShowGuide(false)}
              className="mt-6 w-full min-h-[44px] rounded-xl bg-[#8B0000] px-4 py-2.5 text-sm font-semibold text-[#F3D97E] hover:bg-[#6E0000] transition-colors"
            >
              {tr.close}
            </button>
          </div>
        </div>
      )}
    </>
  );
};

export const IOSInstallHelperBanner: React.FC<{ lang: Language }> = ({ lang }) => {
  const { isInstalled, isIOS } = usePWAInstall();
  const [dismissed, setDismissed] = useState(() => {
    try {
      return localStorage.getItem('mhn_ios_banner_dismissed') === '1';
    } catch {
      return false;
    }
  });
  const [openGuide, setOpenGuide] = useState(false);
  const tr = t(lang);

  if (isInstalled || !isIOS || dismissed) return null;

  const dismiss = () => {
    setDismissed(true);
    try {
      localStorage.setItem('mhn_ios_banner_dismissed', '1');
    } catch {
      // ignore storage failure
    }
  };

  return (
    <>
      <div className="mb-4 flex items-center justify-between gap-3 rounded-2xl border border-[#D4AF37]/35 bg-[#8B0000]/10 dark:bg-[#2C1E1E] px-4 py-2.5 text-xs">
        <div className="flex items-center gap-2.5 min-w-0">
          <Smartphone className="h-4 w-4 shrink-0 text-[#8B0000] dark:text-[#D4AF37]" />
          <span className="truncate font-medium">{tr.iosInstallBanner}</span>
        </div>
        <div className="flex items-center gap-1 shrink-0">
          <button
            type="button"
            onClick={() => setOpenGuide(true)}
            className="min-h-[36px] px-2.5 font-semibold text-[#8B0000] dark:text-[#F3D97E] underline underline-offset-4 whitespace-nowrap"
          >
            {tr.howTo}
          </button>
          <button
            type="button"
            onClick={dismiss}
            aria-label={tr.close}
            className="min-h-[36px] min-w-[36px] flex items-center justify-center rounded-lg opacity-70 hover:opacity-100"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      </div>

      {openGuide && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/70 backdrop-blur-sm p-0 sm:p-4">
          <div className="w-full max-w-md rounded-t-3xl sm:rounded-3xl border border-[#D4AF37]/30 bg-[#FDFBF7] dark:bg-[#2C1E1E] p-6 shadow-2xl">
            <div className="mx-auto mb-4 h-1.5 w-10 rounded-full bg-[#D4AF37]/40 sm:hidden" />
            <h3 className="font-display text-xl font-bold text-[#8B0000] dark:text-[#F3D97E]">
              {tr.iosInstallTitle}
            </h3>
            <ol className="mt-4 space-y-3 text-sm">
              <li>1. {tr.iosInstallStep1}</li>
              <li>2. {tr.iosInstallStep2}</li>
            </ol>
            <button
              type="button"
              onClick={() => setOpenGuide(false)}
              className="mt-6 w-full min-h-[44px] rounded-xl bg-[#8B0000] px-4 py-2.5 text-sm font-semibold text-[#F3D97E]"
            >
              {tr.close}
            </button>
          </div>
        </div>
      )}
    </>
  );
};

export const OfflineIndicator: React.FC<{ lang: Language }> = ({ lang }) => {
  const isOnline = useOnlineStatus();
  const tr = t(lang);
  if (isOnline) return null;

  return (
    <div className="mx-auto max-w-7xl px-4 pt-2">
      <div className="flex items-center gap-2.5 rounded-xl border border-amber-500/40 bg-amber-500/15 px-3.5 py-2 text-xs font-medium text-amber-800 dark:text-amber-200">
        <WifiOff className="h-4 w-4 shrink-0" />
        <span>{tr.offlineBanner}</span>
      </div>
    </div>
  );
};

export const ToastStack: React.FC<{
  toasts: ToastNotice[];
  onDismiss: (id: string) => void;
}> = ({ toasts, onDismiss }) => {
  if (toasts.length === 0) return null;

  return (
    <div className="fixed top-16 right-3 left-3 sm:left-auto sm:w-96 z-50 flex flex-col gap-2 pointer-events-none">
      {toasts.map((toast) => (
        <div
          key={toast.id}
          className="pointer-events-auto flex items-start gap-3 rounded-2xl border border-[#D4AF37]/40 bg-[#FDFBF7]/95 dark:bg-[#2C1E1E]/95 backdrop-blur-md p-3.5 shadow-xl text-[#1E1414] dark:text-[#F5EFE6]"
        >
          <div className="mt-0.5 shrink-0">
            {toast.tone === 'emerald' ? (
              <CheckCircle2 className="h-4 w-4 text-emerald-500" />
            ) : toast.tone === 'amber' ? (
              <AlertTriangle className="h-4 w-4 text-amber-500" />
            ) : (
              <Bell className="h-4 w-4 text-[#D4AF37]" />
            )}
          </div>
          <div className="min-w-0 flex-1">
            <p className="text-xs font-semibold">{toast.title}</p>
            <p className="mt-0.5 text-xs opacity-80 break-words">{toast.body}</p>
          </div>
          <button
            type="button"
            onClick={() => onDismiss(toast.id)}
            className="min-h-[32px] min-w-[32px] flex items-center justify-center rounded-lg opacity-60 hover:opacity-100"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      ))}
    </div>
  );
};
