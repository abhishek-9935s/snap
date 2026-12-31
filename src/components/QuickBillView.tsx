import React, { useEffect, useMemo, useState } from 'react';
import QRCode from 'qrcode';
import {
  Check,
  Copy,
  Minus,
  Plus,
  Printer,
  QrCode,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import {
  buildUpiUri,
  buildWhatsappSummary,
  formatINR,
  timeAgoLabel,
  uid,
} from '../lib/utils';
import type {
  BillLineItem,
  InventoryItem,
  PaymentMode,
  PaymentStatus,
  SavedBill,
  StoreProfile,
} from '../types';

interface QuickBillViewProps {
  profile: StoreProfile;
  inventory: InventoryItem[];
  customerName: string;
  customerPhone: string;
  items: BillLineItem[];
  discount: number;
  paymentMode: PaymentMode;
  paymentStatus: PaymentStatus;
  utrReference: string;
  savedBills: SavedBill[];
  onChangeCustomerName: (v: string) => void;
  onChangeCustomerPhone: (v: string) => void;
  onChangeItems: (items: BillLineItem[]) => void;
  onChangeDiscount: (d: number) => void;
  onChangePaymentMode: (m: PaymentMode) => void;
  onChangePaymentStatus: (s: PaymentStatus) => void;
  onChangeUtrReference: (u: string) => void;
  onFinalizeBill: () => void;
  onClearBill: () => void;
  onCopyToast: (message: string) => void;
  onLoadSavedBill: (bill: SavedBill) => void;
}

export const QuickBillView: React.FC<QuickBillViewProps> = ({
  profile,
  inventory,
  customerName,
  customerPhone,
  items,
  discount,
  paymentMode,
  paymentStatus,
  utrReference,
  savedBills,
  onChangeCustomerName,
  onChangeCustomerPhone,
  onChangeItems,
  onChangeDiscount,
  onChangePaymentMode,
  onChangePaymentStatus,
  onChangeUtrReference,
  onFinalizeBill,
  onClearBill,
  onCopyToast,
  onLoadSavedBill,
}) => {
  const [pickerOpen, setPickerOpen] = useState(false);
  const [pickerQuery, setPickerQuery] = useState('');
  const [qrDataUrl, setQrDataUrl] = useState<string>('');
  const [copied, setCopied] = useState(false);

  const invoiceNo = `INV-${profile.nextInvoiceNum}`;

  const subtotal = useMemo(
    () =>
      items.reduce(
        (sum, item) => sum + (Number(item.quantity) || 0) * (Number(item.rate) || 0),
        0
      ),
    [items]
  );

  const safeDiscount = Math.min(Math.max(0, discount || 0), subtotal);
  const total = Math.max(0, Math.round(subtotal - safeDiscount));
  const upiPayUri = useMemo(
    () => buildUpiUri(profile, total, invoiceNo, customerName),
    [profile, total, invoiceNo, customerName]
  );

  useEffect(() => {
    let active = true;
    if (!upiPayUri) {
      setQrDataUrl('');
      return;
    }
    QRCode.toDataURL(upiPayUri, {
      width: 220,
      margin: 1,
      color: { dark: '#0B1A2A', light: '#FFFFFF' },
    })
      .then((url) => {
        if (active) setQrDataUrl(url);
      })
      .catch(() => {
        if (active) setQrDataUrl('');
      });
    return () => {
      active = false;
    };
  }, [upiPayUri]);

  const pickerResults = useMemo(() => {
    const q = pickerQuery.trim().toLowerCase();
    return inventory.filter((inv) => {
      if (!q) return true;
      return (
        inv.name.toLowerCase().includes(q) ||
        (inv.hindiAlias || '').toLowerCase().includes(q)
      );
    });
  }, [inventory, pickerQuery]);

  const handleAddFromInventory = (inv: InventoryItem) => {
    const existing = items.find((i) => i.inventoryId === inv.id);
    if (existing) {
      onChangeItems(
        items.map((i) =>
          i.id === existing.id ? { ...i, quantity: i.quantity + 1 } : i
        )
      );
    } else {
      onChangeItems([
        ...items,
        {
          id: uid('bl'),
          inventoryId: inv.id,
          name: inv.name,
          quantity: 1,
          unit: inv.unit,
          rate: inv.price,
        },
      ]);
    }
    setPickerOpen(false);
    setPickerQuery('');
  };

  const handleAddCustomItem = () => {
    onChangeItems([
      ...items,
      {
        id: uid('bl'),
        name: 'Loose Grocery Item',
        quantity: 1,
        unit: 'pcs',
        rate: 50,
      },
    ]);
  };

  const updateLine = (id: string, patch: Partial<BillLineItem>) => {
    onChangeItems(items.map((i) => (i.id === id ? { ...i, ...patch } : i)));
  };

  const handleCopyWhatsapp = async () => {
    if (items.length === 0) return;
    const summary = buildWhatsappSummary(
      profile,
      invoiceNo,
      customerName,
      items,
      subtotal,
      safeDiscount,
      total,
      paymentMode
    );
    try {
      await navigator.clipboard.writeText(summary);
      setCopied(true);
      onCopyToast('WhatsApp bill summary copied!');
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      onCopyToast('Could not copy automatically. Select & share instead.');
    }
  };

  return (
    <div className="flex flex-col gap-4 lg:grid lg:grid-cols-12 lg:gap-6 lg:items-start">
      {/* Left: Bill Editor */}
      <div className="flex flex-col gap-4 lg:col-span-7">
        <div className="flex items-center justify-between gap-2">
          <div>
            <h2 className="font-headline text-headline-md text-light-on-surface">
              Quick Bill
            </h2>
            <p className="font-mono text-mono-md text-light-on-surface-variant tabular-nums">
              {invoiceNo} · {profile.storeName}
            </p>
          </div>
          {items.length > 0 && (
            <button
              type="button"
              onClick={onClearBill}
              className="no-print text-label-md font-label text-light-error hover:underline px-2 py-1"
            >
              Clear Bill
            </button>
          )}
        </div>

        {/* Customer Details */}
        <section className="rounded-lg bg-light-surface-container-lowest border border-light-outline-variant p-4 grid grid-cols-1 sm:grid-cols-2 gap-3">
          <label className="flex flex-col gap-1">
            <span className="font-label text-label-sm text-light-on-surface-variant">
              Customer Name
            </span>
            <input
              type="text"
              value={customerName}
              onChange={(e) => onChangeCustomerName(e.target.value)}
              placeholder="Customer name"
              className="min-h-[40px] rounded-md border border-light-outline-variant px-3 text-body-md text-light-on-surface"
            />
          </label>
          <label className="flex flex-col gap-1">
            <span className="font-label text-label-sm text-light-on-surface-variant">
              Mobile (Optional)
            </span>
            <input
              type="tel"
              value={customerPhone}
              onChange={(e) => onChangeCustomerPhone(e.target.value)}
              placeholder="+91 98xxx xxxxx"
              className="min-h-[40px] rounded-md border border-light-outline-variant px-3 text-body-md text-light-on-surface tabular-nums"
            />
          </label>
        </section>

        {/* Line Items */}
        <section className="rounded-lg bg-light-surface-container-lowest border border-light-outline-variant p-4 flex flex-col gap-3">
          <div className="flex items-center justify-between gap-2">
            <h3 className="font-title text-title-md text-light-on-surface">
              Bill Items ({items.length})
            </h3>
            <div className="no-print flex items-center gap-2">
              <button
                type="button"
                onClick={handleAddCustomItem}
                className="min-h-[34px] px-3 rounded-full border border-light-outline-variant font-label text-label-sm text-light-on-surface hover:bg-light-surface-container-low whitespace-nowrap"
              >
                + Custom
              </button>
              <button
                type="button"
                onClick={() => setPickerOpen(true)}
                className="min-h-[34px] px-3 rounded-full bg-light-surface-variant text-light-primary font-label text-label-sm hover:bg-light-primary hover:text-light-on-primary transition-colors whitespace-nowrap"
              >
                + From Stock
              </button>
            </div>
          </div>

          {items.length === 0 ? (
            <div className="py-8 text-center flex flex-col items-center gap-2 border border-dashed border-light-outline-variant rounded-lg">
              <p className="font-title text-title-md text-light-on-surface">
                No items in this bill yet
              </p>
              <p className="font-body text-body-md text-light-on-surface-variant">
                Add items from Inventory or speak a bill in Scan / Speak.
              </p>
              <button
                type="button"
                onClick={() => setPickerOpen(true)}
                className="mt-1 min-h-[40px] px-4 rounded-full bg-light-primary text-light-on-primary font-label text-label-md"
              >
                Add from Stock
              </button>
            </div>
          ) : (
            <div className="divide-y divide-light-outline-variant">
              {items.map((item) => (
                <div
                  key={item.id}
                  className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5"
                >
                  <div className="min-w-0 flex-1 flex flex-col gap-1">
                    <input
                      type="text"
                      value={item.name}
                      onChange={(e) =>
                        updateLine(item.id, { name: e.target.value })
                      }
                      className="font-title text-body-md font-bold text-light-on-surface bg-transparent border-b border-transparent focus:border-light-primary focus:outline-none truncate"
                    />
                    <div className="flex items-center gap-2 text-label-sm text-light-on-surface-variant tabular-nums">
                      <span>Rate ₹</span>
                      <input
                        type="number"
                        min={0}
                        value={item.rate}
                        onChange={(e) =>
                          updateLine(item.id, {
                            rate: Math.max(0, Number(e.target.value) || 0),
                          })
                        }
                        className="w-16 rounded border border-light-outline-variant px-1.5 py-0.5 text-label-sm text-light-on-surface tabular-nums"
                      />
                      <span>/ {item.unit}</span>
                    </div>
                  </div>

                  <div className="flex items-center justify-between sm:justify-end gap-3 shrink-0">
                    <div className="no-print inline-flex items-center gap-1 rounded-full bg-light-surface-container-low border border-light-outline-variant p-0.5">
                      <button
                        type="button"
                        onClick={() =>
                          updateLine(item.id, {
                            quantity: Math.max(1, item.quantity - 1),
                          })
                        }
                        aria-label={`Decrease ${item.name}`}
                        className="w-7 h-7 rounded-full flex items-center justify-center hover:bg-light-surface-container-lowest"
                      >
                        <Minus className="w-3.5 h-3.5" />
                      </button>
                      <span className="min-w-[26px] text-center font-label text-label-md tabular-nums">
                        {item.quantity}
                      </span>
                      <button
                        type="button"
                        onClick={() =>
                          updateLine(item.id, { quantity: item.quantity + 1 })
                        }
                        aria-label={`Increase ${item.name}`}
                        className="w-7 h-7 rounded-full flex items-center justify-center text-light-primary hover:bg-light-surface-container-lowest"
                      >
                        <Plus className="w-3.5 h-3.5" />
                      </button>
                    </div>

                    <span className="min-w-[68px] text-right font-headline text-title-md text-light-on-surface tabular-nums">
                      {formatINR(item.quantity * item.rate)}
                    </span>

                    <button
                      type="button"
                      onClick={() =>
                        onChangeItems(items.filter((i) => i.id !== item.id))
                      }
                      aria-label={`Remove ${item.name}`}
                      className="no-print w-8 h-8 rounded-full flex items-center justify-center text-light-error hover:bg-light-error-container/50"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>

        {/* Recent Bills History */}
        <section className="no-print flex flex-col gap-2">
          <h3 className="font-title text-title-md text-light-on-surface">
            Recent Bills
          </h3>
          {savedBills.length === 0 ? (
            <p className="font-body text-body-md text-light-on-surface-variant">
              Saved customer bills will appear here.
            </p>
          ) : (
            <div className="flex flex-col gap-2">
              {savedBills.map((bill) => (
                <button
                  key={bill.id}
                  type="button"
                  onClick={() => onLoadSavedBill(bill)}
                  className="text-left rounded-md bg-light-surface-container-lowest border border-light-outline-variant p-3 flex items-center justify-between gap-3 hover:bg-light-surface-container-low transition-colors"
                >
                  <div className="min-w-0">
                    <p className="font-title text-body-md font-bold text-light-on-surface truncate">
                      {bill.customerName} · {bill.invoiceNo}
                    </p>
                    <p className="font-body text-label-sm text-light-on-surface-variant tabular-nums">
                      {bill.items.length} items · {bill.paymentMode.toUpperCase()} ·{' '}
                      {bill.paymentStatus || 'PAID'}
                      {bill.utrReference ? ` · UTR ${bill.utrReference}` : ''} ·{' '}
                      {timeAgoLabel(bill.createdAt)}
                    </p>
                  </div>
                  <span className="font-headline text-title-md text-light-on-surface tabular-nums shrink-0">
                    {formatINR(bill.total)}
                  </span>
                </button>
              ))}
            </div>
          )}
        </section>
      </div>

      {/* Right: Summary & UPI QR Card */}
      <div className="flex flex-col gap-4 lg:col-span-5 lg:sticky lg:top-20">
        <section className="rounded-lg bg-light-surface-container-lowest border border-light-outline-variant p-4 flex flex-col gap-4">
          <div className="flex flex-col gap-2">
            <div className="flex items-center justify-between text-body-md text-light-on-surface-variant">
              <span>Subtotal</span>
              <span className="tabular-nums font-bold text-light-on-surface">
                {formatINR(subtotal)}
              </span>
            </div>
            <div className="flex items-center justify-between gap-2 text-body-md text-light-on-surface-variant">
              <span>Discount (₹)</span>
              <input
                type="number"
                min={0}
                max={subtotal}
                value={discount || ''}
                placeholder="0"
                onChange={(e) =>
                  onChangeDiscount(Math.max(0, Number(e.target.value) || 0))
                }
                className="w-24 text-right rounded-md border border-light-outline-variant px-2 py-1 text-body-md text-light-on-surface tabular-nums"
              />
            </div>
            <div className="pt-2 border-t border-light-outline-variant flex items-center justify-between">
              <span className="font-title text-title-md text-light-on-surface">
                Total Payable
              </span>
              <span className="font-headline text-headline-lg text-light-primary tabular-nums">
                {formatINR(total)}
              </span>
            </div>
          </div>

          {/* Payment Mode Selector */}
          <div className="no-print grid grid-cols-4 gap-1 p-1 rounded-xl bg-light-surface-container-low border border-light-outline-variant">
            {(
              [
                { id: 'upi', label: 'UPI QR' },
                { id: 'cash', label: 'Cash' },
                { id: 'bank_transfer', label: 'Bank' },
                { id: 'udhaar', label: 'Udhaar' },
              ] as const
            ).map((mode) => (
              <button
                key={mode.id}
                type="button"
                onClick={() => onChangePaymentMode(mode.id)}
                className={`min-h-[36px] rounded-lg font-label text-label-sm transition-colors ${
                  paymentMode === mode.id
                    ? 'bg-light-surface-container-lowest text-light-primary shadow-xs'
                    : 'text-light-on-surface-variant hover:text-light-on-surface'
                }`}
              >
                {mode.label}
              </button>
            ))}
          </div>

          {/* Payment Status & UTR Reference */}
          <div className="no-print flex flex-col gap-2">
            <div className="grid grid-cols-3 gap-1.5">
              {(['PAID', 'PENDING', 'PARTIAL'] as const).map((status) => (
                <button
                  key={status}
                  type="button"
                  onClick={() => onChangePaymentStatus(status)}
                  className={`min-h-[34px] rounded-full border font-label text-label-sm transition-colors ${
                    paymentStatus === status
                      ? status === 'PAID'
                        ? 'bg-light-success-container text-light-on-success-container border-light-success/40'
                        : 'bg-light-warning-container text-light-on-warning-container border-light-warning/40'
                      : 'bg-light-surface-container-lowest text-light-on-surface-variant border-light-outline-variant'
                  }`}
                >
                  {status === 'PENDING' ? 'Pending' : status === 'PARTIAL' ? 'Partial' : 'Paid'}
                </button>
              ))}
            </div>
            <input
              type="text"
              value={utrReference}
              onChange={(e) => onChangeUtrReference(e.target.value)}
              placeholder="Optional UTR / Reference ID"
              className="min-h-[38px] rounded-lg border border-light-outline-variant px-3 font-mono text-label-sm text-light-on-surface"
            />
          </div>

          {/* Real Scannable UPI QR */}
          {paymentMode === 'upi' && (
            <div className="rounded-xl bg-light-surface-container-low border border-light-outline-variant p-4 flex flex-col items-center gap-2 text-center">
              {profile.upiId.trim() ? (
                <>
                  <div className="w-44 h-44 rounded-lg bg-white p-2 border border-light-outline-variant flex items-center justify-center">
                    {qrDataUrl ? (
                      <img
                        src={qrDataUrl}
                        alt={`UPI QR code to pay ${formatINR(total)} to ${profile.storeName}`}
                        className="w-full h-full object-contain"
                      />
                    ) : (
                      <QrCode className="w-12 h-12 text-light-outline" />
                    )}
                  </div>
                  <p className="font-title text-body-md font-bold text-light-on-surface tabular-nums">
                    Scan to pay {formatINR(total)}
                  </p>
                  <p className="font-mono text-label-sm text-light-on-surface-variant">
                    {profile.upiId}
                  </p>
                  {total > 0 && upiPayUri && (
                    <a
                      href={upiPayUri}
                      className="no-print mt-1 inline-flex items-center justify-center min-h-[36px] px-4 rounded-full bg-light-primary hover:bg-light-primary-container text-light-on-primary font-label text-label-sm transition-colors"
                    >
                      Pay via UPI App
                    </a>
                  )}
                </>
              ) : (
                <div className="py-3 flex flex-col items-center gap-1.5">
                  <QrCode className="w-8 h-8 text-light-outline" />
                  <p className="font-title text-body-md font-bold text-light-on-surface">
                    Add your UPI ID to generate QR
                  </p>
                  <p className="font-body text-label-sm text-light-on-surface-variant">
                    Tap your store header above to configure your UPI ID &amp; bank details.
                  </p>
                </div>
              )}
            </div>
          )}

          {/* Primary Actions */}
          <div className="no-print flex flex-col gap-2">
            <button
              type="button"
              onClick={onFinalizeBill}
              disabled={items.length === 0 || total <= 0}
              className="w-full min-h-[48px] rounded-full bg-light-primary hover:bg-light-primary-container disabled:opacity-40 text-light-on-primary font-label text-label-lg transition-colors"
            >
              Save Bill &amp; Update Stock
            </button>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={handleCopyWhatsapp}
                disabled={items.length === 0}
                className="min-h-[42px] rounded-full border border-light-outline-variant bg-light-surface-container-lowest hover:bg-light-surface-container-low disabled:opacity-40 font-label text-label-md text-light-on-surface flex items-center justify-center gap-1.5"
              >
                {copied ? <Check className="w-4 h-4 text-light-success" /> : <Copy className="w-4 h-4" />}
                <span>{copied ? 'Copied' : 'WhatsApp Copy'}</span>
              </button>
              <button
                type="button"
                onClick={() => window.print()}
                disabled={items.length === 0}
                className="min-h-[42px] rounded-full border border-light-outline-variant bg-light-surface-container-lowest hover:bg-light-surface-container-low disabled:opacity-40 font-label text-label-md text-light-on-surface flex items-center justify-center gap-1.5"
              >
                <Printer className="w-4 h-4" />
                <span>Print Bill</span>
              </button>
            </div>
          </div>
        </section>
      </div>

      {/* Add From Stock Picker Modal */}
      {pickerOpen && (
        <div
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/45 backdrop-blur-xs p-0 sm:p-4"
          role="dialog"
          aria-modal="true"
          onClick={() => setPickerOpen(false)}
        >
          <div
            className="w-full sm:max-w-md rounded-t-3xl sm:rounded-2xl bg-light-surface-container-lowest border border-light-outline-variant p-5 flex flex-col gap-3 max-h-[82vh]"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between gap-2">
              <h3 className="font-headline text-title-lg text-light-on-surface">
                Add Item from Stock
              </h3>
              <button
                type="button"
                onClick={() => setPickerOpen(false)}
                aria-label="Close item picker"
                className="w-9 h-9 rounded-full flex items-center justify-center text-light-on-surface-variant hover:bg-light-surface-container"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="relative">
              <Search className="w-4 h-4 text-light-outline absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="search"
                autoFocus
                value={pickerQuery}
                onChange={(e) => setPickerQuery(e.target.value)}
                placeholder="Search namak, atta, maggi…"
                className="w-full min-h-[42px] rounded-xl border border-light-outline-variant pl-9 pr-3 text-body-md"
              />
            </div>

            <div className="overflow-y-auto flex-1 divide-y divide-light-outline-variant">
              {pickerResults.map((inv) => (
                <button
                  key={inv.id}
                  type="button"
                  onClick={() => handleAddFromInventory(inv)}
                  className="w-full text-left py-2.5 px-1 flex items-center justify-between gap-2 hover:bg-light-surface-container-low rounded-md"
                >
                  <div className="min-w-0">
                    <p className="font-title text-body-md font-bold text-light-on-surface truncate">
                      {inv.name}
                    </p>
                    <p className="font-body text-label-sm text-light-on-surface-variant tabular-nums">
                      {inv.stock} {inv.unit} in stock
                    </p>
                  </div>
                  <span className="font-headline text-title-md text-light-primary tabular-nums shrink-0">
                    {formatINR(inv.price)}
                  </span>
                </button>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
