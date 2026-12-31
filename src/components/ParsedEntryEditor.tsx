import React, { useState } from 'react';
import { Plus, Trash2, X } from 'lucide-react';
import { formatINR, uid } from '../lib/utils';
import type { BillLineItem, ParsedEntry, ParsedStockUpdate } from '../types';

interface ParsedEntryEditorProps {
  entry: ParsedEntry | null;
  onClose: () => void;
  onSave: (updated: ParsedEntry) => void;
}

export const ParsedEntryEditor: React.FC<ParsedEntryEditorProps> = ({
  entry,
  onClose,
  onSave,
}) => {
  const [stockUpdates, setStockUpdates] = useState<ParsedStockUpdate[]>(
    entry?.stockUpdates ?? []
  );
  const [hasBill, setHasBill] = useState(Boolean(entry?.billDraft));
  const [customerName, setCustomerName] = useState(
    entry?.billDraft?.customerName || ''
  );
  const [billItems, setBillItems] = useState<BillLineItem[]>(
    entry?.billDraft?.items ?? []
  );

  if (!entry) return null;

  const updateStockField = (
    id: string,
    patch: Partial<ParsedStockUpdate>
  ) => {
    setStockUpdates((prev) =>
      prev.map((item) => (item.id === id ? { ...item, ...patch } : item))
    );
  };

  const updateBillField = (id: string, patch: Partial<BillLineItem>) => {
    setBillItems((prev) =>
      prev.map((item) => (item.id === id ? { ...item, ...patch } : item))
    );
  };

  const computedBillTotal = billItems.reduce(
    (sum, item) => sum + (Number(item.quantity) || 0) * (Number(item.rate) || 0),
    0
  );

  const handleSave = () => {
    const cleanedStock = stockUpdates.filter((s) => s.name.trim());
    const cleanedBillItems = billItems.filter((b) => b.name.trim());
    onSave({
      ...entry,
      stockUpdates: cleanedStock,
      billDraft:
        hasBill && cleanedBillItems.length > 0
          ? {
              customerName: customerName.trim() || 'Cash Customer',
              items: cleanedBillItems,
              total: Math.round(
                cleanedBillItems.reduce((sum, i) => sum + i.quantity * i.rate, 0)
              ),
            }
          : undefined,
    });
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/45 backdrop-blur-xs p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="edit-parsed-title"
      onClick={onClose}
    >
      <div
        className="w-full sm:max-w-xl rounded-t-3xl sm:rounded-2xl bg-light-surface-container-lowest border border-light-outline-variant p-5 flex flex-col gap-4 max-h-[90vh] overflow-y-auto"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-3">
          <div>
            <h2
              id="edit-parsed-title"
              className="font-headline text-headline-md text-light-on-surface"
            >
              Edit Parsed Entry
            </h2>
            <p className="font-body text-body-md text-light-on-surface-variant">
              Adjust quantities, rates, or customer details before confirming.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close editor"
            className="w-10 h-10 rounded-full flex items-center justify-center text-light-on-surface-variant hover:bg-light-surface-container"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Stock Updates section */}
        <section className="flex flex-col gap-2.5">
          <div className="flex items-center justify-between">
            <h3 className="font-title text-title-md text-light-on-surface">
              Stock Updates ({stockUpdates.length})
            </h3>
            <button
              type="button"
              onClick={() =>
                setStockUpdates((prev) => [
                  ...prev,
                  {
                    id: uid('su'),
                    name: '',
                    quantityDelta: 1,
                    unit: 'pkt',
                    rate: 0,
                    category: 'Staples',
                  },
                ])
              }
              className="inline-flex items-center gap-1 text-label-md font-label text-light-primary hover:underline"
            >
              <Plus className="w-4 h-4" /> Add Line
            </button>
          </div>

          {stockUpdates.length === 0 ? (
            <p className="text-body-md text-light-on-surface-variant py-2">
              No stock updates in this entry.
            </p>
          ) : (
            <div className="flex flex-col gap-2">
              {stockUpdates.map((item) => (
                <div
                  key={item.id}
                  className="rounded-lg border border-light-outline-variant bg-light-surface-container-low p-3 grid grid-cols-12 gap-2 items-center"
                >
                  <input
                    type="text"
                    value={item.name}
                    placeholder="Item name"
                    onChange={(e) => updateStockField(item.id, { name: e.target.value })}
                    className="col-span-12 sm:col-span-5 rounded-md border border-light-outline-variant bg-light-surface-container-lowest px-2.5 py-1.5 text-body-md text-light-on-surface"
                  />
                  <input
                    type="number"
                    value={item.quantityDelta}
                    onChange={(e) =>
                      updateStockField(item.id, {
                        quantityDelta: Number(e.target.value) || 0,
                      })
                    }
                    aria-label="Quantity"
                    className="col-span-4 sm:col-span-2 rounded-md border border-light-outline-variant bg-light-surface-container-lowest px-2.5 py-1.5 text-body-md text-light-on-surface tabular-nums"
                  />
                  <input
                    type="text"
                    value={item.unit}
                    onChange={(e) => updateStockField(item.id, { unit: e.target.value })}
                    aria-label="Unit"
                    className="col-span-3 sm:col-span-2 rounded-md border border-light-outline-variant bg-light-surface-container-lowest px-2.5 py-1.5 text-body-md text-light-on-surface"
                  />
                  <input
                    type="number"
                    min={0}
                    value={item.rate}
                    onChange={(e) =>
                      updateStockField(item.id, { rate: Math.max(0, Number(e.target.value) || 0) })
                    }
                    aria-label="Rate in rupees"
                    className="col-span-3 sm:col-span-2 rounded-md border border-light-outline-variant bg-light-surface-container-lowest px-2.5 py-1.5 text-body-md text-light-on-surface tabular-nums"
                  />
                  <button
                    type="button"
                    onClick={() =>
                      setStockUpdates((prev) => prev.filter((s) => s.id !== item.id))
                    }
                    aria-label="Remove stock line"
                    className="col-span-2 sm:col-span-1 h-9 rounded-md flex items-center justify-center text-light-error hover:bg-light-error-container/50"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              ))}
            </div>
          )}
        </section>

        {/* Bill Draft section */}
        <section className="pt-3 border-t border-light-outline-variant flex flex-col gap-2.5">
          <div className="flex items-center justify-between">
            <label className="inline-flex items-center gap-2 font-title text-title-md text-light-on-surface">
              <input
                type="checkbox"
                checked={hasBill}
                onChange={(e) => setHasBill(e.target.checked)}
                className="w-4 h-4 rounded accent-light-primary"
              />
              Include Customer Bill Draft
            </label>
            {hasBill && (
              <span className="font-headline text-title-md text-light-primary tabular-nums">
                {formatINR(computedBillTotal)}
              </span>
            )}
          </div>

          {hasBill && (
            <div className="flex flex-col gap-2">
              <div className="flex items-center gap-2">
                <input
                  type="text"
                  value={customerName}
                  onChange={(e) => setCustomerName(e.target.value)}
                  placeholder="Customer name"
                  className="flex-1 rounded-md border border-light-outline-variant bg-light-surface-container-lowest px-3 py-2 text-body-md text-light-on-surface"
                />
                <button
                  type="button"
                  onClick={() =>
                    setBillItems((prev) => [
                      ...prev,
                      {
                        id: uid('bl'),
                        name: '',
                        quantity: 1,
                        unit: 'pkt',
                        rate: 0,
                      },
                    ])
                  }
                  className="inline-flex items-center gap-1 px-3 py-2 rounded-md border border-light-outline-variant text-label-md font-label text-light-primary hover:bg-light-surface-container-low whitespace-nowrap"
                >
                  <Plus className="w-4 h-4" /> Add Item
                </button>
              </div>

              {billItems.map((item) => (
                <div
                  key={item.id}
                  className="rounded-lg border border-light-outline-variant bg-light-surface-container-low p-3 grid grid-cols-12 gap-2 items-center"
                >
                  <input
                    type="text"
                    value={item.name}
                    placeholder="Item name"
                    onChange={(e) => updateBillField(item.id, { name: e.target.value })}
                    className="col-span-12 sm:col-span-6 rounded-md border border-light-outline-variant bg-light-surface-container-lowest px-2.5 py-1.5 text-body-md text-light-on-surface"
                  />
                  <input
                    type="number"
                    min={1}
                    value={item.quantity}
                    onChange={(e) =>
                      updateBillField(item.id, {
                        quantity: Math.max(1, Number(e.target.value) || 1),
                      })
                    }
                    className="col-span-4 sm:col-span-2 rounded-md border border-light-outline-variant bg-light-surface-container-lowest px-2.5 py-1.5 text-body-md text-light-on-surface tabular-nums"
                  />
                  <input
                    type="number"
                    min={0}
                    value={item.rate}
                    onChange={(e) =>
                      updateBillField(item.id, {
                        rate: Math.max(0, Number(e.target.value) || 0),
                      })
                    }
                    className="col-span-6 sm:col-span-3 rounded-md border border-light-outline-variant bg-light-surface-container-lowest px-2.5 py-1.5 text-body-md text-light-on-surface tabular-nums"
                  />
                  <button
                    type="button"
                    onClick={() =>
                      setBillItems((prev) => prev.filter((b) => b.id !== item.id))
                    }
                    aria-label="Remove bill line"
                    className="col-span-2 sm:col-span-1 h-9 rounded-md flex items-center justify-center text-light-error hover:bg-light-error-container/50"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              ))}
            </div>
          )}
        </section>

        <div className="pt-3 border-t border-light-outline-variant flex items-center justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            className="min-h-[44px] px-4 rounded-full border border-light-outline-variant bg-light-surface-container-lowest hover:bg-light-surface-container font-label text-label-md text-light-on-surface"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={handleSave}
            className="min-h-[44px] px-5 rounded-full bg-light-primary hover:bg-light-primary-container font-label text-label-md text-light-on-primary"
          >
            Save Changes
          </button>
        </div>
      </div>
    </div>
  );
};
