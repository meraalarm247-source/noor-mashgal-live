import React, { useMemo, useState } from 'react';
import {
  Ban,
  CalendarClock,
  Eye,
  FileDown,
  MessageCircle,
  Plus,
  Trash2,
  Unlock,
  X,
} from 'lucide-react';
import { t } from '../lib/i18n';
import {
  buildWhatsAppKarigarUrl,
  calculateKarigarSummary,
  exportKarigarPDF,
  formatDateShort,
  formatSAR,
  getWorkKarigarShare,
  todayISO,
  toMillis,
} from '../lib/ledger';
import type { Karigar, KarigarTransaction, Language, WorkItem } from '../types/shop';

interface MalikKarigarTabProps {
  lang: Language;
  shopName: string;
  karigars: Karigar[];
  works: WorkItem[];
  advances: KarigarTransaction[];
  payments: KarigarTransaction[];
  onAddKarigarTxn: (kind: 'advance' | 'payment', karigarId: string, amount: number, date: string, note: string) => Promise<void>;
  onToggleBlock: (karigar: Karigar) => Promise<void>;
  onScheduleDelete: (karigar: Karigar) => Promise<void>;
  onCancelDelete: (karigar: Karigar) => Promise<void>;
  onDeleteImmediate: (karigar: Karigar) => Promise<void>;
}

export const MalikKarigarTab: React.FC<MalikKarigarTabProps> = ({
  lang,
  shopName,
  karigars,
  works,
  advances,
  payments,
  onAddKarigarTxn,
  onToggleBlock,
  onScheduleDelete,
  onCancelDelete,
  onDeleteImmediate,
}) => {
  const tr = t(lang);
  const [txnModal, setTxnModal] = useState<{ kind: 'advance' | 'payment'; karigar: Karigar } | null>(null);
  const [txnAmount, setTxnAmount] = useState('');
  const [txnDate, setTxnDate] = useState(todayISO());
  const [txnNote, setTxnNote] = useState('');
  const [detailKarigar, setDetailKarigar] = useState<Karigar | null>(null);
  const [confirmDelete, setConfirmDelete] = useState<Karigar | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const visibleKarigars = useMemo(
    () => karigars.filter((k) => k.status === 'active' || k.status === 'blocked'),
    [karigars]
  );

  const detailData = useMemo(() => {
    if (!detailKarigar) return null;
    const summary = calculateKarigarSummary(detailKarigar, works, advances, payments);
    const kWorks = works.filter((w) => w.karigarId === detailKarigar.id);
    const kAdv = advances.filter((a) => a.karigarId === detailKarigar.id);
    const kPay = payments.filter((p) => p.karigarId === detailKarigar.id);
    return { summary, kWorks, kAdv, kPay };
  }, [detailKarigar, works, advances, payments]);

  return (
    <div className="space-y-4">
      {visibleKarigars.length === 0 ? (
        <div className="rounded-3xl border border-[#D4AF37]/20 bg-white dark:bg-[#2C1E1E] p-8 text-center text-sm opacity-70">
          {tr.emptyState}
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {visibleKarigars.map((k) => {
            const summary = calculateKarigarSummary(k, works, advances, payments);
            const kWorks = works.filter((w) => w.karigarId === k.id);
            const kAdv = advances.filter((a) => a.karigarId === k.id);
            const kPay = payments.filter((p) => p.karigarId === k.id);
            const deleteMs = toMillis(k.deleteScheduledAt);
            const waUrl = buildWhatsAppKarigarUrl(k, summary, shopName);

            return (
              <div
                key={k.id}
                className="rounded-3xl border border-[#D4AF37]/25 bg-white dark:bg-[#2C1E1E] p-5 space-y-4"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <h3 className="font-display text-xl font-bold text-[#8B0000] dark:text-[#F3D97E] truncate">
                      {k.name}
                    </h3>
                    <p className="text-xs opacity-75 truncate">
                      {k.email} · {tr.sharePctLabel}: {k.percentage}%
                      {k.status === 'blocked' ? ' · BLOCKED' : ''}
                    </p>
                    {deleteMs > 0 && (
                      <p className="mt-1 text-xs font-semibold text-amber-600 dark:text-amber-400">
                        {tr.scheduledDeleteNote}: {formatDateShort(k.deleteScheduledAt)}
                      </p>
                    )}
                  </div>

                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={() => exportKarigarPDF(shopName, k, summary, kWorks, kAdv, kPay)}
                      title={tr.pdfStatement}
                      className="min-h-[40px] min-w-[40px] px-2.5 rounded-xl border border-[#D4AF37]/30 hover:bg-black/5 dark:hover:bg-white/10 text-xs font-semibold flex items-center gap-1"
                    >
                      <FileDown className="h-4 w-4 text-[#D4AF37]" />
                      <span>{tr.pdfStatement}</span>
                    </button>
                    <a
                      href={waUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      title={tr.whatsappShare}
                      className="min-h-[40px] min-w-[40px] px-2.5 rounded-xl border border-emerald-500/35 text-emerald-700 dark:text-emerald-400 hover:bg-emerald-500/10 text-xs font-semibold flex items-center gap-1"
                    >
                      <MessageCircle className="h-4 w-4" />
                    </a>
                  </div>
                </div>

                {/* Financial Breakdown */}
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 rounded-2xl bg-[#FDFBF7] dark:bg-[#140D0D] p-3.5 text-xs">
                  <div>
                    <p className="opacity-70">{tr.kulKaamRaqam}</p>
                    <p className="mt-1 font-mono font-semibold tabular-nums">
                      {formatSAR(summary.deliveredWorkValue)}
                    </p>
                    <p className="text-[11px] opacity-65 tabular-nums">
                      {tr.bookedShort}: {formatSAR(summary.bookedWorkValue)}
                    </p>
                  </div>
                  <div>
                    <p className="opacity-70">{tr.karigarShareLabel}</p>
                    <p className="mt-1 font-mono font-semibold tabular-nums text-[#8B0000] dark:text-[#F3D97E]">
                      {formatSAR(summary.earnedShare)}
                    </p>
                    <p className="text-[11px] opacity-65">{summary.deliveredSuits}/{summary.totalSuits} suits</p>
                  </div>
                  <div>
                    <p className="opacity-70">{tr.wasoolShuda}</p>
                    <p className="mt-1 font-mono font-semibold tabular-nums">
                      {formatSAR(summary.receivedTotal)}
                    </p>
                    <p className="text-[11px] opacity-65 tabular-nums">
                      A: {formatSAR(summary.advancesTotal)}
                    </p>
                  </div>
                  <div>
                    <p className="opacity-70">{tr.baqiHisaab}</p>
                    <p className="mt-1 font-mono text-sm font-bold tabular-nums text-[#8B0000] dark:text-[#D4AF37]">
                      {formatSAR(summary.balance)}
                    </p>
                  </div>
                </div>

                {/* Primary Actions */}
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setDetailKarigar(k)}
                    className="min-h-[44px] px-3.5 rounded-xl border border-[#D4AF37]/35 hover:bg-black/5 dark:hover:bg-white/5 text-xs font-semibold flex items-center gap-1.5"
                  >
                    <Eye className="h-4 w-4 text-[#D4AF37]" />
                    <span>{tr.tafseel}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setTxnModal({ kind: 'advance', karigar: k });
                      setTxnAmount('');
                      setTxnDate(todayISO());
                      setTxnNote('');
                    }}
                    className="min-h-[44px] px-3.5 rounded-xl bg-[#8B0000]/15 dark:bg-[#8B0000]/40 hover:bg-[#8B0000]/25 text-xs font-semibold text-[#8B0000] dark:text-[#F3D97E] flex items-center gap-1"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    <span>{tr.addAdvance}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setTxnModal({ kind: 'payment', karigar: k });
                      setTxnAmount('');
                      setTxnDate(todayISO());
                      setTxnNote('');
                    }}
                    className="min-h-[44px] px-3.5 rounded-xl bg-[#8B0000] hover:bg-[#6E0000] text-xs font-semibold text-[#F3D97E] flex items-center gap-1"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    <span>{tr.addPayment}</span>
                  </button>

                  <div className="ml-auto flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => onToggleBlock(k)}
                      className="min-h-[44px] px-3 rounded-xl border border-amber-500/35 text-xs font-semibold text-amber-700 dark:text-amber-300 hover:bg-amber-500/10 flex items-center gap-1"
                    >
                      {k.status === 'blocked' ? <Unlock className="h-3.5 w-3.5" /> : <Ban className="h-3.5 w-3.5" />}
                      <span>{k.status === 'blocked' ? tr.unblock : tr.block}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmDelete(k)}
                      aria-label={tr.deleteImmediate}
                      className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl border border-red-500/35 text-red-600 dark:text-red-400 hover:bg-red-500/10"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Add Advance / Payment Modal */}
      {txnModal && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/70 backdrop-blur-sm p-0 sm:p-4">
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              const amt = Number(txnAmount);
              if (!amt || amt <= 0) return;
              setSubmitting(true);
              try {
                await onAddKarigarTxn(txnModal.kind, txnModal.karigar.id, amt, txnDate, txnNote.trim());
                setTxnModal(null);
              } finally {
                setSubmitting(false);
              }
            }}
            className="w-full max-w-md rounded-t-3xl sm:rounded-3xl border border-[#D4AF37]/35 bg-[#FDFBF7] dark:bg-[#2C1E1E] p-6 space-y-4 shadow-2xl"
          >
            <div className="flex items-start justify-between">
              <div>
                <h3 className="font-display text-xl font-bold text-[#8B0000] dark:text-[#F3D97E]">
                  {txnModal.kind === 'advance' ? tr.addAdvance : tr.addPayment}
                </h3>
                <p className="text-xs opacity-75 mt-0.5">{txnModal.karigar.name}</p>
              </div>
              <button
                type="button"
                onClick={() => setTxnModal(null)}
                className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div>
              <label className="block text-xs font-semibold mb-1">{tr.amountSar}</label>
              <input
                type="number"
                step="0.01"
                min="1"
                required
                value={txnAmount}
                onChange={(e) => setTxnAmount(e.target.value)}
                className="w-full min-h-[46px] rounded-xl border border-[#D4AF37]/40 bg-white dark:bg-[#140D0D] px-3.5 text-base font-mono tabular-nums"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold mb-1">{tr.date}</label>
              <input
                type="date"
                required
                value={txnDate}
                onChange={(e) => setTxnDate(e.target.value)}
                className="w-full min-h-[46px] rounded-xl border border-[#D4AF37]/40 bg-white dark:bg-[#140D0D] px-3.5 text-sm"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold mb-1">{tr.notes}</label>
              <input
                type="text"
                value={txnNote}
                onChange={(e) => setTxnNote(e.target.value)}
                className="w-full min-h-[46px] rounded-xl border border-[#D4AF37]/40 bg-white dark:bg-[#140D0D] px-3.5 text-sm"
              />
            </div>

            <div className="flex items-center gap-2 pt-2">
              <button
                type="button"
                onClick={() => setTxnModal(null)}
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

      {/* Tafseel Ledger Modal */}
      {detailKarigar && detailData && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/70 backdrop-blur-sm p-0 sm:p-4">
          <div className="w-full max-w-2xl max-h-[88vh] flex flex-col rounded-t-3xl sm:rounded-3xl border border-[#D4AF37]/35 bg-[#FDFBF7] dark:bg-[#2C1E1E] shadow-2xl">
            <div className="p-5 border-b border-black/10 dark:border-white/10 flex items-center justify-between gap-3">
              <div>
                <h3 className="font-display text-xl font-bold text-[#8B0000] dark:text-[#F3D97E]">
                  {detailKarigar.name} — {tr.tafseel}
                </h3>
                <p className="text-xs opacity-75">
                  {tr.baqiHisaab}: <span className="font-mono font-bold">{formatSAR(detailData.summary.balance)}</span>
                </p>
              </div>
              <button
                type="button"
                onClick={() => setDetailKarigar(null)}
                className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="p-5 overflow-y-auto space-y-5 text-xs">
              <div>
                <h4 className="font-semibold text-sm mb-2 text-[#8B0000] dark:text-[#D4AF37]">
                  {tr.tabWorks} ({detailData.kWorks.length})
                </h4>
                <div className="divide-y divide-black/10 dark:divide-white/10">
                  {detailData.kWorks.map((w) => (
                    <div key={w.id} className="py-2.5 flex items-center justify-between gap-3">
                      <div className="min-w-0">
                        <p className="font-semibold truncate">{w.title}</p>
                        <p className="opacity-70">
                          {formatDateShort(w.createdAt)} · {w.status}
                        </p>
                      </div>
                      <div className="text-right font-mono tabular-nums shrink-0">
                        <p className="font-semibold">
                          {formatSAR(w.status === 'delivered' ? w.deliveredAmount : w.bookedAmount)}
                        </p>
                        {w.status === 'delivered' && (
                          <p className="text-[11px] text-[#8B0000] dark:text-[#F3D97E]">
                            Share: {formatSAR(getWorkKarigarShare(w))}
                          </p>
                        )}
                      </div>
                    </div>
                  ))}
                  {detailData.kWorks.length === 0 && <p className="py-2 opacity-60">{tr.emptyState}</p>}
                </div>
              </div>

              <div>
                <h4 className="font-semibold text-sm mb-2 text-[#8B0000] dark:text-[#D4AF37]">
                  {tr.wasoolShuda} ({detailData.kAdv.length + detailData.kPay.length})
                </h4>
                <div className="divide-y divide-black/10 dark:divide-white/10">
                  {[
                    ...detailData.kAdv.map((a) => ({ ...a, kind: 'Advance' })),
                    ...detailData.kPay.map((p) => ({ ...p, kind: 'Payment' })),
                  ]
                    .sort((a, b) => (b.date || '').localeCompare(a.date || ''))
                    .map((tx) => (
                      <div key={tx.id} className="py-2.5 flex items-center justify-between gap-3">
                        <div className="min-w-0">
                          <p className="font-semibold">
                            {tx.kind} {tx.note ? `· ${tx.note}` : ''}
                          </p>
                          <p className="opacity-70">{tx.date}</p>
                        </div>
                        <p className="font-mono font-semibold tabular-nums shrink-0">{formatSAR(tx.amount)}</p>
                      </div>
                    ))}
                  {detailData.kAdv.length + detailData.kPay.length === 0 && (
                    <p className="py-2 opacity-60">{tr.emptyState}</p>
                  )}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Delete Options Modal */}
      {confirmDelete && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/70 backdrop-blur-sm p-0 sm:p-4">
          <div className="w-full max-w-md rounded-t-3xl sm:rounded-3xl border border-[#D4AF37]/35 bg-[#FDFBF7] dark:bg-[#2C1E1E] p-6 space-y-4 shadow-2xl">
            <div className="flex items-start justify-between">
              <div>
                <h3 className="font-display text-xl font-bold text-[#8B0000] dark:text-[#F3D97E]">
                  {confirmDelete.name}
                </h3>
                <p className="text-xs opacity-75 mt-1">{confirmDelete.email}</p>
              </div>
              <button
                type="button"
                onClick={() => setConfirmDelete(null)}
                className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="space-y-2.5">
              {toMillis(confirmDelete.deleteScheduledAt) > 0 ? (
                <button
                  type="button"
                  onClick={async () => {
                    await onCancelDelete(confirmDelete);
                    setConfirmDelete(null);
                  }}
                  className="w-full min-h-[46px] rounded-xl border border-[#D4AF37]/40 text-xs font-semibold flex items-center justify-center gap-2"
                >
                  <CalendarClock className="h-4 w-4 text-[#D4AF37]" />
                  <span>{tr.cancelDelete}</span>
                </button>
              ) : (
                <button
                  type="button"
                  onClick={async () => {
                    await onScheduleDelete(confirmDelete);
                    setConfirmDelete(null);
                  }}
                  className="w-full min-h-[46px] rounded-xl border border-amber-500/40 bg-amber-500/10 text-xs font-semibold text-amber-700 dark:text-amber-300 flex items-center justify-center gap-2"
                >
                  <CalendarClock className="h-4 w-4" />
                  <span>{tr.delete30Days}</span>
                </button>
              )}

              <button
                type="button"
                onClick={async () => {
                  await onDeleteImmediate(confirmDelete);
                  setConfirmDelete(null);
                }}
                className="w-full min-h-[46px] rounded-xl bg-red-700 hover:bg-red-800 text-xs font-semibold text-white flex items-center justify-center gap-2"
              >
                <Trash2 className="h-4 w-4" />
                <span>{tr.deleteImmediate}</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
