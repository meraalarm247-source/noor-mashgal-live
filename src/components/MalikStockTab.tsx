import React, { useMemo, useState } from 'react';
import { CheckCircle2, Edit3, Image as ImageIcon, Search, X, AlertTriangle } from 'lucide-react';
import { t } from '../lib/i18n';
import { effectiveWorkPercentage, formatDateShort, formatSAR, normalizePhotoSrc } from '../lib/ledger';
import type { EditRequest, Karigar, Language, WorkItem } from '../types/shop';

interface MalikStockTabProps {
  lang: Language;
  works: WorkItem[];
  karigars: Karigar[];
  editRequests: EditRequest[];
  onDeliverWork: (work: WorkItem, deliveredAmount: number) => Promise<'delivered' | 'edit_requested'>;
  onRequestPriceEdit: (work: WorkItem, newAmount: number) => Promise<void>;
}

export const MalikStockTab: React.FC<MalikStockTabProps> = ({
  lang,
  works,
  karigars,
  editRequests,
  onDeliverWork,
  onRequestPriceEdit,
}) => {
  const tr = t(lang);
  const [filter, setFilter] = useState<'all' | 'pending' | 'delivered'>('all');
  const [search, setSearch] = useState('');
  const [deliverTarget, setDeliverTarget] = useState<WorkItem | null>(null);
  const [deliverAmtInput, setDeliverAmtInput] = useState('');
  const [editTarget, setEditTarget] = useState<WorkItem | null>(null);
  const [editAmtInput, setEditAmtInput] = useState('');
  const [previewPhoto, setPreviewPhoto] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const karigarNameMap = useMemo(() => {
    const m: Record<string, string> = {};
    for (const k of karigars) m[k.id] = k.name;
    return m;
  }, [karigars]);

  const pendingEditWorkIds = useMemo(() => {
    const set = new Set<string>();
    for (const er of editRequests) {
      if (er.status === 'pending') set.add(er.workId);
    }
    return set;
  }, [editRequests]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return works.filter((w) => {
      if (filter !== 'all' && w.status !== filter) return false;
      if (!q) return true;
      const kName = (karigarNameMap[w.karigarId] || '').toLowerCase();
      return w.title.toLowerCase().includes(q) || kName.includes(q);
    });
  }, [works, filter, search, karigarNameMap]);

  const parsedDeliverAmt = Number(deliverAmtInput) || 0;
  const isDiscounted =
    deliverTarget !== null && parsedDeliverAmt > 0 && parsedDeliverAmt < deliverTarget.bookedAmount;

  return (
    <div className="space-y-4">
      {/* Filter & Search Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="inline-flex rounded-xl border border-[#D4AF37]/30 bg-white dark:bg-[#2C1E1E] p-1 self-start">
          {(['all', 'pending', 'delivered'] as const).map((tab) => (
            <button
              key={tab}
              type="button"
              onClick={() => setFilter(tab)}
              className={`min-h-[38px] px-3.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap ${
                filter === tab
                  ? 'bg-[#8B0000] text-[#F3D97E]'
                  : 'text-[#5E4B4B] dark:text-[#C9BABA] hover:text-[#1E1414] dark:hover:text-white'
              }`}
            >
              {tab === 'all' ? tr.allWorks : tab === 'pending' ? tr.pendingWorks : tr.deliveredWorks}
            </button>
          ))}
        </div>

        <div className="relative flex-1 sm:max-w-xs">
          <Search className="h-4 w-4 absolute left-3.5 top-1/2 -translate-y-1/2 opacity-50" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={tr.searchPlaceholder}
            className="w-full min-h-[44px] pl-10 pr-3.5 rounded-xl border border-[#D4AF37]/30 bg-white dark:bg-[#2C1E1E] text-sm focus:outline-none focus:border-[#D4AF37]"
          />
        </div>
      </div>

      {/* Works Grid */}
      {filtered.length === 0 ? (
        <div className="rounded-3xl border border-[#D4AF37]/20 bg-white dark:bg-[#2C1E1E] p-8 text-center text-sm opacity-70">
          {tr.emptyState}
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {filtered.map((w) => {
            const pct = effectiveWorkPercentage(w);
            const hasPendingEdit = pendingEditWorkIds.has(w.id);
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
                      className="h-16 w-16 shrink-0 rounded-2xl overflow-hidden border border-[#D4AF37]/30 bg-black/20"
                    >
                      <img
                        src={normalizePhotoSrc(w.photoBase64)}
                        alt={w.title}
                        referrerPolicy="no-referrer"
                        className="h-full w-full object-cover"
                      />
                    </button>
                  ) : (
                    <div className="h-16 w-16 shrink-0 rounded-2xl border border-[#D4AF37]/20 bg-[#FDFBF7] dark:bg-[#140D0D] flex items-center justify-center opacity-50">
                      <ImageIcon className="h-6 w-6 text-[#D4AF37]" />
                    </div>
                  )}

                  <div className="min-w-0 flex-1">
                    <h3 className="font-semibold text-base leading-snug truncate">{w.title}</h3>
                    <p className="mt-1 text-xs text-[#6F5C5C] dark:text-[#C9BABA] truncate">
                      {karigarNameMap[w.karigarId] || 'Karigar'} · {formatDateShort(w.createdAt)} · {pct}%
                    </p>
                    <p className="mt-1 text-xs font-semibold">
                      <span className={w.status === 'delivered' ? 'text-emerald-600 dark:text-emerald-400' : 'text-[#D4AF37]'}>
                        {w.status === 'delivered' ? tr.deliveredWorks : tr.pendingWorks}
                      </span>
                      {hasPendingEdit && (
                        <span className="text-amber-600 dark:text-amber-400"> · {tr.editReqPendingTag}</span>
                      )}
                      {w.specialShareStatus === 'pending' && (
                        <span className="text-[#D4AF37]"> · {tr.specialSharePendingTag}</span>
                      )}
                    </p>
                  </div>
                </div>

                <div className="pt-3 border-t border-black/10 dark:border-white/10 grid grid-cols-2 gap-2 text-xs">
                  <div>
                    <span className="opacity-70">{tr.bookedAmt}</span>
                    <p className="font-mono font-semibold tabular-nums mt-0.5">{formatSAR(w.bookedAmount)}</p>
                  </div>
                  <div>
                    <span className="opacity-70">{w.status === 'delivered' ? tr.deliveredAmt : tr.karigarShareLabel}</span>
                    <p className="font-mono font-semibold tabular-nums mt-0.5">
                      {w.status === 'delivered'
                        ? formatSAR(w.deliveredAmount)
                        : formatSAR((w.bookedAmount * pct) / 100)}
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-2 pt-1">
                  {w.status === 'pending' && (
                    <button
                      type="button"
                      onClick={() => {
                        setDeliverTarget(w);
                        setDeliverAmtInput(String(w.bookedAmount));
                      }}
                      className="flex-1 min-h-[44px] px-3 rounded-xl bg-[#8B0000] hover:bg-[#6E0000] text-xs font-semibold text-[#F3D97E] flex items-center justify-center gap-1.5"
                    >
                      <CheckCircle2 className="h-4 w-4 shrink-0" />
                      <span>{tr.markDelivered}</span>
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={() => {
                      setEditTarget(w);
                      setEditAmtInput(String(w.status === 'delivered' ? w.deliveredAmount : w.bookedAmount));
                    }}
                    className="flex-1 min-h-[44px] px-3 rounded-xl border border-[#D4AF37]/35 hover:bg-black/5 dark:hover:bg-white/5 text-xs font-semibold flex items-center justify-center gap-1.5"
                  >
                    <Edit3 className="h-4 w-4 shrink-0 text-[#D4AF37]" />
                    <span>{tr.requestPriceEdit}</span>
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Mark Delivered Modal */}
      {deliverTarget && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/70 backdrop-blur-sm p-0 sm:p-4">
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              if (!parsedDeliverAmt || parsedDeliverAmt <= 0) return;
              setSubmitting(true);
              try {
                await onDeliverWork(deliverTarget, parsedDeliverAmt);
                setDeliverTarget(null);
              } finally {
                setSubmitting(false);
              }
            }}
            className="w-full max-w-md rounded-t-3xl sm:rounded-3xl border border-[#D4AF37]/35 bg-[#FDFBF7] dark:bg-[#2C1E1E] p-6 space-y-4 shadow-2xl"
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <h3 className="font-display text-xl font-bold text-[#8B0000] dark:text-[#F3D97E]">
                  {tr.markDelivered}
                </h3>
                <p className="text-xs opacity-75 mt-0.5">
                  {deliverTarget.title} · {tr.bookedAmt}: {formatSAR(deliverTarget.bookedAmount)}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setDeliverTarget(null)}
                className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl hover:bg-black/5 dark:hover:bg-white/10"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div>
              <label className="block text-xs font-semibold mb-1.5">{tr.deliveredAmt} (SAR)</label>
              <input
                type="number"
                step="0.01"
                min="1"
                required
                value={deliverAmtInput}
                onChange={(e) => setDeliverAmtInput(e.target.value)}
                className="w-full min-h-[46px] rounded-xl border border-[#D4AF37]/40 bg-white dark:bg-[#140D0D] px-3.5 text-base font-mono tabular-nums"
              />
            </div>

            {isDiscounted && (
              <div className="flex items-start gap-2.5 rounded-2xl border border-amber-500/40 bg-amber-500/15 p-3.5 text-xs text-amber-800 dark:text-amber-200">
                <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5" />
                <span>{tr.discountWarning}</span>
              </div>
            )}

            <div className="flex items-center gap-2 pt-2">
              <button
                type="button"
                onClick={() => setDeliverTarget(null)}
                className="flex-1 min-h-[46px] rounded-xl border border-[#D4AF37]/30 text-xs font-semibold"
              >
                {tr.cancel}
              </button>
              <button
                type="submit"
                disabled={submitting || parsedDeliverAmt <= 0}
                className="flex-1 min-h-[46px] rounded-xl bg-[#8B0000] hover:bg-[#6E0000] text-xs font-semibold text-[#F3D97E]"
              >
                {submitting ? '...' : isDiscounted ? tr.sendEditReq : tr.confirmDeliver}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Request Price Edit Modal */}
      {editTarget && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/70 backdrop-blur-sm p-0 sm:p-4">
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              const val = Number(editAmtInput);
              if (!val || val <= 0) return;
              setSubmitting(true);
              try {
                await onRequestPriceEdit(editTarget, val);
                setEditTarget(null);
              } finally {
                setSubmitting(false);
              }
            }}
            className="w-full max-w-md rounded-t-3xl sm:rounded-3xl border border-[#D4AF37]/35 bg-[#FDFBF7] dark:bg-[#2C1E1E] p-6 space-y-4 shadow-2xl"
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <h3 className="font-display text-xl font-bold text-[#8B0000] dark:text-[#F3D97E]">
                  {tr.requestPriceEdit}
                </h3>
                <p className="text-xs opacity-75 mt-0.5">{editTarget.title}</p>
              </div>
              <button
                type="button"
                onClick={() => setEditTarget(null)}
                className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div>
              <label className="block text-xs font-semibold mb-1.5">{tr.newPrice} (SAR)</label>
              <input
                type="number"
                step="0.01"
                min="1"
                required
                value={editAmtInput}
                onChange={(e) => setEditAmtInput(e.target.value)}
                className="w-full min-h-[46px] rounded-xl border border-[#D4AF37]/40 bg-white dark:bg-[#140D0D] px-3.5 text-base font-mono tabular-nums"
              />
            </div>

            <div className="flex items-center gap-2 pt-2">
              <button
                type="button"
                onClick={() => setEditTarget(null)}
                className="flex-1 min-h-[46px] rounded-xl border border-[#D4AF37]/30 text-xs font-semibold"
              >
                {tr.cancel}
              </button>
              <button
                type="submit"
                disabled={submitting}
                className="flex-1 min-h-[46px] rounded-xl bg-[#8B0000] hover:bg-[#6E0000] text-xs font-semibold text-[#F3D97E]"
              >
                {submitting ? '...' : tr.sendEditReq}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Photo Lightbox */}
      {previewPhoto && (
        <div
          onClick={() => setPreviewPhoto(null)}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/85 p-4"
        >
          <img
            src={previewPhoto}
            alt="Suit preview"
            referrerPolicy="no-referrer"
            className="max-h-[85vh] max-w-full rounded-2xl border border-[#D4AF37]/40 object-contain"
          />
        </div>
      )}
    </div>
  );
};
