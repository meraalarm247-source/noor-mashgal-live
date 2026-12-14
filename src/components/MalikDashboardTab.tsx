import React, { useMemo, useState } from 'react';
import { ArrowRight, Check, X, TrendingUp, Users, Wallet, BookOpen } from 'lucide-react';
import { t } from '../lib/i18n';
import {
  calculateKarigarSummary,
  currentMonthKey,
  formatSAR,
  getItemMonthKey,
  round2,
  summarizeExpensesTotal,
} from '../lib/ledger';
import type {
  CustomerEntry,
  Karigar,
  KarigarTransaction,
  Language,
  ShopExpense,
  WorkItem,
} from '../types/shop';

interface MalikDashboardTabProps {
  lang: Language;
  karigars: Karigar[];
  works: WorkItem[];
  advances: KarigarTransaction[];
  payments: KarigarTransaction[];
  expenses: ShopExpense[];
  customerEntriesMap: Record<string, CustomerEntry[]>;
  onGoToCustomers: () => void;
  onApproveKarigar: (karigar: Karigar, percentage: number) => Promise<void>;
  onRejectKarigar: (karigar: Karigar) => Promise<void>;
  onApproveSpecialShare: (work: WorkItem) => Promise<void>;
  onRejectSpecialShare: (work: WorkItem) => Promise<void>;
}

export const MalikDashboardTab: React.FC<MalikDashboardTabProps> = ({
  lang,
  karigars,
  works,
  advances,
  payments,
  expenses,
  customerEntriesMap,
  onGoToCustomers,
  onApproveKarigar,
  onRejectKarigar,
  onApproveSpecialShare,
  onRejectSpecialShare,
}) => {
  const tr = t(lang);
  const [periodMode, setPeriodMode] = useState<'month' | 'all'>('month');
  const [selectedMonth, setSelectedMonth] = useState(currentMonthKey());
  const [pctInputs, setPctInputs] = useState<Record<string, string>>({});
  const [busyId, setBusyId] = useState<string | null>(null);

  const filteredWorks = useMemo(() => {
    if (periodMode === 'all') return works;
    return works.filter((w) => getItemMonthKey(undefined, w.createdAt) === selectedMonth);
  }, [works, periodMode, selectedMonth]);

  const filteredExpenses = useMemo(() => {
    if (periodMode === 'all') return expenses;
    return expenses.filter((e) => getItemMonthKey(e.date, e.createdAt) === selectedMonth);
  }, [expenses, periodMode, selectedMonth]);

  const filteredAdvances = useMemo(() => {
    if (periodMode === 'all') return advances;
    return advances.filter((a) => getItemMonthKey(a.date, a.createdAt) === selectedMonth);
  }, [advances, periodMode, selectedMonth]);

  const filteredPayments = useMemo(() => {
    if (periodMode === 'all') return payments;
    return payments.filter((p) => getItemMonthKey(p.date, p.createdAt) === selectedMonth);
  }, [payments, periodMode, selectedMonth]);

  const metrics = useMemo(() => {
    const deliveredIncome = filteredWorks
      .filter((w) => w.status === 'delivered')
      .reduce((s, w) => s + Number(w.deliveredAmount || w.bookedAmount || 0), 0);
    const bookedPipeline = filteredWorks
      .filter((w) => w.status === 'pending')
      .reduce((s, w) => s + Number(w.bookedAmount || 0), 0);

    const outflow = summarizeExpensesTotal(filteredExpenses, filteredAdvances, filteredPayments);
    const netProfit = round2(deliveredIncome - outflow.total);

    // Overall Karigar Baqaya (all-time active karigars)
    const activeKarigars = karigars.filter((k) => k.status === 'active' || k.status === 'blocked');
    const totalKarigarBaqaya = round2(
      activeKarigars.reduce((sum, k) => {
        const s = calculateKarigarSummary(k, works, advances, payments);
        return sum + s.balance;
      }, 0)
    );

    // Baqi Udhaar Khata: ONLY net remaining customer udhaar (Kul Udhar Diya - Wasooli Hui)
    let kulUdhar = 0;
    let wasooli = 0;
    Object.values(customerEntriesMap).forEach((entries) => {
      for (const e of entries) {
        if (e.type === 'credit') kulUdhar += Number(e.amount || 0);
        else if (e.type === 'payment') wasooli += Number(e.amount || 0);
      }
    });
    const netCustomerUdhaar = round2(kulUdhar - wasooli);

    return {
      deliveredIncome: round2(deliveredIncome),
      bookedPipeline: round2(bookedPipeline),
      outflow,
      netProfit,
      totalKarigarBaqaya,
      netCustomerUdhaar,
    };
  }, [filteredWorks, filteredExpenses, filteredAdvances, filteredPayments, karigars, works, advances, payments, customerEntriesMap]);

  const pendingKarigars = useMemo(
    () => karigars.filter((k) => k.status === 'pending'),
    [karigars]
  );

  const pendingSpecialShares = useMemo(
    () => works.filter((w) => w.specialShareStatus === 'pending'),
    [works]
  );

  const karigarNameById = useMemo(() => {
    const map: Record<string, string> = {};
    for (const k of karigars) map[k.id] = k.name;
    return map;
  }, [karigars]);

  return (
    <div className="space-y-6">
      {/* Period Filter Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex rounded-xl border border-[#D4AF37]/30 bg-white dark:bg-[#2C1E1E] p-1">
          <button
            type="button"
            onClick={() => setPeriodMode('month')}
            className={`min-h-[38px] px-3.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap ${
              periodMode === 'month'
                ? 'bg-[#8B0000] text-[#F3D97E]'
                : 'text-[#5E4B4B] dark:text-[#C9BABA] hover:text-[#1E1414] dark:hover:text-white'
            }`}
          >
            {tr.thisMonth}
          </button>
          <button
            type="button"
            onClick={() => setPeriodMode('all')}
            className={`min-h-[38px] px-3.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap ${
              periodMode === 'all'
                ? 'bg-[#8B0000] text-[#F3D97E]'
                : 'text-[#5E4B4B] dark:text-[#C9BABA] hover:text-[#1E1414] dark:hover:text-white'
            }`}
          >
            {tr.allTime}
          </button>
        </div>

        {periodMode === 'month' && (
          <input
            type="month"
            value={selectedMonth}
            onChange={(e) => setSelectedMonth(e.target.value)}
            aria-label={tr.selectMonth}
            className="min-h-[42px] rounded-xl border border-[#D4AF37]/35 bg-white dark:bg-[#2C1E1E] px-3 py-1.5 text-xs font-semibold tabular-nums focus:outline-none focus:border-[#D4AF37]"
          />
        )}
      </div>

      {/* Primary KPI Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        {/* Net Profit Card */}
        <div className="lg:col-span-6 rounded-3xl border border-[#D4AF37]/40 bg-gradient-to-br from-[#8B0000] to-[#5A0000] p-6 text-[#F5EFE6] shadow-lg">
          <div className="flex items-center justify-between gap-3">
            <span className="text-xs font-semibold text-[#F3D97E]">{tr.netProfit}</span>
            <TrendingUp className="h-5 w-5 text-[#D4AF37]" />
          </div>
          <p className="mt-2 font-mono text-3xl sm:text-4xl font-bold tabular-nums text-white">
            {formatSAR(metrics.netProfit)}
          </p>
          <p className="mt-1.5 text-xs text-[#F3D97E]/80">{tr.profitFormula}</p>

          <div className="mt-5 pt-4 border-t border-white/15 grid grid-cols-2 sm:grid-cols-3 gap-3 text-xs">
            <div>
              <p className="opacity-75">{tr.deliveredIncome}</p>
              <p className="mt-0.5 font-mono font-semibold tabular-nums">{formatSAR(metrics.deliveredIncome)}</p>
            </div>
            <div>
              <p className="opacity-75">{tr.totalOutflow}</p>
              <p className="mt-0.5 font-mono font-semibold tabular-nums">{formatSAR(metrics.outflow.total)}</p>
            </div>
            <div className="col-span-2 sm:col-span-1">
              <p className="opacity-75">{tr.bookedPipeline}</p>
              <p className="mt-0.5 font-mono font-semibold tabular-nums">{formatSAR(metrics.bookedPipeline)}</p>
            </div>
          </div>
        </div>

        {/* Karigar Baqaya + Baqi Udhaar Khata */}
        <div className="lg:col-span-6 grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="rounded-3xl border border-[#D4AF37]/25 bg-white dark:bg-[#2C1E1E] p-5 flex flex-col justify-between">
            <div>
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-[#6F5C5C] dark:text-[#C9BABA]">{tr.karigarBaqaya}</span>
                <Users className="h-4 w-4 text-[#D4AF37]" />
              </div>
              <p className="mt-3 font-mono text-2xl font-bold tabular-nums text-[#8B0000] dark:text-[#F3D97E]">
                {formatSAR(metrics.totalKarigarBaqaya)}
              </p>
            </div>
            <div className="mt-4 pt-3 border-t border-black/10 dark:border-white/10 text-xs text-[#6F5C5C] dark:text-[#B4A3A3] flex items-center justify-between">
              <span>{tr.filterShop}: {formatSAR(metrics.outflow.exp)}</span>
              <span>Adv+Pay: {formatSAR(metrics.outflow.adv + metrics.outflow.pay)}</span>
            </div>
          </div>

          <button
            type="button"
            onClick={onGoToCustomers}
            className="text-left rounded-3xl border border-[#D4AF37]/35 bg-white dark:bg-[#2C1E1E] hover:border-[#D4AF37] p-5 flex flex-col justify-between transition-colors group"
          >
            <div>
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-[#6F5C5C] dark:text-[#C9BABA]">{tr.baqiUdhaarKhata}</span>
                <BookOpen className="h-4 w-4 text-[#D4AF37]" />
              </div>
              <p className="mt-3 font-mono text-2xl font-bold tabular-nums text-[#8B0000] dark:text-[#F3D97E]">
                {formatSAR(metrics.netCustomerUdhaar)}
              </p>
              <p className="mt-1 text-xs opacity-70">{tr.netUdhaarOnly}</p>
            </div>
            <div className="mt-4 pt-3 border-t border-black/10 dark:border-white/10 flex items-center justify-between text-xs font-semibold text-[#8B0000] dark:text-[#D4AF37]">
              <span>{tr.openCustomers}</span>
              <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" />
            </div>
          </button>
        </div>
      </div>

      {/* Pending Approvals Section */}
      <section className="rounded-3xl border border-[#D4AF37]/25 bg-white dark:bg-[#2C1E1E] p-5 sm:p-6">
        <div className="flex items-center justify-between gap-3 mb-4">
          <h2 className="font-display text-lg font-bold text-[#8B0000] dark:text-[#F3D97E]">
            {tr.pendingApprovals}
          </h2>
          <span className="text-xs font-mono tabular-nums opacity-75">
            {pendingKarigars.length + pendingSpecialShares.length}
          </span>
        </div>

        {pendingKarigars.length === 0 && pendingSpecialShares.length === 0 ? (
          <p className="text-sm opacity-70 py-4">{tr.noPendingApprovals}</p>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            {/* Pending Karigar Requests */}
            {pendingKarigars.map((k) => {
              const pctVal = pctInputs[k.id] ?? String(k.percentage || 50);
              return (
                <div
                  key={k.id}
                  className="rounded-2xl border border-[#D4AF37]/30 bg-[#FDFBF7] dark:bg-[#140D0D] p-4 space-y-3"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="text-xs font-semibold text-[#D4AF37]">{tr.pendingKarigars}</p>
                      <p className="mt-0.5 font-semibold truncate">{k.name}</p>
                      <p className="text-xs opacity-70 truncate">{k.email}</p>
                    </div>
                    <Wallet className="h-4 w-4 text-[#D4AF37] shrink-0" />
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <label className="text-xs font-medium">{tr.sharePctLabel}</label>
                    <input
                      type="number"
                      min={1}
                      max={100}
                      value={pctVal}
                      onChange={(e) => setPctInputs((prev) => ({ ...prev, [k.id]: e.target.value }))}
                      className="w-20 min-h-[40px] rounded-xl border border-[#D4AF37]/40 bg-white dark:bg-[#2C1E1E] px-2.5 text-sm font-mono tabular-nums"
                    />
                    <div className="flex-1 flex items-center justify-end gap-2">
                      <button
                        type="button"
                        disabled={busyId === k.id}
                        onClick={async () => {
                          setBusyId(k.id);
                          try {
                            await onRejectKarigar(k);
                          } finally {
                            setBusyId(null);
                          }
                        }}
                        className="min-h-[42px] px-3 rounded-xl border border-red-500/40 text-xs font-semibold text-red-600 dark:text-red-400 hover:bg-red-500/10 flex items-center gap-1"
                      >
                        <X className="h-3.5 w-3.5" />
                        <span>{tr.reject}</span>
                      </button>
                      <button
                        type="button"
                        disabled={busyId === k.id}
                        onClick={async () => {
                          setBusyId(k.id);
                          try {
                            await onApproveKarigar(k, Math.min(100, Math.max(1, Number(pctVal) || 50)));
                          } finally {
                            setBusyId(null);
                          }
                        }}
                        className="min-h-[42px] px-3.5 rounded-xl bg-[#8B0000] hover:bg-[#6E0000] text-xs font-semibold text-[#F3D97E] flex items-center gap-1"
                      >
                        <Check className="h-3.5 w-3.5" />
                        <span>{tr.approve}</span>
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}

            {/* Pending Special Share % Approvals */}
            {pendingSpecialShares.map((w) => (
              <div
                key={w.id}
                className="rounded-2xl border border-[#D4AF37]/30 bg-[#FDFBF7] dark:bg-[#140D0D] p-4 space-y-3"
              >
                <div>
                  <p className="text-xs font-semibold text-[#D4AF37]">{tr.pendingSpecialShares}</p>
                  <p className="mt-0.5 font-semibold">{w.title}</p>
                  <p className="text-xs opacity-75">
                    {karigarNameById[w.karigarId] || 'Karigar'} · {w.karigarPercentage}% →{' '}
                    <span className="font-mono font-bold text-[#8B0000] dark:text-[#F3D97E]">
                      {w.requestedPercentage}%
                    </span>{' '}
                    · {formatSAR(w.status === 'delivered' ? w.deliveredAmount : w.bookedAmount)}
                  </p>
                  {w.specialShareNote && (
                    <p className="mt-1 text-xs italic opacity-80">“{w.specialShareNote}”</p>
                  )}
                </div>

                <div className="flex items-center justify-end gap-2">
                  <button
                    type="button"
                    disabled={busyId === w.id}
                    onClick={async () => {
                      setBusyId(w.id);
                      try {
                        await onRejectSpecialShare(w);
                      } finally {
                        setBusyId(null);
                      }
                    }}
                    className="min-h-[42px] px-3 rounded-xl border border-red-500/40 text-xs font-semibold text-red-600 dark:text-red-400 hover:bg-red-500/10 flex items-center gap-1"
                  >
                    <X className="h-3.5 w-3.5" />
                    <span>{tr.reject}</span>
                  </button>
                  <button
                    type="button"
                    disabled={busyId === w.id}
                    onClick={async () => {
                      setBusyId(w.id);
                      try {
                        await onApproveSpecialShare(w);
                      } finally {
                        setBusyId(null);
                      }
                    }}
                    className="min-h-[42px] px-3.5 rounded-xl bg-[#8B0000] hover:bg-[#6E0000] text-xs font-semibold text-[#F3D97E] flex items-center gap-1"
                  >
                    <Check className="h-3.5 w-3.5" />
                    <span>{tr.approve}</span>
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
};
