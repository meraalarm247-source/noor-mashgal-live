import React, { useState } from 'react';
import {
  Bell,
  BookOpen,
  LayoutDashboard,
  LogOut,
  Package,
  Receipt,
  Settings,
  Users,
} from 'lucide-react';
import { t } from '../lib/i18n';
import type {
  Customer,
  CustomerEntry,
  CustomerEntryType,
  EditRequest,
  Karigar,
  KarigarTransaction,
  Language,
  ShopExpense,
  ShopInfo,
  ThemeMode,
  WorkItem,
} from '../types/shop';
import { MalikCustomerTab } from './MalikCustomerTab';
import { MalikDashboardTab } from './MalikDashboardTab';
import { MalikKarigarTab } from './MalikKarigarTab';
import { MalikKharchaTab } from './MalikKharchaTab';
import { MalikSettingsModal } from './MalikSettingsModal';
import { MalikStockTab } from './MalikStockTab';
import { IOSInstallHelperBanner, OfflineIndicator, PWAInstallControl } from './PWAUI';

export type MalikTab = 'dashboard' | 'stock' | 'karigar' | 'kharcha' | 'customer';

interface MalikPortalProps {
  lang: Language;
  theme: ThemeMode;
  shopInfo: ShopInfo;
  karigars: Karigar[];
  works: WorkItem[];
  editRequests: EditRequest[];
  advances: KarigarTransaction[];
  payments: KarigarTransaction[];
  expenses: ShopExpense[];
  customers: Customer[];
  customerEntriesMap: Record<string, CustomerEntry[]>;
  notifPermission: NotificationPermission | 'unsupported';
  onToggleLang: () => void;
  onToggleTheme: () => void;
  onRequestNotifications: () => Promise<void>;
  onSignOut: () => Promise<void>;
  onApproveKarigar: (karigar: Karigar, percentage: number) => Promise<void>;
  onRejectKarigar: (karigar: Karigar) => Promise<void>;
  onApproveSpecialShare: (work: WorkItem) => Promise<void>;
  onRejectSpecialShare: (work: WorkItem) => Promise<void>;
  onDeliverWork: (work: WorkItem, deliveredAmount: number) => Promise<'delivered' | 'edit_requested'>;
  onRequestPriceEdit: (work: WorkItem, newAmount: number) => Promise<void>;
  onAddKarigarTxn: (
    kind: 'advance' | 'payment',
    karigarId: string,
    amount: number,
    date: string,
    note: string
  ) => Promise<void>;
  onToggleBlockKarigar: (karigar: Karigar) => Promise<void>;
  onScheduleDeleteKarigar: (karigar: Karigar) => Promise<void>;
  onCancelDeleteKarigar: (karigar: Karigar) => Promise<void>;
  onDeleteImmediateKarigar: (karigar: Karigar) => Promise<void>;
  onAddExpense: (data: {
    title: string;
    amount: number;
    category: string;
    date: string;
    notes: string;
  }) => Promise<void>;
  onDeleteExpense: (id: string) => Promise<void>;
  onAddCustomer: (name: string, phone: string) => Promise<void>;
  onDeleteCustomer: (customerId: string) => Promise<void>;
  onAddCustomerEntry: (
    customerId: string,
    type: CustomerEntryType,
    amount: number,
    date: string,
    note: string
  ) => Promise<void>;
  onDeleteCustomerEntry: (customerId: string, entryId: string) => Promise<void>;
  onSaveShopInfo: (info: { shopName: string; phone: string; location: string }) => Promise<void>;
  onSendBroadcast: (message: string) => Promise<void>;
  onExportEncrypted: (passphrase: string) => Promise<void>;
  onImportEncrypted: (fileText: string, passphrase: string) => Promise<void>;
  onFactoryReset: () => Promise<void>;
}

export const MalikPortal: React.FC<MalikPortalProps> = (props) => {
  const {
    lang,
    theme,
    shopInfo,
    karigars,
    works,
    editRequests,
    advances,
    payments,
    expenses,
    customers,
    customerEntriesMap,
    notifPermission,
    onToggleLang,
    onToggleTheme,
    onRequestNotifications,
    onSignOut,
  } = props;

  const tr = t(lang);
  const [activeTab, setActiveTab] = useState<MalikTab>('dashboard');
  const [settingsOpen, setSettingsOpen] = useState(false);

  const navItems: Array<{ key: MalikTab; label: string; icon: React.ReactNode }> = [
    { key: 'dashboard', label: tr.tabDashboard, icon: <LayoutDashboard className="h-5 w-5" /> },
    { key: 'stock', label: tr.tabStock, icon: <Package className="h-5 w-5" /> },
    { key: 'karigar', label: tr.tabKarigar, icon: <Users className="h-5 w-5" /> },
    { key: 'kharcha', label: tr.tabKharcha, icon: <Receipt className="h-5 w-5" /> },
    { key: 'customer', label: tr.tabCustomer, icon: <BookOpen className="h-5 w-5" /> },
  ];

  return (
    <div className="min-h-screen flex flex-col bg-[#FDFBF7] dark:bg-[#140D0D] text-[#1E1414] dark:text-[#F5EFE6] pb-20 lg:pb-10">
      {/* Top Bar (3-zone on Desktop, Compact on Mobile) */}
      <header className="sticky top-0 z-30 h-14 border-b border-[#D4AF37]/25 bg-[#FDFBF7]/90 dark:bg-[#140D0D]/90 backdrop-blur-md">
        <div className="max-w-7xl mx-auto h-full px-4 sm:px-6 flex items-center justify-between gap-4">
          <span className="font-display text-base sm:text-lg font-bold text-[#8B0000] dark:text-[#F3D97E] whitespace-nowrap truncate">
            {shopInfo.shopName || 'Mashgal Haifat Noor'}
          </span>

          {/* Desktop 5-tab navigation */}
          <nav className="hidden lg:flex items-center gap-6 text-sm font-medium">
            {navItems.map((item) => (
              <button
                key={item.key}
                type="button"
                onClick={() => setActiveTab(item.key)}
                className={`whitespace-nowrap shrink-0 pb-0.5 border-b-2 transition-colors ${
                  activeTab === item.key
                    ? 'border-[#8B0000] dark:border-[#D4AF37] text-[#8B0000] dark:text-[#F3D97E] font-semibold'
                    : 'border-transparent opacity-75 hover:opacity-100'
                }`}
              >
                {item.label}
              </button>
            ))}
          </nav>

          <div className="flex items-center gap-1.5 shrink-0">
            <PWAInstallControl lang={lang} compact />
            {notifPermission === 'default' && (
              <button
                type="button"
                onClick={onRequestNotifications}
                aria-label={tr.enableNotifications}
                className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-xl border border-[#D4AF37]/30"
              >
                <Bell className="h-4 w-4 text-[#D4AF37]" />
              </button>
            )}
            <button
              type="button"
              onClick={() => setSettingsOpen(true)}
              aria-label={tr.tabSettings}
              className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-xl border border-[#D4AF37]/30 hover:bg-black/5 dark:hover:bg-white/5"
            >
              <Settings className="h-4 w-4 text-[#D4AF37]" />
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

      <main className="flex-1 w-full max-w-7xl mx-auto px-4 sm:px-6 py-5">
        <IOSInstallHelperBanner lang={lang} />

        {activeTab === 'dashboard' && (
          <MalikDashboardTab
            lang={lang}
            karigars={karigars}
            works={works}
            advances={advances}
            payments={payments}
            expenses={expenses}
            customerEntriesMap={customerEntriesMap}
            onGoToCustomers={() => setActiveTab('customer')}
            onApproveKarigar={props.onApproveKarigar}
            onRejectKarigar={props.onRejectKarigar}
            onApproveSpecialShare={props.onApproveSpecialShare}
            onRejectSpecialShare={props.onRejectSpecialShare}
          />
        )}

        {activeTab === 'stock' && (
          <MalikStockTab
            lang={lang}
            works={works}
            karigars={karigars}
            editRequests={editRequests}
            onDeliverWork={props.onDeliverWork}
            onRequestPriceEdit={props.onRequestPriceEdit}
          />
        )}

        {activeTab === 'karigar' && (
          <MalikKarigarTab
            lang={lang}
            shopName={shopInfo.shopName || 'Mashgal Haifat Noor'}
            karigars={karigars}
            works={works}
            advances={advances}
            payments={payments}
            onAddKarigarTxn={props.onAddKarigarTxn}
            onToggleBlock={props.onToggleBlockKarigar}
            onScheduleDelete={props.onScheduleDeleteKarigar}
            onCancelDelete={props.onCancelDeleteKarigar}
            onDeleteImmediate={props.onDeleteImmediateKarigar}
          />
        )}

        {activeTab === 'kharcha' && (
          <MalikKharchaTab
            lang={lang}
            expenses={expenses}
            advances={advances}
            payments={payments}
            karigars={karigars}
            onAddExpense={props.onAddExpense}
            onDeleteExpense={props.onDeleteExpense}
          />
        )}

        {activeTab === 'customer' && (
          <MalikCustomerTab
            lang={lang}
            shopName={shopInfo.shopName || 'Mashgal Haifat Noor'}
            customers={customers}
            customerEntriesMap={customerEntriesMap}
            onAddCustomer={props.onAddCustomer}
            onDeleteCustomer={props.onDeleteCustomer}
            onAddEntry={props.onAddCustomerEntry}
            onDeleteEntry={props.onDeleteCustomerEntry}
          />
        )}
      </main>

      {/* Mobile Fixed 5-Tab Bottom Bar */}
      <nav className="lg:hidden fixed bottom-0 left-0 right-0 z-40 h-16 pb-safe border-t border-[#D4AF37]/25 bg-[#FDFBF7]/95 dark:bg-[#140D0D]/95 backdrop-blur-md grid grid-cols-5 items-center">
        {navItems.map((item) => {
          const active = activeTab === item.key;
          return (
            <button
              key={item.key}
              type="button"
              onClick={() => setActiveTab(item.key)}
              className={`flex flex-col items-center justify-center min-h-[48px] gap-0.5 transition-colors ${
                active
                  ? 'text-[#8B0000] dark:text-[#F3D97E] font-semibold'
                  : 'text-[#6F5C5C] dark:text-[#A99696]'
              }`}
            >
              {item.icon}
              <span className="text-[10px] tracking-tight truncate max-w-[68px]">{item.label}</span>
            </button>
          );
        })}
      </nav>

      <MalikSettingsModal
        open={settingsOpen}
        onClose={() => setSettingsOpen(false)}
        lang={lang}
        theme={theme}
        shopInfo={shopInfo}
        onToggleLang={onToggleLang}
        onToggleTheme={onToggleTheme}
        onSaveShopInfo={props.onSaveShopInfo}
        onSendBroadcast={props.onSendBroadcast}
        onExportEncrypted={props.onExportEncrypted}
        onImportEncrypted={props.onImportEncrypted}
        onFactoryReset={props.onFactoryReset}
        onRequestNotifications={onRequestNotifications}
        notifPermission={notifPermission}
      />
    </div>
  );
};
