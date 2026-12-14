import React, { useMemo, useState } from 'react';
import { FileDown, MessageCircle, Plus, Search, Trash2, X } from 'lucide-react';
import { t } from '../lib/i18n';
import {
  buildWhatsAppCustomerUrl,
  exportCustomerPDF,
  formatSAR,
  round2,
  todayISO,
} from '../lib/ledger';
import type { Customer, CustomerEntry, CustomerEntryType, Language } from '../types/shop';

interface MalikCustomerTabProps {
  lang: Language;
  shopName: string;
  customers: Customer[];
  customerEntriesMap: Record<string, CustomerEntry[]>;
  onAddCustomer: (name: string, phone: string) => Promise<void>;
  onDeleteCustomer: (customerId: string) => Promise<void>;
  onAddEntry: (
    customerId: string,
    type: CustomerEntryType,
    amount: number,
    date: string,
    note: string
  ) => Promise<void>;
  onDeleteEntry: (customerId: string, entryId: string) => Promise<void>;
}

export const MalikCustomerTab: React.FC<MalikCustomerTabProps> = ({
  lang,
  shopName,
  customers,
  customerEntriesMap,
  onAddCustomer,
  onDeleteCustomer,
  onAddEntry,
  onDeleteEntry,
}) => {
  const tr = t(lang);
  const [search, setSearch] = useState('');
  const [showAddCustomer, setShowAddCustomer] = useState(false);
  const [cName, setCName] = useState('');
  const [cPhone, setCPhone] = useState('');

  const [selectedCustomerId, setSelectedCustomerId] = useState<string | null>(null);
  const [entryModal, setEntryModal] = useState<{ customer: Customer; type: CustomerEntryType } | null>(null);
  const [entryAmt, setEntryAmt] = useState('');
  const [entryDate, setEntryDate] = useState(todayISO());
  const [entryNote, setEntryNote] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const enriched = useMemo(() => {
    const q = search.trim().toLowerCase();
    return customers
      .map((c) => {
        const entries = customerEntriesMap[c.id] || [];
        const totalCredit = round2(
          entries.filter((e) => e.type === 'credit').reduce((s, e) => s + Number(e.amount || 0), 0)
        );
        const totalPayment = round2(
          entries.filter((e) => e.type === 'payment').reduce((s, e) => s + Number(e.amount || 0), 0)
        );
        const netBaqi = round2(totalCredit - totalPayment);
        return { customer: c, entries, totalCredit, totalPayment, netBaqi };
      })
      .filter((row) => {
        if (!q) return true;
        return (
          row.customer.name.toLowerCase().includes(q) ||
          (row.customer.phone || '').toLowerCase().includes(q)
        );
      });
  }, [customers, customerEntriesMap, search]);

  const totalNetBaqi = useMemo(
    () => round2(enriched.reduce((s, r) => s + r.netBaqi, 0)),
    [enriched]
  );

  const activeLedger = useMemo(
    () => enriched.find((r) => r.customer.id === selectedCustomerId) || null,
    [enriched, selectedCustomerId]
  );

  return (
    <div className="space-y-4">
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

        <div className="flex items-center justify-between sm:justify-end gap-4">
          <div className="text-left sm:text-right">
            <span className="block text-[11px] opacity-70">{tr.baqiUdhaarKhata}</span>
            <span className="font-mono text-base font-bold tabular-nums text-[#8B0000] dark:text-[#F3D97E]">
              {formatSAR(totalNetBaqi)}
            </span>
          </div>
          <button
            type="button"
            onClick={() => {
              setCName('');
              setCPhone('');
              setShowAddCustomer(true);
            }}
            className="min-h-[44px] px-4 rounded-xl bg-[#8B0000] hover:bg-[#6E0000] text-xs font-semibold text-[#F3D97E] flex items-center gap-1.5 whitespace-nowrap"
          >
            <Plus className="h-4 w-4" />
            <span>{tr.addCustomer}</span>
          </button>
        </div>
      </div>

      {enriched.length === 0 ? (
        <div className="rounded-3xl border border-[#D4AF37]/20 bg-white dark:bg-[#2C1E1E] p-8 text-center text-sm opacity-70">
          {tr.emptyState}
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {enriched.map(({ customer, entries, totalCredit, totalPayment, netBaqi }) => (
            <div
              key={customer.id}
              className="rounded-3xl border border-[#D4AF37]/25 bg-white dark:bg-[#2C1E1E] p-5 space-y-4"
            >
              <div className="flex items-start justify-between gap-3">
                <button
                  type="button"
                  onClick={() => setSelectedCustomerId(customer.id)}
                  className="text-left min-w-0 flex-1"
                >
                  <h3 className="font-display text-xl font-bold text-[#8B0000] dark:text-[#F3D97E] truncate">
                    {customer.name}
                  </h3>
                  <p className="text-xs opacity-75">
                    {customer.phone || '—'} · {entries.length} entries
                  </p>
                </button>

                <div className="flex items-center gap-1 shrink-0">
                  <button
                    type="button"
                    onClick={() => exportCustomerPDF(shopName, customer, entries)}
                    className="min-h-[40px] px-2.5 rounded-xl border border-[#D4AF37]/30 hover:bg-black/5 dark:hover:bg-white/10 text-xs font-semibold flex items-center gap-1"
                  >
                    <FileDown className="h-4 w-4 text-[#D4AF37]" />
                    <span>PDF</span>
                  </button>
                  <a
                    href={buildWhatsAppCustomerUrl(customer, netBaqi, shopName)}
                    target="_blank"
                    rel="noopener noreferrer"
                    title={tr.remindWhatsapp}
                    className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-xl border border-emerald-500/35 text-emerald-700 dark:text-emerald-400 hover:bg-emerald-500/10"
                  >
                    <MessageCircle className="h-4 w-4" />
                  </a>
                </div>
              </div>

              <div className="grid grid-cols-3 gap-2 rounded-2xl bg-[#FDFBF7] dark:bg-[#140D0D] p-3.5 text-xs">
                <div>
                  <span className="opacity-70">{tr.kulUdharDiya}</span>
                  <p className="mt-1 font-mono font-semibold tabular-nums">{formatSAR(totalCredit)}</p>
                </div>
                <div>
                  <span className="opacity-70">{tr.wasooliHui}</span>
                  <p className="mt-1 font-mono font-semibold tabular-nums text-emerald-600 dark:text-emerald-400">
                    {formatSAR(totalPayment)}
                  </p>
                </div>
                <div>
                  <span className="opacity-70">{tr.netBaqi}</span>
                  <p className="mt-1 font-mono font-bold tabular-nums text-[#8B0000] dark:text-[#F3D97E]">
                    {formatSAR(netBaqi)}
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setEntryModal({ customer, type: 'credit' });
                    setEntryAmt('');
                    setEntryDate(todayISO());
                    setEntryNote('');
                  }}
                  className="flex-1 min-h-[44px] px-3 rounded-xl bg-[#8B0000] hover:bg-[#6E0000] text-xs font-semibold text-[#F3D97E] whitespace-nowrap"
                >
                  {tr.addCredit}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setEntryModal({ customer, type: 'payment' });
                    setEntryAmt('');
                    setEntryDate(todayISO());
                    setEntryNote('');
                  }}
                  className="flex-1 min-h-[44px] px-3 rounded-xl border border-emerald-500/40 text-emerald-700 dark:text-emerald-300 hover:bg-emerald-500/10 text-xs font-semibold whitespace-nowrap"
                >
                  {tr.addCustomerPayment}
                </button>
                <button
                  type="button"
                  onClick={() => setSelectedCustomerId(customer.id)}
                  className="min-h-[44px] px-3 rounded-xl border border-[#D4AF37]/30 text-xs font-semibold"
                >
                  {tr.tafseel}
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Customer Ledger Detail Modal */}
      {activeLedger && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/70 backdrop-blur-sm p-0 sm:p-4">
          <div className="w-full max-w-xl max-h-[88vh] flex flex-col rounded-t-3xl sm:rounded-3xl border border-[#D4AF37]/35 bg-[#FDFBF7] dark:bg-[#2C1E1E] shadow-2xl">
            <div className="p-5 border-b border-black/10 dark:border-white/10 flex items-center justify-between gap-3">
              <div>
                <h3 className="font-display text-xl font-bold text-[#8B0000] dark:text-[#F3D97E]">
                  {activeLedger.customer.name}
                </h3>
                <p className="text-xs opacity-75">
                  {tr.netBaqi}: <span className="font-mono font-bold">{formatSAR(activeLedger.netBaqi)}</span>
                </p>
              </div>
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={async () => {
                    await onDeleteCustomer(activeLedger.customer.id);
                    setSelectedCustomerId(null);
                  }}
                  aria-label="Delete customer"
                  className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl text-red-600 dark:text-red-400 hover:bg-red-500/10"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  onClick={() => setSelectedCustomerId(null)}
                  className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>
            </div>

            <div className="p-5 overflow-y-auto divide-y divide-black/10 dark:divide-white/10 text-xs">
              {activeLedger.entries.length === 0 ? (
                <p className="py-6 text-center opacity-70">{tr.emptyState}</p>
              ) : (
                activeLedger.entries.map((e) => (
                  <div key={e.id} className="py-3 flex items-center justify-between gap-3">
                    <div className="min-w-0">
                      <p className="font-semibold">
                        <span
                          className={
                            e.type === 'credit'
                              ? 'text-[#8B0000] dark:text-[#F3D97E]'
                              : 'text-emerald-600 dark:text-emerald-400'
                          }
                        >
                          {e.type === 'credit' ? 'Udhaar' : 'Wasooli'}
                        </span>
                        {e.note ? ` · ${e.note}` : ''}
                      </p>
                      <p className="opacity-70">{e.date}</p>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <span className="font-mono font-bold tabular-nums">{formatSAR(e.amount)}</span>
                      <button
                        type="button"
                        onClick={() => onDeleteEntry(activeLedger.customer.id, e.id)}
                        className="min-h-[36px] min-w-[36px] flex items-center justify-center rounded-lg text-red-500 hover:bg-red-500/10"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}

      {/* Add Customer Modal */}
      {showAddCustomer && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/70 backdrop-blur-sm p-0 sm:p-4">
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              if (!cName.trim()) return;
              setSubmitting(true);
              try {
                await onAddCustomer(cName.trim(), cPhone.trim());
                setShowAddCustomer(false);
              } finally {
                setSubmitting(false);
              }
            }}
            className="w-full max-w-md rounded-t-3xl sm:rounded-3xl border border-[#D4AF37]/35 bg-[#FDFBF7] dark:bg-[#2C1E1E] p-6 space-y-4 shadow-2xl"
          >
            <div className="flex items-center justify-between">
              <h3 className="font-display text-xl font-bold text-[#8B0000] dark:text-[#F3D97E]">
                {tr.addCustomer}
              </h3>
              <button
                type="button"
                onClick={() => setShowAddCustomer(false)}
                className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">{tr.customerName}</label>
              <input
                type="text"
                required
                value={cName}
                onChange={(e) => setCName(e.target.value)}
                className="w-full min-h-[46px] rounded-xl border border-[#D4AF37]/40 bg-white dark:bg-[#140D0D] px-3.5 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">{tr.phone}</label>
              <input
                type="tel"
                value={cPhone}
                onChange={(e) => setCPhone(e.target.value)}
                placeholder="9665XXXXXXXX"
                className="w-full min-h-[46px] rounded-xl border border-[#D4AF37]/40 bg-white dark:bg-[#140D0D] px-3.5 text-sm font-mono"
              />
            </div>
            <div className="flex items-center gap-2 pt-2">
              <button
                type="button"
                onClick={() => setShowAddCustomer(false)}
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

      {/* Add Credit / Payment Entry Modal */}
      {entryModal && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/70 backdrop-blur-sm p-0 sm:p-4">
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              const amt = Number(entryAmt);
              if (!amt || amt <= 0) return;
              setSubmitting(true);
              try {
                await onAddEntry(entryModal.customer.id, entryModal.type, amt, entryDate, entryNote.trim());
                setEntryModal(null);
              } finally {
                setSubmitting(false);
              }
            }}
            className="w-full max-w-md rounded-t-3xl sm:rounded-3xl border border-[#D4AF37]/35 bg-[#FDFBF7] dark:bg-[#2C1E1E] p-6 space-y-4 shadow-2xl"
          >
            <div className="flex items-start justify-between">
              <div>
                <h3 className="font-display text-xl font-bold text-[#8B0000] dark:text-[#F3D97E]">
                  {entryModal.type === 'credit' ? tr.addCredit : tr.addCustomerPayment}
                </h3>
                <p className="text-xs opacity-75 mt-0.5">{entryModal.customer.name}</p>
              </div>
              <button
                type="button"
                onClick={() => setEntryModal(null)}
                className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold mb-1">{tr.amountSar}</label>
                <input
                  type="number"
                  step="0.01"
                  min="1"
                  required
                  value={entryAmt}
                  onChange={(e) => setEntryAmt(e.target.value)}
                  className="w-full min-h-[46px] rounded-xl border border-[#D4AF37]/40 bg-white dark:bg-[#140D0D] px-3.5 text-sm font-mono tabular-nums"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">{tr.date}</label>
                <input
                  type="date"
                  required
                  value={entryDate}
                  onChange={(e) => setEntryDate(e.target.value)}
                  className="w-full min-h-[46px] rounded-xl border border-[#D4AF37]/40 bg-white dark:bg-[#140D0D] px-3.5 text-sm"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold mb-1">{tr.notes}</label>
              <input
                type="text"
                value={entryNote}
                onChange={(e) => setEntryNote(e.target.value)}
                className="w-full min-h-[46px] rounded-xl border border-[#D4AF37]/40 bg-white dark:bg-[#140D0D] px-3.5 text-sm"
              />
            </div>

            <div className="flex items-center gap-2 pt-2">
              <button
                type="button"
                onClick={() => setEntryModal(null)}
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
