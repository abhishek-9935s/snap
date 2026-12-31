import { useEffect, useMemo, useState } from 'react';
import {
  Camera,
  CheckCircle2,
  Package,
  ReceiptText,
  Store,
} from 'lucide-react';
import {
  EMPTY_ENTRIES,
  EMPTY_INVENTORY,
  EMPTY_PARSED_ENTRY,
  EMPTY_SAVED_BILLS,
  EMPTY_STORE_PROFILE,
  LOGO_URL,
} from './data/seedData';
import {
  clearAppStorage,
  formatINR,
  loadFromStorage,
  saveToStorage,
  uid,
} from './lib/utils';
import type {
  ActiveTab,
  BillLineItem,
  EntryLog,
  InventoryItem,
  ParsedEntry,
  PaymentMode,
  PaymentStatus,
  SavedBill,
  StoreProfile,
} from './types';
import { ScanSpeakView } from './components/ScanSpeakView';
import { InventoryView } from './components/InventoryView';
import { QuickBillView } from './components/QuickBillView';
import { SnapBillSheet } from './components/SnapBillSheet';
import { VoiceCaptureSheet } from './components/VoiceCaptureSheet';
import { StoreSettingsModal } from './components/StoreSettingsModal';
import { PWAInstallButton } from './components/PWAInstallButton';
import { OfflineIndicator } from './components/OfflineIndicator';

export default function App() {
  const [activeTab, setActiveTab] = useState<ActiveTab>('scan');
  const [profile, setProfile] = useState<StoreProfile>(() =>
    loadFromStorage('profile', EMPTY_STORE_PROFILE)
  );
  const [inventory, setInventory] = useState<InventoryItem[]>(() =>
    loadFromStorage('inventory', EMPTY_INVENTORY)
  );
  const [parsedEntry, setParsedEntry] = useState<ParsedEntry | null>(() =>
    loadFromStorage('parsed', EMPTY_PARSED_ENTRY)
  );
  const [entries, setEntries] = useState<EntryLog[]>(() =>
    loadFromStorage('entries', EMPTY_ENTRIES)
  );
  const [savedBills, setSavedBills] = useState<SavedBill[]>(() =>
    loadFromStorage('bills', EMPTY_SAVED_BILLS)
  );

  // Active Quick Bill draft — starts completely empty
  const [billCustomerName, setBillCustomerName] = useState('');
  const [billCustomerPhone, setBillCustomerPhone] = useState('');
  const [billItems, setBillItems] = useState<BillLineItem[]>([]);
  const [billDiscount, setBillDiscount] = useState(0);
  const [billPaymentMode, setBillPaymentMode] = useState<PaymentMode>('upi');
  const [billPaymentStatus, setBillPaymentStatus] = useState<PaymentStatus>('PENDING');
  const [billUtrRef, setBillUtrRef] = useState('');

  // Modals / Sheets
  const [snapOpen, setSnapOpen] = useState(false);
  const [voiceOpen, setVoiceOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [logoError, setLogoError] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  useEffect(() => saveToStorage('profile', profile), [profile]);
  useEffect(() => saveToStorage('inventory', inventory), [inventory]);
  useEffect(() => saveToStorage('parsed', parsedEntry), [parsedEntry]);
  useEffect(() => saveToStorage('entries', entries), [entries]);
  useEffect(() => saveToStorage('bills', savedBills), [savedBills]);

  const lowStockCount = useMemo(
    () => inventory.filter((i) => i.stock <= i.lowStockThreshold).length,
    [inventory]
  );

  const showToast = (message: string) => {
    setToast(message);
    window.setTimeout(() => {
      setToast((current) => (current === message ? null : current));
    }, 2800);
  };

  const handleParsedResult = (entry: ParsedEntry) => {
    setParsedEntry(entry);
    setProfile((prev) => ({
      ...prev,
      freeQuotaRemaining: Math.max(0, prev.freeQuotaRemaining - 1),
    }));
    showToast(
      entry.source === 'parcha'
        ? 'Bill photo parsed! Review & confirm below.'
        : 'Voice entry parsed! Review & confirm below.'
    );
  };

  const handleConfirmParsed = (entry: ParsedEntry, openBillAfter: boolean) => {
    if (entry.stockUpdates.length > 0) {
      setInventory((prev) => {
        const next = [...prev];
        for (const update of entry.stockUpdates) {
          const idx = update.matchedInventoryId
            ? next.findIndex((i) => i.id === update.matchedInventoryId)
            : next.findIndex(
                (i) => i.name.toLowerCase() === update.name.toLowerCase()
              );
          if (idx >= 0) {
            const current = next[idx];
            next[idx] = {
              ...current,
              stock: Math.max(0, current.stock + update.quantityDelta),
              price: update.rate > 0 ? update.rate : current.price,
              updatedAt: Date.now(),
            };
          } else {
            next.unshift({
              id: uid('inv'),
              name: update.name,
              category: update.category,
              unit: update.unit,
              price: update.rate,
              stock: Math.max(0, update.quantityDelta),
              lowStockThreshold: 5,
              updatedAt: Date.now(),
            });
          }
        }
        return next;
      });
    }

    const stockValue = entry.stockUpdates.reduce(
      (sum, u) => sum + Math.max(0, u.quantityDelta) * u.rate,
      0
    );
    const title =
      entry.source === 'parcha'
        ? `${entry.supplierName || 'Supplier'} Bill`
        : entry.stockUpdates[0]
        ? `${entry.stockUpdates[0].name} (${
            entry.stockUpdates[0].quantityDelta >= 0 ? '+' : ''
          }${entry.stockUpdates[0].quantityDelta})`
        : entry.billDraft
        ? `Bill for ${entry.billDraft.customerName}`
        : 'Voice Entry';

    const logItem: EntryLog = {
      id: uid('entry'),
      type: entry.source,
      title,
      subtitle:
        entry.source === 'parcha'
          ? `${entry.stockUpdates.length} items added`
          : entry.billDraft
          ? 'Voice stock & bill'
          : 'Voice entry',
      createdAt: Date.now(),
      amountLabel:
        entry.source === 'parcha' && stockValue > 0
          ? formatINR(stockValue)
          : entry.billDraft
          ? formatINR(entry.billDraft.total)
          : undefined,
      statusLabel:
        entry.source === 'voice' && !entry.billDraft ? 'Updated' : undefined,
      items: [
        ...entry.stockUpdates.map((u) => ({
          name: u.name,
          detail: `${u.quantityDelta >= 0 ? '+' : ''}${u.quantityDelta} ${u.unit} · Rate ${formatINR(
            u.rate
          )}`,
          amount: Math.max(0, u.quantityDelta) * u.rate,
        })),
        ...(entry.billDraft
          ? [
              {
                name: `Bill draft: ${entry.billDraft.customerName}`,
                detail: `${entry.billDraft.items.length} items ready`,
                amount: entry.billDraft.total,
              },
            ]
          : []),
      ],
    };

    setEntries((prev) => [logItem, ...prev]);
    setParsedEntry({ ...entry, status: 'confirmed' });

    if (entry.billDraft && openBillAfter) {
      setBillCustomerName(entry.billDraft.customerName);
      setBillCustomerPhone('');
      setBillItems(entry.billDraft.items);
      setBillDiscount(0);
      setBillPaymentMode('upi');
      setBillPaymentStatus('PENDING');
      setActiveTab('bill');
      showToast(`Stock updated & bill opened for ${entry.billDraft.customerName}.`);
    } else {
      showToast('Stock updated & logged to Today’s Entries.');
    }
  };

  const handleAdjustStock = (id: string, delta: number) => {
    setInventory((prev) =>
      prev.map((item) =>
        item.id === id
          ? {
              ...item,
              stock: Math.max(0, item.stock + delta),
              updatedAt: Date.now(),
            }
          : item
      )
    );
  };

  const handleSaveInventoryItem = (item: InventoryItem, isNew: boolean) => {
    setInventory((prev) =>
      isNew
        ? [item, ...prev]
        : prev.map((existing) => (existing.id === item.id ? item : existing))
    );
    showToast(isNew ? `${item.name} added to inventory.` : `${item.name} updated.`);
  };

  const handleDeleteInventoryItem = (id: string) => {
    setInventory((prev) => prev.filter((item) => item.id !== id));
    showToast('Item removed from inventory.');
  };

  const handleFinalizeBill = () => {
    if (billItems.length === 0) return;
    const subtotal = billItems.reduce(
      (sum, item) => sum + item.quantity * item.rate,
      0
    );
    const safeDiscount = Math.min(Math.max(0, billDiscount), subtotal);
    const total = Math.max(0, Math.round(subtotal - safeDiscount));
    const invoiceNo = `INV-${profile.nextInvoiceNum}`;

    const newBill: SavedBill = {
      id: uid('bill'),
      invoiceNo,
      customerName: billCustomerName.trim() || 'Customer',
      customerPhone: billCustomerPhone.trim() || undefined,
      items: billItems,
      subtotal,
      discount: safeDiscount,
      total,
      paymentMode: billPaymentMode,
      paymentStatus: billPaymentMode === 'udhaar' ? 'PENDING' : billPaymentStatus,
      utrReference: billUtrRef.trim() || undefined,
      createdAt: Date.now(),
    };

    setInventory((prev) =>
      prev.map((inv) => {
        const sold = billItems
          .filter((b) => b.inventoryId === inv.id)
          .reduce((sum, b) => sum + b.quantity, 0);
        if (sold <= 0) return inv;
        return {
          ...inv,
          stock: Math.max(0, inv.stock - sold),
          updatedAt: Date.now(),
        };
      })
    );

    setSavedBills((prev) => [newBill, ...prev]);
    setEntries((prev) => [
      {
        id: uid('entry'),
        type: 'bill',
        title: `Bill for ${newBill.customerName}`,
        subtitle: `${newBill.invoiceNo} · ${newBill.paymentMode.toUpperCase()}`,
        createdAt: Date.now(),
        amountLabel: formatINR(newBill.total),
        items: newBill.items.map((i) => ({
          name: i.name,
          detail: `${i.quantity} ${i.unit} × ${formatINR(i.rate)}`,
          amount: i.quantity * i.rate,
        })),
      },
      ...prev,
    ]);
    setProfile((prev) => ({
      ...prev,
      nextInvoiceNum: prev.nextInvoiceNum + 1,
    }));
    showToast(`${invoiceNo} saved (${formatINR(total)}) & stock updated.`);
  };

  const handleLoadSavedBill = (bill: SavedBill) => {
    setBillCustomerName(bill.customerName);
    setBillCustomerPhone(bill.customerPhone || '');
    setBillItems(bill.items);
    setBillDiscount(bill.discount);
    setBillPaymentMode(bill.paymentMode);
    setBillPaymentStatus(bill.paymentStatus || 'PAID');
    setBillUtrRef(bill.utrReference || '');
    showToast(`Loaded ${bill.invoiceNo} into Quick Bill.`);
  };

  const handleClearAllData = () => {
    clearAppStorage();
    setProfile(EMPTY_STORE_PROFILE);
    setInventory(EMPTY_INVENTORY);
    setParsedEntry(EMPTY_PARSED_ENTRY);
    setEntries(EMPTY_ENTRIES);
    setSavedBills(EMPTY_SAVED_BILLS);
    setBillCustomerName('');
    setBillCustomerPhone('');
    setBillItems([]);
    setBillDiscount(0);
    setBillPaymentMode('upi');
    setBillPaymentStatus('PENDING');
    setBillUtrRef('');
    showToast('All local store data cleared.');
  };

  const navItems: {
    id: ActiveTab;
    label: string;
    icon: typeof Camera;
    badge?: number;
  }[] = [
    { id: 'scan', label: 'Scan / Speak', icon: Camera },
    {
      id: 'inventory',
      label: 'Inventory',
      icon: Package,
      badge: lowStockCount > 0 ? lowStockCount : undefined,
    },
    { id: 'bill', label: 'Quick Bill', icon: ReceiptText },
  ];

  const subtitleText = profile.city
    ? `Offline Ready · ${profile.city}`
    : 'Offline Ready · Tap to set up';

  return (
    <div className="min-h-screen bg-light-surface text-light-on-surface flex flex-col">
      {/* Sticky Top Header */}
      <header className="no-print sticky top-0 z-30 bg-light-surface/95 backdrop-blur-sm border-b border-light-outline-variant">
        <div className="w-full max-w-6xl mx-auto px-4 lg:px-6 h-14 flex items-center justify-between gap-3">
          <button
            type="button"
            onClick={() => setSettingsOpen(true)}
            className="flex items-center gap-3 min-w-0 text-left group"
            aria-label="Open store profile settings"
          >
            <div className="w-9 h-9 rounded-md bg-light-surface-container-lowest border border-light-outline-variant overflow-hidden flex items-center justify-center shrink-0">
              {logoError ? (
                <Store className="w-5 h-5 text-light-primary" />
              ) : (
                <img
                  src={LOGO_URL}
                  alt="SnapCatalog logo"
                  onError={() => setLogoError(true)}
                  className="w-8 h-8 object-contain"
                />
              )}
            </div>
            <div className="min-w-0">
              <h1 className="font-headline text-title-md text-light-on-surface leading-tight truncate group-hover:text-light-primary transition-colors">
                {profile.storeName}
              </h1>
              <div className="flex items-center gap-1.5">
                <span
                  role="status"
                  aria-label="Offline cache ready"
                  className="inline-block w-2 h-2 rounded-full bg-light-success shrink-0"
                />
                <span className="font-body text-label-sm text-light-on-surface-variant truncate">
                  {subtitleText}
                </span>
              </div>
            </div>
          </button>

          {/* Desktop Navigation inside header */}
          <nav
            aria-label="Primary desktop navigation"
            className="hidden lg:flex items-center gap-1.5 p-1 rounded-full bg-light-surface-container-low border border-light-outline-variant"
          >
            {navItems.map((item) => {
              const Icon = item.icon;
              const active = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActiveTab(item.id)}
                  aria-current={active ? 'page' : undefined}
                  className={`relative min-h-[36px] px-4 rounded-full font-label text-label-md inline-flex items-center gap-2 transition-colors whitespace-nowrap ${
                    active
                      ? 'bg-light-surface-container-lowest text-light-primary shadow-xs'
                      : 'text-light-on-surface-variant hover:text-light-on-surface'
                  }`}
                >
                  <Icon className="w-4 h-4" aria-hidden="true" />
                  <span>{item.label}</span>
                  {item.badge !== undefined && (
                    <span className="inline-flex items-center justify-center min-w-[18px] h-[18px] px-1 rounded-full bg-light-error text-light-on-error font-label text-label-sm tabular-nums">
                      {item.badge}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>

          <div className="flex items-center gap-2 shrink-0">
            <PWAInstallButton />
            <div className="inline-flex items-center px-2.5 py-1 rounded-full bg-light-surface-container-lowest border border-light-outline-variant shrink-0">
              <span className="font-label text-label-sm text-light-on-surface tabular-nums whitespace-nowrap">
                {profile.freeQuotaRemaining}/{profile.freeQuotaLimit} Free
              </span>
            </div>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 w-full max-w-6xl mx-auto px-4 lg:px-6 pt-4 pb-24 lg:pb-10">
        {activeTab === 'scan' && (
          <ScanSpeakView
            inventory={inventory}
            parsedEntry={parsedEntry}
            entries={entries}
            onOpenSnapBill={() => setSnapOpen(true)}
            onOpenVoice={() => setVoiceOpen(true)}
            onUpdateParsed={(next) => {
              setParsedEntry(next);
              showToast('Parsed entry updated.');
            }}
            onConfirmParsed={handleConfirmParsed}
            onNavigateInventory={() => setActiveTab('inventory')}
          />
        )}

        {activeTab === 'inventory' && (
          <InventoryView
            inventory={inventory}
            onAdjustStock={handleAdjustStock}
            onSaveItem={handleSaveInventoryItem}
            onDeleteItem={handleDeleteInventoryItem}
          />
        )}

        {activeTab === 'bill' && (
          <QuickBillView
            profile={profile}
            inventory={inventory}
            customerName={billCustomerName}
            customerPhone={billCustomerPhone}
            items={billItems}
            discount={billDiscount}
            paymentMode={billPaymentMode}
            paymentStatus={billPaymentStatus}
            utrReference={billUtrRef}
            savedBills={savedBills}
            onChangeCustomerName={setBillCustomerName}
            onChangeCustomerPhone={setBillCustomerPhone}
            onChangeItems={setBillItems}
            onChangeDiscount={setBillDiscount}
            onChangePaymentMode={setBillPaymentMode}
            onChangePaymentStatus={setBillPaymentStatus}
            onChangeUtrReference={setBillUtrRef}
            onFinalizeBill={handleFinalizeBill}
            onClearBill={() => {
              setBillItems([]);
              setBillDiscount(0);
              setBillCustomerName('');
              setBillCustomerPhone('');
              setBillPaymentStatus('PENDING');
              setBillUtrRef('');
            }}
            onCopyToast={showToast}
            onLoadSavedBill={handleLoadSavedBill}
          />
        )}
      </main>

      {/* Mobile Bottom Navigation */}
      <nav
        aria-label="Primary mobile navigation"
        className="no-print lg:hidden fixed bottom-0 inset-x-0 z-30 bg-light-surface-container-lowest/95 backdrop-blur-sm border-t border-light-outline-variant px-3 pt-1.5 pb-safe"
      >
        <div className="max-w-md mx-auto grid grid-cols-3 gap-1.5">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveTab(item.id)}
                aria-current={active ? 'page' : undefined}
                className={`relative min-h-[48px] flex flex-col items-center justify-center gap-0.5 py-1 rounded-md transition-colors ${
                  active
                    ? 'bg-light-surface-variant text-light-primary'
                    : 'text-light-on-surface-variant hover:bg-light-surface-container-low'
                }`}
              >
                <div className="relative inline-flex">
                  <Icon className="w-5 h-5" aria-hidden="true" />
                  {item.badge !== undefined && (
                    <span
                      aria-label={`${item.badge} low stock items`}
                      className="absolute -top-1.5 -right-2.5 inline-flex items-center justify-center min-w-[16px] h-[16px] px-1 rounded-full bg-light-error text-light-on-error font-label text-[10px] leading-none tabular-nums"
                    >
                      {item.badge}
                    </span>
                  )}
                </div>
                <span className="font-label text-label-sm leading-tight whitespace-nowrap">
                  {item.label}
                </span>
              </button>
            );
          })}
        </div>
      </nav>

      {/* Capture Modals */}
      <SnapBillSheet
        open={snapOpen}
        onClose={() => setSnapOpen(false)}
        inventory={inventory}
        onParsed={handleParsedResult}
      />

      <VoiceCaptureSheet
        open={voiceOpen}
        onClose={() => setVoiceOpen(false)}
        inventory={inventory}
        onParsed={handleParsedResult}
      />

      <StoreSettingsModal
        open={settingsOpen}
        profile={profile}
        onClose={() => setSettingsOpen(false)}
        onSave={(next) => {
          setProfile(next);
          showToast('Store profile updated.');
        }}
        onResetDemo={handleClearAllData}
      />

      <OfflineIndicator />

      {/* Toast Feedback */}
      {toast && (
        <div
          role="status"
          aria-live="polite"
          className="no-print fixed bottom-20 lg:bottom-6 left-1/2 -translate-x-1/2 z-50 px-4 py-2.5 rounded-full bg-light-inverse-surface text-light-inverse-on-surface font-label text-label-md inline-flex items-center gap-2 shadow-md max-w-[90vw]"
        >
          <CheckCircle2 className="w-4 h-4 text-dark-primary shrink-0" />
          <span className="truncate">{toast}</span>
        </div>
      )}
    </div>
  );
}
