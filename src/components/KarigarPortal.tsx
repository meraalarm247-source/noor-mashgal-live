import React, { useMemo, useState } from 'react';
import {
  Bell,
  Camera,
  Check,
  ChevronDown,
  ChevronUp,
  FileDown,
  Languages,
  LogOut,
  Megaphone,
  MessageCircle,
  Moon,
  Percent,
  Plus,
  Sun,
  Trash2,
  X,
} from 'lucide-react';
import { t } from '../lib/i18n';
import {
  buildWhatsAppKarigarUrl,
  calculateKarigarSummary,
  compressImageToBase64,
  effectiveWorkPercentage,
  exportKarigarPDF,
  formatDateShort,
  formatSAR,
  getWorkKarigarShare,
  normalizePhotoSrc,
} from '../lib/ledger';
import type {
  EditRequest,
  Karigar,
  KarigarTransaction,
  Language,
  ShopInfo,
  ThemeMode,
  WorkItem,
} from '../types/shop';
import { IOSInstallHelperBanner, OfflineIndicator, PWAInstallControl } from './PWAUI';

interface KarigarPortalProps {
  lang: Language;
  theme: ThemeMode;
  userUid: string;
  shopInfo: ShopInfo;
  karigar: Karigar;
  works: WorkItem[];
  advances: KarigarTransaction[];
  payments: KarigarTransaction[];
  editRequests: EditRequest[];
  notifPermission: NotificationPermission | 'unsupported';
  onToggleLang: () => void;
  onToggleTheme: () => void;
  onRequestNotifications: () => Promise<void>;
  onSignOut: () => Promise<void>;
  onAddWork: (data: { title: string; bookedAmount: number; photoBase64?: string }) => Promise<void>;
  onUpdateWorkPhoto: (workId: string, photoBase64: string) => Promise<void>;
  onDeleteWork: (workId: string) => Promise<void>;
  onRequestSpecialShare: (work: WorkItem, requestedPercentage: number, note: string) => Promise<void>;
  onRespondEditRequest: (req: EditRequest, work: WorkItem | undefined, approve: boolean) => Promise<void>;
}

export const KarigarPortal: React.FC<KarigarPortalProps> = ({
  lang,
  theme,
  userUid,
  shopInfo,
  karigar,
  works,
  advances,
  payments,
  editRequests,
  notifPermission,
  onToggleLang,
  onToggleTheme,
  onRequestNotifications,
  onSignOut,
  onAddWork,
  onUpdateWorkPhoto,
  onDeleteWork,
  onRequestSpecialShare,
  onRespondEditRequest,
}) => {
  const tr = t(lang);
  const [activeTab, setActiveTab] = useState<'hisaab' | 'works'>('hisaab');
  const [expandTxns, setExpandTxns] = useState(false);
  const [showTxnModal, setShowTxnModal] = useState(false);

  // Add work modal
  const [showAddWork, setShowAddWork] = useState(false);
  const [title, setTitle] = useState('');
  const [bookedAmount, setBookedAmount] = useState('');
  const [photoBase64, setPhotoBase64] = useState<string | undefined>(undefined);
  const [photoError, setPhotoError] = useState<string | null>(null);
  const [compressing, setCompressing] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  // Special share modal
  const [specialTarget, setSpecialTarget] = useState<WorkItem | null>(null);
  const [specialPct, setSpecialPct] = useState('');
  const [specialNote, setSpecialNote] = useState('');

  // Delete confirm modal
  const [deleteTarget, setDeleteTarget] = useState<WorkItem | null>(null);
  const [previewPhoto, setPreviewPhoto] = useState<string | null>(null);

  const isMyId = (id: string) => id === userUid || id === karigar.id;

  const myWorks = useMemo(() => works.filter((w) => isMyId(w.karigarId)), [works, userUid, karigar.id]);
  const myAdvances = useMemo(() => advances.filter((a) => isMyId(a.karigarId)), [advances, userUid, karigar.id]);
  const myPayments = useMemo(() => payments.filter((p) => isMyId(p.karigarId)), [payments, userUid, karigar.id]);
  const myPendingEdits = useMemo(
    () => editRequests.filter((er) => er.status === 'pending' && isMyId(er.karigarId)),
    [editRequests, userUid, karigar.id]
  );

  // Use normalized karigar id matching for summary
  const summary = useMemo(() => {
    const normalizedWorks = myWorks.map((w) => ({ ...w, karigarId: karigar.id }));
    const normalizedAdv = myAdvances.map((a) => ({ ...a, karigarId: karigar.id }));
    const normalizedPay = myPayments.map((p) => ({ ...p, karigarId: karigar.id }));
    return calculateKarigarSummary(karigar, normalizedWorks, normalizedAdv, normalizedPay);
  }, [karigar, myWorks, myAdvances, myPayments]);

  const combinedTxns = useMemo(
    () =>
      [
        ...myAdvances.map((a) => ({ ...a, kind: 'Advance' as const })),
        ...myPayments.map((p) => ({ ...p, kind: 'Payment' as const })),
      ].sort((a, b) => (b.date || '').localeCompare(a.date || '')),
    [myAdvances, myPayments]
  );

  const workById = useMemo(() => {
    const m: Record<string, WorkItem> = {};
    for (const w of myWorks) m[w.id] = w;
    return m;
  }, [myWorks]);

  const waUrl = buildWhatsAppKarigarUrl(karigar, summary, shopInfo.shopName);

  return (
    <div className="min-h-screen flex flex-col bg-[#FDFBF7] dark:bg-[#140D0D] text-[#1E1414] dark:text-[#F5EFE6] pb-24 lg:pb-10">
      {/* Compact Sticky Top Bar */}
      <header className="sticky top-0 z-30 h-14 border-b border-[#D4AF37]/25 bg-[#FDFBF7]/90 dark:bg-[#140D0D]/90 backdrop-blur-md">
        <div className="max-w-7xl mx-auto h-full px-4 flex items-center justify-between gap-3">
          <span className="font-display text-base sm:text-lg font-bold text-[#8B0000] dark:text-[#F3D97E] truncate whitespace-nowrap">
            {shopInfo.shopName || 'Mashgal Haifat Noor'}
          </span>

          <nav className="hidden lg:flex items-center gap-6 text-sm font-medium">
            <button
              type="button"
              onClick={() => setActiveTab('hisaab')}
              className={`whitespace-nowrap pb-0.5 border-b-2 transition-colors ${
                activeTab === 'hisaab'
                  ? 'border-[#8B0000] dark:border-[#D4AF37] text-[#8B0000] dark:text-[#F3D97E] font-semibold'
                  : 'border-transparent opacity-75 hover:opacity-100'
              }`}
            >
              {tr.tabHisaab}
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('works')}
              className={`whitespace-nowrap pb-0.5 border-b-2 transition-colors ${
                activeTab === 'works'
                  ? 'border-[#8B0000] dark:border-[#D4AF37] text-[#8B0000] dark:text-[#F3D97E] font-semibold'
                  : 'border-transparent opacity-75 hover:opacity-100'
              }`}
            >
              {tr.tabWorks} ({myWorks.length})
            </button>
          </nav>

          <div className="flex items-center gap-1.5 shrink-0">
            <PWAInstallControl lang={lang} compact />
            {notifPermission === 'default' && (
              <button
                type="button"
                onClick={onRequestNotifications}
                title={tr.enableNotifications}
                className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-xl border border-[#D4AF37]/30"
              >
                <Bell className="h-4 w-4 text-[#D4AF37]" />
              </button>
            )}
            <button
              type="button"
              onClick={onToggleLang}
              className="min-h-[40px] px-2.5 rounded-xl border border-[#D4AF37]/30 text-xs font-semibold flex items-center gap-1"
            >
              <Languages className="h-4 w-4 text-[#D4AF37]" />
              <span className="hidden sm:inline">{lang === 'roman_ur' ? 'EN' : 'UR'}</span>
            </button>
            <button
              type="button"
              onClick={onToggleTheme}
              aria-label="Toggle theme"
              className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-xl border border-[#D4AF37]/30"
            >
              {theme === 'dark' ? <Sun className="h-4 w-4 text-[#D4AF37]" /> : <Moon className="h-4 w-4 text-[#8B0000]" />}
            </button>
            <button
              type="button"
              onClick={onSignOut}
              aria-label={tr.signOut}
              className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-xl border border-[#D4AF37]/30 text-[#8B0000] dark:text-[#F3D97E]"
            >
              <LogOut className="h-4 w-4" />
            </button>
          </div>
        </div>
      </header>

      <OfflineIndicator lang={lang} />

      <main className="flex-1 w-full max-w-7xl mx-auto px-4 sm:px-6 py-5 space-y-5">
        <IOSInstallHelperBanner lang={lang} />

        {/* Live Broadcast Banner */}
        {shopInfo.broadcastMessage && (
          <div className="rounded-2xl border border-[#D4AF37]/45 bg-[#8B0000]/10 dark:bg-[#2C1E1E] px-4 py-3 flex items-start gap-3">
            <Megaphone className="h-5 w-5 shrink-0 text-[#8B0000] dark:text-[#D4AF37] mt-0.5" />
            <div className="text-xs sm:text-sm">
              <p className="font-semibold text-[#8B0000] dark:text-[#F3D97E]">Malik Broadcast</p>
              <p className="mt-0.5 opacity-90">{shopInfo.broadcastMessage}</p>
            </div>
          </div>
        )}

        {/* Pending Malik Price Edit Requests */}
        {myPendingEdits.length > 0 && (
          <section className="rounded-3xl border border-amber-500/45 bg-amber-500/10 p-4 sm:p-5 space-y-3">
            <h2 className="font-display text-base sm:text-lg font-bold text-amber-800 dark:text-amber-300">
              {tr.pendingMalikEdits} ({myPendingEdits.length})
            </h2>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {myPendingEdits.map((er) => {
                const w = workById[er.workId];
                return (
                  <div
                    key={er.id}
                    className="rounded-2xl border border-amber-500/30 bg-[#FDFBF7] dark:bg-[#2C1E1E] p-4 flex flex-col justify-between gap-3"
                  >
                    <div>
                      <p className="font-semibold text-sm">{w?.title || 'Suit Work'}</p>
                      <p className="mt-1 text-xs font-mono tabular-nums">
                        {tr.oldPrice}: <span className="line-through opacity-65">{formatSAR(er.oldAmount)}</span> →{' '}
                        <span className="font-bold text-[#8B0000] dark:text-[#F3D97E]">
                          {tr.newPrice}: {formatSAR(er.newAmount)}
                        </span>
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => onRespondEditRequest(er, w, false)}
                        className="flex-1 min-h-[42px] rounded-xl border border-red-500/40 text-xs font-semibold text-red-600 dark:text-red-400 flex items-center justify-center gap-1"
                      >
                        <X className="h-4 w-4" />
                        <span>{tr.reject}</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => onRespondEditRequest(er, w, true)}
                        className="flex-1 min-h-[42px] rounded-xl bg-[#8B0000] text-xs font-semibold text-[#F3D97E] flex items-center justify-center gap-1"
                      >
                        <Check className="h-4 w-4" />
                        <span>{tr.approve}</span>
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </section>
        )}

        {/* HISAAB KHATA TAB */}
        {activeTab === 'hisaab' && (
          <div className="space-y-5">
            <div className="rounded-3xl border border-[#D4AF37]/40 bg-gradient-to-br from-[#8B0000] to-[#5A0000] p-6 text-[#F5EFE6] shadow-xl">
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div>
                  <p className="text-xs font-semibold text-[#F3D97E]">
                    {karigar.name} · {tr.hisaabKhata}
                  </p>
                  <p className="mt-2 text-xs opacity-80">{tr.baqayaBalance}</p>
                  <p className="mt-1 font-mono text-3xl sm:text-4xl font-bold tabular-nums text-white">
                    {formatSAR(summary.balance)}
                  </p>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() =>
                      exportKarigarPDF(shopInfo.shopName, karigar, summary, myWorks, myAdvances, myPayments)
                    }
                    className="min-h-[44px] px-3.5 rounded-xl bg-white/15 hover:bg-white/25 text-xs font-semibold text-white flex items-center gap-1.5"
                  >
                    <FileDown className="h-4 w-4 text-[#F3D97E]" />
                    <span>PDF</span>
                  </button>
                  <a
                    href={waUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="min-h-[44px] px-3.5 rounded-xl bg-[#D4AF37] hover:bg-[#E2C258] text-xs font-semibold text-[#140D0D] flex items-center gap-1.5"
                  >
                    <MessageCircle className="h-4 w-4" />
                    <span>WhatsApp</span>
                  </a>
                </div>
              </div>

              <div className="mt-6 pt-4 border-t border-white/15 grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-4 text-xs">
                <div>
                  <span className="opacity-75">{tr.kulKaamRaqam}</span>
                  <p className="mt-1 font-mono font-semibold tabular-nums">
                    {formatSAR(summary.deliveredWorkValue)}
                  </p>
                  <p className="text-[11px] opacity-70 tabular-nums">
                    {tr.bookedShort}: {formatSAR(summary.bookedWorkValue)}
                  </p>
                </div>
                <div>
                  <span className="opacity-75">{tr.suitsCount}</span>
                  <p className="mt-1 font-mono font-semibold tabular-nums">
                    {summary.totalSuits} ({summary.deliveredSuits} / {summary.pendingSuits})
                  </p>
                </div>
                <div>
                  <span className="opacity-75">{tr.hissaRate}</span>
                  <p className="mt-1 font-mono font-semibold tabular-nums">{karigar.percentage}%</p>
                </div>
                <div>
                  <span className="opacity-75">{tr.aapKaShare}</span>
                  <p className="mt-1 font-mono font-semibold tabular-nums text-[#F3D97E]">
                    {formatSAR(summary.earnedShare)}
                  </p>
                </div>
                <div>
                  <span className="opacity-75">{tr.wasoolAdvances}</span>
                  <p className="mt-1 font-mono font-semibold tabular-nums">
                    {formatSAR(summary.receivedTotal)}
                  </p>
                </div>
              </div>
            </div>

            {/* Expandable Kharcha & Advance Detail List + Modal Trigger */}
            <div className="rounded-3xl border border-[#D4AF37]/25 bg-white dark:bg-[#2C1E1E] overflow-hidden">
              <div className="p-4 sm:p-5 flex items-center justify-between gap-3">
                <button
                  type="button"
                  onClick={() => setExpandTxns((v) => !v)}
                  className="flex-1 min-h-[44px] flex items-center justify-between text-left"
                >
                  <div>
                    <h3 className="font-display text-base sm:text-lg font-bold text-[#8B0000] dark:text-[#F3D97E]">
                      {tr.expandKharchaDetail}
                    </h3>
                    <p className="text-xs opacity-75">
                      {combinedTxns.length} entries · {formatSAR(summary.receivedTotal)}
                    </p>
                  </div>
                  {expandTxns ? <ChevronUp className="h-5 w-5 text-[#D4AF37]" /> : <ChevronDown className="h-5 w-5 text-[#D4AF37]" />}
                </button>
                <button
                  type="button"
                  onClick={() => setShowTxnModal(true)}
                  className="min-h-[40px] px-3 rounded-xl border border-[#D4AF37]/35 text-xs font-semibold whitespace-nowrap"
                >
                  {tr.viewAllTransactions}
                </button>
              </div>

              {expandTxns && (
                <div className="px-4 sm:px-5 pb-4 divide-y divide-black/10 dark:divide-white/10 text-xs">
                  {combinedTxns.length === 0 ? (
                    <p className="py-4 opacity-70">{tr.emptyState}</p>
                  ) : (
                    combinedTxns.slice(0, 8).map((tx) => (
                      <div key={tx.id} className="py-3 flex items-center justify-between gap-3">
                        <div className="min-w-0">
                          <p className="font-semibold">
                            {tx.kind} {tx.note ? `· ${tx.note}` : ''}
                          </p>
                          <p className="opacity-70">{tx.date}</p>
                        </div>
                        <span className="font-mono font-bold tabular-nums">{formatSAR(tx.amount)}</span>
                      </div>
                    ))
                  )}
                </div>
              )}
            </div>

            {/* Quick CTA to Works / Add Work */}
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h2 className="font-display text-lg font-bold text-[#8B0000] dark:text-[#F3D97E]">
                {tr.tabWorks} ({myWorks.length})
              </h2>
              <button
                type="button"
                onClick={() => {
                  setTitle('');
                  setBookedAmount('');
                  setPhotoBase64(undefined);
                  setShowAddWork(true);
                }}
                className="min-h-[46px] px-5 rounded-xl bg-[#8B0000] hover:bg-[#6E0000] text-xs font-semibold text-[#F3D97E] flex items-center gap-2"
              >
                <Plus className="h-4 w-4" />
                <span>{tr.addWork}</span>
              </button>
            </div>
          </div>
        )}

        {/* WORKS LIST (shown on Works tab OR below Hisaab on desktop/mobile when active) */}
        {(activeTab === 'works' || activeTab === 'hisaab') && (
          <div className="space-y-4">
            {activeTab === 'works' && (
              <div className="flex items-center justify-between gap-3">
                <h2 className="font-display text-xl font-bold text-[#8B0000] dark:text-[#F3D97E]">
                  {tr.tabWorks} ({myWorks.length})
                </h2>
                <button
                  type="button"
                  onClick={() => {
                    setTitle('');
                    setBookedAmount('');
                    setPhotoBase64(undefined);
                    setShowAddWork(true);
                  }}
                  className="min-h-[46px] px-4 rounded-xl bg-[#8B0000] hover:bg-[#6E0000] text-xs font-semibold text-[#F3D97E] flex items-center gap-1.5"
                >
                  <Plus className="h-4 w-4" />
                  <span>{tr.addWork}</span>
                </button>
              </div>
            )}

            {myWorks.length === 0 ? (
              <div className="rounded-3xl border border-[#D4AF37]/20 bg-white dark:bg-[#2C1E1E] p-8 text-center text-sm opacity-70">
                {tr.emptyState}
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
                {myWorks.map((w) => {
                  const pct = effectiveWorkPercentage(w, karigar.percentage);
                  return (
                    <div
                      key={w.id}
                      className="rounded-3xl border border-[#D4AF37]/25 bg-white dark:bg-[#2C1E1E] p-5 flex flex-col justify-between gap-4"
                    >
                      <div className="flex items-start gap-3.5">
                        {normalizePhotoSrc(w.photoBase64) ? (
                          <button
                            type="button"
                            onClick={() => setPreviewPhoto(normalizePhotoSrc(w.photoBase64)!)}
                            className="h-16 w-16 shrink-0 rounded-2xl overflow-hidden border border-[#D4AF37]/30"
                          >
                            <img
                              src={normalizePhotoSrc(w.photoBase64)}
                              alt={w.title}
                              referrerPolicy="no-referrer"
                              className="h-full w-full object-cover"
                            />
                          </button>
                        ) : (
                          <label className="relative h-16 w-16 shrink-0 rounded-2xl border border-dashed border-[#D4AF37]/40 bg-[#FDFBF7] dark:bg-[#140D0D] flex items-center justify-center cursor-pointer hover:border-[#D4AF37]">
                            <Camera className="h-5 w-5 text-[#D4AF37]" />
                            <input
                              type="file"
                              accept="image/*"
                              aria-label={tr.addPhoto}
                              className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
                              onChange={async (e) => {
                                const input = e.currentTarget;
                                const file = input.files?.[0];
                                if (!file) return;
                                try {
                                  const b64 = await compressImageToBase64(file, 720, 0.65);
                                  await onUpdateWorkPhoto(w.id, b64);
                                } catch (err) {
                                  setPhotoError((err as Error).message || 'Photo upload failed');
                                } finally {
                                  input.value = '';
                                }
                              }}
                            />
                          </label>
                        )}

                        <div className="min-w-0 flex-1">
                          <h3 className="font-semibold text-base truncate">{w.title}</h3>
                          <p className="mt-1 text-xs opacity-75">
                            {formatDateShort(w.createdAt)} · {pct}%
                          </p>
                          <p className="mt-1 text-xs font-semibold">
                            <span
                              className={
                                w.status === 'delivered'
                                  ? 'text-emerald-600 dark:text-emerald-400'
                                  : 'text-[#D4AF37]'
                              }
                            >
                              {w.status === 'delivered' ? tr.deliveredWorks : tr.pendingWorks}
                            </span>
                            {w.specialShareStatus !== 'none' && (
                              <span className="opacity-80">
                                {' '}
                                · Special {w.requestedPercentage}% ({w.specialShareStatus})
                              </span>
                            )}
                          </p>
                        </div>
                      </div>

                      <div className="pt-3 border-t border-black/10 dark:border-white/10 grid grid-cols-2 gap-2 text-xs">
                        <div>
                          <span className="opacity-70">{tr.bookedAmt}</span>
                          <p className="mt-0.5 font-mono font-semibold tabular-nums">
                            {formatSAR(w.bookedAmount)}
                          </p>
                        </div>
                        <div>
                          <span className="opacity-70">{tr.aapKaShare}</span>
                          <p className="mt-0.5 font-mono font-semibold tabular-nums text-[#8B0000] dark:text-[#F3D97E]">
                            {w.status === 'delivered'
                              ? formatSAR(getWorkKarigarShare(w))
                              : formatSAR((w.bookedAmount * pct) / 100)}
                          </p>
                        </div>
                      </div>

                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => {
                            setSpecialTarget(w);
                            setSpecialPct(String(w.requestedPercentage || Math.min(100, pct + 10)));
                            setSpecialNote(w.specialShareNote || '');
                          }}
                          className="flex-1 min-h-[42px] px-3 rounded-xl border border-[#D4AF37]/35 text-xs font-semibold flex items-center justify-center gap-1.5"
                        >
                          <Percent className="h-3.5 w-3.5 text-[#D4AF37]" />
                          <span>{tr.reqSpecialShare}</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => setDeleteTarget(w)}
                          aria-label={tr.deleteWork}
                          className="min-h-[42px] min-w-[42px] flex items-center justify-center rounded-xl border border-red-500/35 text-red-600 dark:text-red-400 hover:bg-red-500/10"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}
      </main>

      {/* Mobile Fixed Bottom Nav (Thumb Zone) */}
      <nav className="lg:hidden fixed bottom-0 left-0 right-0 z-40 h-16 pb-safe border-t border-[#D4AF37]/25 bg-[#FDFBF7]/95 dark:bg-[#140D0D]/95 backdrop-blur-md grid grid-cols-3 items-center">
        <button
          type="button"
          onClick={() => setActiveTab('hisaab')}
          className={`flex flex-col items-center justify-center min-h-[48px] text-[11px] font-semibold ${
            activeTab === 'hisaab' ? 'text-[#8B0000] dark:text-[#F3D97E]' : 'opacity-65'
          }`}
        >
          <span>{tr.tabHisaab}</span>
        </button>
        <button
          type="button"
          onClick={() => {
            setTitle('');
            setBookedAmount('');
            setPhotoBase64(undefined);
            setPhotoError(null);
            setShowAddWork(true);
          }}
          className="flex flex-col items-center justify-center min-h-[48px]"
        >
          <span className="h-10 w-10 rounded-full bg-[#8B0000] text-[#F3D97E] flex items-center justify-center shadow-lg">
            <Plus className="h-5 w-5" />
          </span>
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('works')}
          className={`flex flex-col items-center justify-center min-h-[48px] text-[11px] font-semibold ${
            activeTab === 'works' ? 'text-[#8B0000] dark:text-[#F3D97E]' : 'opacity-65'
          }`}
        >
          <span>{tr.tabWorks}</span>
        </button>
      </nav>

      {/* Add Work Modal */}
      {showAddWork && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/75 backdrop-blur-sm p-0 sm:p-4">
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              const amt = Number(bookedAmount);
              if (!title.trim() || !amt || amt <= 0) return;
              setSubmitting(true);
              setPhotoError(null);
              try {
                await onAddWork({ title: title.trim(), bookedAmount: amt, photoBase64 });
                setShowAddWork(false);
              } catch (err) {
                setPhotoError((err as Error).message || 'Failed to save work');
              } finally {
                setSubmitting(false);
              }
            }}
            className="w-full max-w-md rounded-t-3xl sm:rounded-3xl border border-[#D4AF37]/35 bg-[#FDFBF7] dark:bg-[#2C1E1E] p-6 space-y-4 shadow-2xl"
          >
            <div className="flex items-center justify-between">
              <h3 className="font-display text-xl font-bold text-[#8B0000] dark:text-[#F3D97E]">
                {tr.addWork}
              </h3>
              <button
                type="button"
                onClick={() => setShowAddWork(false)}
                className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div>
              <label className="block text-xs font-semibold mb-1">{tr.workTitle}</label>
              <input
                type="text"
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g. Black Velvet Abaya Gold Work"
                className="w-full min-h-[46px] rounded-xl border border-[#D4AF37]/40 bg-white dark:bg-[#140D0D] px-3.5 text-sm"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold mb-1">{tr.bookedAmt} (SAR)</label>
              <input
                type="number"
                step="0.01"
                min="1"
                required
                value={bookedAmount}
                onChange={(e) => setBookedAmount(e.target.value)}
                className="w-full min-h-[46px] rounded-xl border border-[#D4AF37]/40 bg-white dark:bg-[#140D0D] px-3.5 text-base font-mono tabular-nums"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold mb-1.5">{tr.addPhoto}</label>
              <div className="relative min-h-[48px] px-4 rounded-xl border border-dashed border-[#D4AF37]/50 flex items-center justify-center gap-2 text-xs font-semibold hover:bg-black/5 dark:hover:bg-white/5 overflow-hidden">
                <Camera className="h-4 w-4 text-[#D4AF37] shrink-0" />
                <span>{compressing ? tr.compressingPhoto : tr.addPhoto}</span>
                <input
                  type="file"
                  accept="image/*"
                  aria-label={tr.addPhoto}
                  className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
                  onChange={async (e) => {
                    const input = e.currentTarget;
                    const file = input.files?.[0];
                    if (!file) return;
                    setPhotoError(null);
                    setCompressing(true);
                    try {
                      const b64 = await compressImageToBase64(file, 720, 0.65);
                      setPhotoBase64(b64);
                    } catch (err) {
                      setPhotoBase64(undefined);
                      setPhotoError((err as Error).message || 'Could not process photo');
                    } finally {
                      input.value = '';
                      setCompressing(false);
                    }
                  }}
                />
              </div>
              {photoError && (
                <p className="mt-2 text-xs text-red-600 dark:text-red-400 font-medium">{photoError}</p>
              )}
              {photoBase64 && (
                <div className="mt-2 flex items-center gap-3">
                  <div className="relative w-20 h-20 rounded-xl overflow-hidden border border-[#D4AF37]/40 shrink-0">
                    <img src={normalizePhotoSrc(photoBase64)} alt="Preview" className="h-full w-full object-cover" />
                    <button
                      type="button"
                      onClick={() => setPhotoBase64(undefined)}
                      className="absolute top-1 right-1 h-6 w-6 rounded-full bg-black/70 text-white flex items-center justify-center"
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  </div>
                  <span className="text-xs font-semibold text-emerald-600 dark:text-emerald-400">
                    Photo Ready ({Math.round((photoBase64.length * 0.75) / 1024)} KB)
                  </span>
                </div>
              )}
            </div>

            <div className="flex items-center gap-2 pt-2">
              <button
                type="button"
                onClick={() => setShowAddWork(false)}
                className="flex-1 min-h-[46px] rounded-xl border border-[#D4AF37]/30 text-xs font-semibold"
              >
                {tr.cancel}
              </button>
              <button
                type="submit"
                disabled={submitting || compressing}
                className="flex-1 min-h-[46px] rounded-xl bg-[#8B0000] hover:bg-[#6E0000] text-xs font-semibold text-[#F3D97E]"
              >
                {submitting ? '...' : tr.save}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Special Share Request Modal */}
      {specialTarget && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/75 backdrop-blur-sm p-0 sm:p-4">
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              const pct = Number(specialPct);
              if (!pct || pct <= 0 || pct > 100) return;
              setSubmitting(true);
              try {
                await onRequestSpecialShare(specialTarget, pct, specialNote.trim());
                setSpecialTarget(null);
              } finally {
                setSubmitting(false);
              }
            }}
            className="w-full max-w-md rounded-t-3xl sm:rounded-3xl border border-[#D4AF37]/35 bg-[#FDFBF7] dark:bg-[#2C1E1E] p-6 space-y-4 shadow-2xl"
          >
            <div className="flex items-center justify-between">
              <h3 className="font-display text-xl font-bold text-[#8B0000] dark:text-[#F3D97E]">
                {tr.reqSpecialShare}
              </h3>
              <button
                type="button"
                onClick={() => setSpecialTarget(null)}
                className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <p className="text-xs opacity-75">{specialTarget.title}</p>
            <div>
              <label className="block text-xs font-semibold mb-1">{tr.requestedPct}</label>
              <input
                type="number"
                min="1"
                max="100"
                required
                value={specialPct}
                onChange={(e) => setSpecialPct(e.target.value)}
                className="w-full min-h-[46px] rounded-xl border border-[#D4AF37]/40 bg-white dark:bg-[#140D0D] px-3.5 text-sm font-mono tabular-nums"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">{tr.reasonNote}</label>
              <input
                type="text"
                value={specialNote}
                onChange={(e) => setSpecialNote(e.target.value)}
                className="w-full min-h-[46px] rounded-xl border border-[#D4AF37]/40 bg-white dark:bg-[#140D0D] px-3.5 text-sm"
              />
            </div>
            <div className="flex items-center gap-2 pt-2">
              <button
                type="button"
                onClick={() => setSpecialTarget(null)}
                className="flex-1 min-h-[46px] rounded-xl border border-[#D4AF37]/30 text-xs font-semibold"
              >
                {tr.cancel}
              </button>
              <button
                type="submit"
                disabled={submitting}
                className="flex-1 min-h-[46px] rounded-xl bg-[#8B0000] hover:bg-[#6E0000] text-xs font-semibold text-[#F3D97E]"
              >
                {submitting ? '...' : tr.save}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Full Advance & Payment Modal */}
      {showTxnModal && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/75 backdrop-blur-sm p-0 sm:p-4">
          <div className="w-full max-w-lg max-h-[85vh] flex flex-col rounded-t-3xl sm:rounded-3xl border border-[#D4AF37]/35 bg-[#FDFBF7] dark:bg-[#2C1E1E] shadow-2xl">
            <div className="p-5 border-b border-black/10 dark:border-white/10 flex items-center justify-between">
              <h3 className="font-display text-xl font-bold text-[#8B0000] dark:text-[#F3D97E]">
                {tr.expandKharchaDetail}
              </h3>
              <button
                type="button"
                onClick={() => setShowTxnModal(false)}
                className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <div className="p-5 overflow-y-auto divide-y divide-black/10 dark:divide-white/10 text-xs">
              {combinedTxns.length === 0 ? (
                <p className="py-6 text-center opacity-70">{tr.emptyState}</p>
              ) : (
                combinedTxns.map((tx) => (
                  <div key={tx.id} className="py-3 flex items-center justify-between gap-3">
                    <div>
                      <p className="font-semibold">
                        {tx.kind} {tx.note ? `· ${tx.note}` : ''}
                      </p>
                      <p className="opacity-70">{tx.date}</p>
                    </div>
                    <span className="font-mono font-bold tabular-nums">{formatSAR(tx.amount)}</span>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}

      {/* Delete Work Confirmation */}
      {deleteTarget && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/75 backdrop-blur-sm p-0 sm:p-4">
          <div className="w-full max-w-sm rounded-t-3xl sm:rounded-3xl border border-[#D4AF37]/35 bg-[#FDFBF7] dark:bg-[#2C1E1E] p-6 space-y-4 shadow-2xl">
            <h3 className="font-display text-lg font-bold text-[#8B0000] dark:text-[#F3D97E]">
              {tr.deleteWork}
            </h3>
            <p className="text-xs opacity-85">
              {tr.confirmDeleteWork} ({deleteTarget.title})
            </p>
            <div className="flex items-center gap-2 pt-2">
              <button
                type="button"
                onClick={() => setDeleteTarget(null)}
                className="flex-1 min-h-[44px] rounded-xl border border-[#D4AF37]/30 text-xs font-semibold"
              >
                {tr.cancel}
              </button>
              <button
                type="button"
                onClick={async () => {
                  await onDeleteWork(deleteTarget.id);
                  setDeleteTarget(null);
                }}
                className="flex-1 min-h-[44px] rounded-xl bg-red-700 hover:bg-red-800 text-xs font-semibold text-white"
              >
                {tr.deleteWork}
              </button>
            </div>
          </div>
        </div>
      )}

      {previewPhoto && (
        <div
          onClick={() => setPreviewPhoto(null)}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/85 p-4"
        >
          <img
            src={previewPhoto}
            alt="Work photo"
            referrerPolicy="no-referrer"
            className="max-h-[85vh] max-w-full rounded-2xl border border-[#D4AF37]/40 object-contain"
          />
        </div>
      )}
    </div>
  );
};
