import React, { useMemo, useState } from 'react';
import { Plus, Search, Trash2, X } from 'lucide-react';
import { t } from '../lib/i18n';
import { formatSAR, getItemMonthKey, round2, todayISO } from '../lib/ledger';
import type { Karigar, KarigarTransaction, Language, ShopExpense } from '../types/shop';

interface MalikKharchaTabProps {
  lang: Language;
  expenses: ShopExpense[];
  advances: KarigarTransaction[];
  payments: KarigarTransaction[];
  karigars: Karigar[];
  onAddExpense: (data: { title: string; amount: number; category: string; date: string; notes: string }) => Promise<void>;
  onDeleteExpense: (id: string) => Promise<void>;
}

export const MalikKharchaTab: React.FC<MalikKharchaTabProps> = ({
  lang,
  expenses,
  advances,
  payments,
  karigars,
  onAddExpense,
  onDeleteExpense,
}) => {
  const tr = t(lang);
  const [kindFilter, setKindFilter] = useState<'all' | 'shop' | 'advances' | 'payments'>('all');
  const [monthFilter, setMonthFilter] = useState<string>('');
  const [search, setSearch] = useState('');
  const [showAdd, setShowAdd] = useState(false);

  const [title, setTitle] = useState('');
  const [amount, setAmount] = useState('');
  const [category, setCategory] = useState('Shop Rent / Bills');
  const [date, setDate] = useState(todayISO());
  const [notes, setNotes] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const karigarMap = useMemo(() => {
    const m: Record<string, string> = {};
    for (const k of karigars) m[k.id] = k.name;
    return m;
  }, [karigars]);

  const rows = useMemo(() => {
    type UnifiedRow = {
      id: string;
      kind: 'shop' | 'advance' | 'payment';
      title: string;
      subtitle: string;
      amount: number;
      date: string;
      monthKey: string;
      deletable: boolean;
    };

    const list: UnifiedRow[] = [];

    if (kindFilter === 'all' || kindFilter === 'shop') {
      for (const e of expenses) {
        list.push({
          id: e.id,
          kind: 'shop',
          title: e.title,
          subtitle: `${e.category || 'Expense'}${e.notes ? ` · ${e.notes}` : ''}`,
          amount: Number(e.amount || 0),
          date: e.date || '',
          monthKey: getItemMonthKey(e.date, e.createdAt),
          deletable: true,
        });
      }
    }

    if (kindFilter === 'all' || kindFilter === 'advances') {
      for (const a of advances) {
        list.push({
          id: `adv_${a.id}`,
          kind: 'advance',
          title: `${karigarMap[a.karigarId] || 'Karigar'} — Advance`,
          subtitle: a.note || 'Karigar Advance',
          amount: Number(a.amount || 0),
          date: a.date || '',
          monthKey: getItemMonthKey(a.date, a.createdAt),
          deletable: false,
        });
      }
    }

    if (kindFilter === 'all' || kindFilter === 'payments') {
      for (const p of payments) {
        list.push({
          id: `pay_${p.id}`,
          kind: 'payment',
          title: `${karigarMap[p.karigarId] || 'Karigar'} — Payment`,
          subtitle: p.note || 'Karigar Payment',
          amount: Number(p.amount || 0),
          date: p.date || '',
          monthKey: getItemMonthKey(p.date, p.createdAt),
          deletable: false,
        });
      }
    }

    const q = search.trim().toLowerCase();
    return list
      .filter((r) => {
        if (monthFilter && r.monthKey !== monthFilter) return false;
        if (!q) return true;
        return r.title.toLowerCase().includes(q) || r.subtitle.toLowerCase().includes(q);
      })
      .sort((a, b) => (b.date || '').localeCompare(a.date || ''));
  }, [kindFilter, expenses, advances, payments, karigarMap, monthFilter, search]);

  const totalFiltered = useMemo(
    () => round2(rows.reduce((s, r) => s + r.amount, 0)),
    [rows]
  );

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex flex-wrap rounded-xl border border-[#D4AF37]/30 bg-white dark:bg-[#2C1E1E] p-1">
          {(
            [
              ['all', tr.filterAll],
              ['shop', tr.filterShop],
              ['advances', tr.filterAdvances],
              ['payments', tr.filterPayments],
            ] as const
          ).map(([key, label]) => (
            <button
              key={key}
              type="button"
              onClick={() => setKindFilter(key)}
              className={`min-h-[38px] px-3 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap ${
                kindFilter === key
                  ? 'bg-[#8B0000] text-[#F3D97E]'
                  : 'text-[#5E4B4B] dark:text-[#C9BABA] hover:text-[#1E1414] dark:hover:text-white'
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        <button
          type="button"
          onClick={() => {
            setTitle('');
            setAmount('');
            setCategory('Shop Rent / Bills');
            setDate(todayISO());
            setNotes('');
            setShowAdd(true);
          }}
          className="min-h-[44px] px-4 rounded-xl bg-[#8B0000] hover:bg-[#6E0000] text-xs font-semibold text-[#F3D97E] flex items-center gap-1.5 whitespace-nowrap"
        >
          <Plus className="h-4 w-4" />
          <span>{tr.addKharcha}</span>
        </button>
      </div>

      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="relative flex-1 sm:max-w-xs">
          <Search className="h-4 w-4 absolute left-3.5 top-1/2 -translate-y-1/2 opacity-50" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={tr.searchPlaceholder}
            className="w-full min-h-[44px] pl-10 pr-3.5 rounded-xl border border-[#D4AF37]/30 bg-white dark:bg-[#2C1E1E] text-sm"
          />
        </div>

        <div className="flex items-center gap-3">
          <input
            type="month"
            value={monthFilter}
            onChange={(e) => setMonthFilter(e.target.value)}
            className="min-h-[42px] rounded-xl border border-[#D4AF37]/30 bg-white dark:bg-[#2C1E1E] px-3 text-xs font-mono"
          />
          {monthFilter && (
            <button
              type="button"
              onClick={() => setMonthFilter('')}
              className="min-h-[42px] px-3 rounded-xl border border-[#D4AF37]/30 text-xs font-semibold"
            >
              {tr.allTime}
            </button>
          )}
          <div className="text-right">
            <span className="block text-[11px] opacity-70">{tr.totalOutflow}</span>
            <span className="font-mono text-sm font-bold tabular-nums text-[#8B0000] dark:text-[#F3D97E]">
              {formatSAR(totalFiltered)}
            </span>
          </div>
        </div>
      </div>

      <div className="rounded-3xl border border-[#D4AF37]/25 bg-white dark:bg-[#2C1E1E] divide-y divide-black/10 dark:divide-white/10">
        {rows.length === 0 ? (
          <p className="p-8 text-center text-sm opacity-70">{tr.emptyState}</p>
        ) : (
          rows.map((r) => (
            <div key={r.id} className="p-4 flex items-center justify-between gap-3">
              <div className="min-w-0">
                <p className="font-semibold text-sm truncate">{r.title}</p>
                <p className="mt-0.5 text-xs opacity-75 truncate">
                  {r.date || '—'} · {r.subtitle}
                </p>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <span className="font-mono text-sm font-bold tabular-nums text-[#8B0000] dark:text-[#F3D97E]">
                  {formatSAR(r.amount)}
                </span>
                {r.deletable && (
                  <button
                    type="button"
                    onClick={() => onDeleteExpense(r.id)}
                    aria-label="Delete expense"
                    className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-xl text-red-600 dark:text-red-400 hover:bg-red-500/10"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                )}
              </div>
            </div>
          ))
        )}
      </div>

      {showAdd && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/70 backdrop-blur-sm p-0 sm:p-4">
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              const amt = Number(amount);
              if (!title.trim() || !amt || amt <= 0) return;
              setSubmitting(true);
              try {
                await onAddExpense({
                  title: title.trim(),
                  amount: amt,
                  category: category.trim() || 'General',
                  date,
                  notes: notes.trim(),
                });
                setShowAdd(false);
              } finally {
                setSubmitting(false);
              }
            }}
            className="w-full max-w-md rounded-t-3xl sm:rounded-3xl border border-[#D4AF37]/35 bg-[#FDFBF7] dark:bg-[#2C1E1E] p-6 space-y-4 shadow-2xl"
          >
            <div className="flex items-center justify-between">
              <h3 className="font-display text-xl font-bold text-[#8B0000] dark:text-[#F3D97E]">
                {tr.addKharcha}
              </h3>
              <button
                type="button"
                onClick={() => setShowAdd(false)}
                className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div>
              <label className="block text-xs font-semibold mb-1">{tr.expenseTitle}</label>
              <input
                type="text"
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g. Bijli Bill / Thread Rolls"
                className="w-full min-h-[46px] rounded-xl border border-[#D4AF37]/40 bg-white dark:bg-[#140D0D] px-3.5 text-sm"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold mb-1">{tr.amountSar}</label>
                <input
                  type="number"
                  step="0.01"
                  min="1"
                  required
                  value={amount}
                  onChange={(e) => setAmount(e.target.value)}
                  className="w-full min-h-[46px] rounded-xl border border-[#D4AF37]/40 bg-white dark:bg-[#140D0D] px-3.5 text-sm font-mono tabular-nums"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">{tr.date}</label>
                <input
                  type="date"
                  required
                  value={date}
                  onChange={(e) => setDate(e.target.value)}
                  className="w-full min-h-[46px] rounded-xl border border-[#D4AF37]/40 bg-white dark:bg-[#140D0D] px-3.5 text-sm"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold mb-1">{tr.category}</label>
              <input
                type="text"
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="w-full min-h-[46px] rounded-xl border border-[#D4AF37]/40 bg-white dark:bg-[#140D0D] px-3.5 text-sm"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold mb-1">{tr.notes}</label>
              <input
                type="text"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                className="w-full min-h-[46px] rounded-xl border border-[#D4AF37]/40 bg-white dark:bg-[#140D0D] px-3.5 text-sm"
              />
            </div>

            <div className="flex items-center gap-2 pt-2">
              <button
                type="button"
                onClick={() => setShowAdd(false)}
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
    </div>
  );
};
