import React, { useRef, useState } from 'react';
import { Bell, Download, Languages, Megaphone, Moon, RotateCcw, Sun, Upload, X } from 'lucide-react';
import { t } from '../lib/i18n';
import type { Language, ShopInfo, ThemeMode } from '../types/shop';

interface MalikSettingsModalProps {
  open: boolean;
  onClose: () => void;
  lang: Language;
  theme: ThemeMode;
  shopInfo: ShopInfo;
  onToggleLang: () => void;
  onToggleTheme: () => void;
  onSaveShopInfo: (info: { shopName: string; phone: string; location: string }) => Promise<void>;
  onSendBroadcast: (message: string) => Promise<void>;
  onExportEncrypted: (passphrase: string) => Promise<void>;
  onImportEncrypted: (fileText: string, passphrase: string) => Promise<void>;
  onFactoryReset: () => Promise<void>;
  onRequestNotifications: () => Promise<void>;
  notifPermission: NotificationPermission | 'unsupported';
}

export const MalikSettingsModal: React.FC<MalikSettingsModalProps> = ({
  open,
  onClose,
  lang,
  theme,
  shopInfo,
  onToggleLang,
  onToggleTheme,
  onSaveShopInfo,
  onSendBroadcast,
  onExportEncrypted,
  onImportEncrypted,
  onFactoryReset,
  onRequestNotifications,
  notifPermission,
}) => {
  const tr = t(lang);
  const [shopName, setShopName] = useState(shopInfo.shopName || 'Mashgal Haifat Noor');
  const [phone, setPhone] = useState(shopInfo.phone || '');
  const [location, setLocation] = useState(shopInfo.location || '');
  const [broadcast, setBroadcast] = useState(shopInfo.broadcastMessage || '');
  const [passphrase, setPassphrase] = useState('');
  const [resetInput, setResetInput] = useState('');
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/75 backdrop-blur-sm p-0 sm:p-4">
      <div className="w-full max-w-2xl max-h-[90vh] flex flex-col rounded-t-3xl sm:rounded-3xl border border-[#D4AF37]/35 bg-[#FDFBF7] dark:bg-[#2C1E1E] shadow-2xl">
        <div className="p-5 border-b border-black/10 dark:border-white/10 flex items-center justify-between">
          <h2 className="font-display text-xl font-bold text-[#8B0000] dark:text-[#F3D97E]">
            {tr.tabSettings}
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl hover:bg-black/5 dark:hover:bg-white/10"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="p-5 overflow-y-auto space-y-6 text-sm">
          {statusMsg && (
            <div className="rounded-xl border border-[#D4AF37]/40 bg-[#D4AF37]/15 px-3.5 py-2.5 text-xs font-semibold">
              {statusMsg}
            </div>
          )}

          {/* Theme, Language & Browser Alerts */}
          <section className="space-y-3">
            <h3 className="text-xs font-bold uppercase tracking-wider text-[#8B0000] dark:text-[#D4AF37]">
              {tr.appearanceLang}
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
              <button
                type="button"
                onClick={onToggleTheme}
                className="min-h-[46px] px-3.5 rounded-xl border border-[#D4AF37]/35 flex items-center justify-center gap-2 text-xs font-semibold"
              >
                {theme === 'dark' ? <Sun className="h-4 w-4 text-[#D4AF37]" /> : <Moon className="h-4 w-4 text-[#8B0000]" />}
                <span>{theme === 'dark' ? tr.lightCream : tr.darkMode}</span>
              </button>

              <button
                type="button"
                onClick={onToggleLang}
                className="min-h-[46px] px-3.5 rounded-xl border border-[#D4AF37]/35 flex items-center justify-center gap-2 text-xs font-semibold"
              >
                <Languages className="h-4 w-4 text-[#D4AF37]" />
                <span>{lang === 'roman_ur' ? 'Switch to English' : 'Roman Urdu'}</span>
              </button>

              <button
                type="button"
                onClick={onRequestNotifications}
                disabled={notifPermission === 'granted' || notifPermission === 'unsupported'}
                className="min-h-[46px] px-3.5 rounded-xl border border-[#D4AF37]/35 flex items-center justify-center gap-2 text-xs font-semibold disabled:opacity-60"
              >
                <Bell className="h-4 w-4 text-[#D4AF37]" />
                <span>{notifPermission === 'granted' ? tr.notificationsOn : tr.enableNotifications}</span>
              </button>
            </div>
          </section>

          {/* Shop Info */}
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              setBusy(true);
              try {
                await onSaveShopInfo({ shopName: shopName.trim(), phone: phone.trim(), location: location.trim() });
                setStatusMsg('Shop profile updated.');
              } finally {
                setBusy(false);
              }
            }}
            className="space-y-3 pt-4 border-t border-black/10 dark:border-white/10"
          >
            <h3 className="text-xs font-bold uppercase tracking-wider text-[#8B0000] dark:text-[#D4AF37]">
              {tr.shopProfile}
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className="block text-xs font-semibold mb-1">{tr.shopNameLabel}</label>
                <input
                  type="text"
                  value={shopName}
                  onChange={(e) => setShopName(e.target.value)}
                  className="w-full min-h-[44px] rounded-xl border border-[#D4AF37]/35 bg-white dark:bg-[#140D0D] px-3 text-xs"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">{tr.phone}</label>
                <input
                  type="text"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  className="w-full min-h-[44px] rounded-xl border border-[#D4AF37]/35 bg-white dark:bg-[#140D0D] px-3 text-xs font-mono"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">{tr.locationLabel}</label>
                <input
                  type="text"
                  value={location}
                  onChange={(e) => setLocation(e.target.value)}
                  className="w-full min-h-[44px] rounded-xl border border-[#D4AF37]/35 bg-white dark:bg-[#140D0D] px-3 text-xs"
                />
              </div>
            </div>
            <button
              type="submit"
              disabled={busy}
              className="min-h-[44px] px-4 rounded-xl bg-[#8B0000] text-xs font-semibold text-[#F3D97E]"
            >
              {tr.save}
            </button>
          </form>

          {/* Broadcast */}
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              setBusy(true);
              try {
                await onSendBroadcast(broadcast.trim());
                setStatusMsg('Broadcast announcement sent live.');
              } finally {
                setBusy(false);
              }
            }}
            className="space-y-3 pt-4 border-t border-black/10 dark:border-white/10"
          >
            <h3 className="text-xs font-bold uppercase tracking-wider text-[#8B0000] dark:text-[#D4AF37]">
              {tr.broadcastTitle}
            </h3>
            <textarea
              rows={2}
              value={broadcast}
              onChange={(e) => setBroadcast(e.target.value)}
              placeholder={tr.broadcastPlaceholder}
              className="w-full rounded-xl border border-[#D4AF37]/35 bg-white dark:bg-[#140D0D] p-3 text-xs"
            />
            <button
              type="submit"
              disabled={busy}
              className="min-h-[44px] px-4 rounded-xl bg-[#8B0000] text-xs font-semibold text-[#F3D97E] inline-flex items-center gap-2"
            >
              <Megaphone className="h-4 w-4" />
              <span>{tr.sendBroadcast}</span>
            </button>
          </form>

          {/* Encrypted Backup / Restore */}
          <section className="space-y-3 pt-4 border-t border-black/10 dark:border-white/10">
            <h3 className="text-xs font-bold uppercase tracking-wider text-[#8B0000] dark:text-[#D4AF37]">
              {tr.backupRestore}
            </h3>
            <input
              type="password"
              value={passphrase}
              onChange={(e) => setPassphrase(e.target.value)}
              placeholder={tr.passphrasePlaceholder}
              className="w-full min-h-[44px] rounded-xl border border-[#D4AF37]/35 bg-white dark:bg-[#140D0D] px-3 text-xs"
            />
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                disabled={busy || !passphrase.trim()}
                onClick={async () => {
                  setBusy(true);
                  try {
                    await onExportEncrypted(passphrase);
                    setStatusMsg('Encrypted JSON backup downloaded.');
                  } catch (err) {
                    setStatusMsg((err as Error).message);
                  } finally {
                    setBusy(false);
                  }
                }}
                className="min-h-[44px] px-4 rounded-xl border border-[#D4AF37]/40 text-xs font-semibold inline-flex items-center gap-1.5 disabled:opacity-50"
              >
                <Download className="h-4 w-4 text-[#D4AF37]" />
                <span>{tr.exportEncrypted}</span>
              </button>

              <button
                type="button"
                disabled={busy || !passphrase.trim()}
                onClick={() => fileInputRef.current?.click()}
                className="min-h-[44px] px-4 rounded-xl border border-[#D4AF37]/40 text-xs font-semibold inline-flex items-center gap-1.5 disabled:opacity-50"
              >
                <Upload className="h-4 w-4 text-[#D4AF37]" />
                <span>{tr.importEncrypted}</span>
              </button>
              <input
                ref={fileInputRef}
                type="file"
                accept="application/json,.json"
                className="hidden"
                onChange={async (e) => {
                  const file = e.target.files?.[0];
                  if (!file) return;
                  setBusy(true);
                  try {
                    const text = await file.text();
                    await onImportEncrypted(text, passphrase);
                    setStatusMsg('Backup decrypted and restored to Firestore.');
                  } catch (err) {
                    setStatusMsg(`Restore failed: ${(err as Error).message}`);
                  } finally {
                    setBusy(false);
                    e.target.value = '';
                  }
                }}
              />
            </div>
          </section>

          {/* Database Zero Zero Factory Reset */}
          <section className="space-y-3 pt-4 border-t border-red-500/30">
            <h3 className="text-xs font-bold uppercase tracking-wider text-red-600 dark:text-red-400">
              {tr.factoryResetTitle}
            </h3>
            <p className="text-xs opacity-80">{tr.factoryResetDesc}</p>
            <p className="text-xs font-semibold">{tr.factoryResetConfirmPrompt}</p>
            <div className="flex flex-wrap items-center gap-2">
              <input
                type="text"
                value={resetInput}
                onChange={(e) => setResetInput(e.target.value)}
                placeholder="ZERO ZERO"
                className="min-h-[44px] w-40 rounded-xl border border-red-500/40 bg-white dark:bg-[#140D0D] px-3 text-xs font-mono uppercase"
              />
              <button
                type="button"
                disabled={busy || resetInput.trim().toUpperCase() !== 'ZERO ZERO'}
                onClick={async () => {
                  setBusy(true);
                  try {
                    await onFactoryReset();
                    setResetInput('');
                    setStatusMsg('Database reset to zero complete.');
                  } finally {
                    setBusy(false);
                  }
                }}
                className="min-h-[44px] px-4 rounded-xl bg-red-700 hover:bg-red-800 disabled:opacity-40 text-xs font-semibold text-white inline-flex items-center gap-1.5"
              >
                <RotateCcw className="h-4 w-4" />
                <span>{tr.factoryResetBtn}</span>
              </button>
            </div>
          </section>
        </div>
      </div>
    </div>
  );
};
