import React, { useState } from 'react';
import {
  AudioLines,
  Camera,
  CheckCircle2,
  ChevronRight,
  Mic,
  Receipt,
  Sparkles,
  Volume2,
  X,
} from 'lucide-react';
import { formatINR, speakHindiConfirmation, timeAgoLabel } from '../lib/utils';
import type { EntryLog, InventoryItem, ParsedEntry } from '../types';
import { ParsedEntryEditor } from './ParsedEntryEditor';

interface ScanSpeakViewProps {
  inventory: InventoryItem[];
  parsedEntry: ParsedEntry | null;
  entries: EntryLog[];
  onOpenSnapBill: () => void;
  onOpenVoice: () => void;
  onUpdateParsed: (entry: ParsedEntry) => void;
  onConfirmParsed: (entry: ParsedEntry, openBillAfter: boolean) => void;
  onNavigateInventory: () => void;
}

export const ScanSpeakView: React.FC<ScanSpeakViewProps> = ({
  inventory,
  parsedEntry,
  entries,
  onOpenSnapBill,
  onOpenVoice,
  onUpdateParsed,
  onConfirmParsed,
  onNavigateInventory,
}) => {
  const [editing, setEditing] = useState(false);
  const [selectedLog, setSelectedLog] = useState<EntryLog | null>(null);

  const lowStockItems = inventory.filter((item) => item.stock <= item.lowStockThreshold);

  const getPreviousStock = (itemId?: string, fallback?: number) => {
    if (itemId) {
      const found = inventory.find((inv) => inv.id === itemId);
      if (found) return found.stock;
    }
    return fallback;
  };

  const handleSpeakSummary = () => {
    if (!parsedEntry) return;
    const stockPart = parsedEntry.stockUpdates
      .map((u) => `${u.quantityDelta} ${u.unit} ${u.name}`)
      .join(', ');
    const billPart = parsedEntry.billDraft
      ? `Aur ${parsedEntry.billDraft.customerName} ka ${formatINR(
          parsedEntry.billDraft.total
        )} ka bill ready hai.`
      : '';
    const msg = `${stockPart ? `${stockPart} add karne ke liye ready hai. ` : ''}${billPart}`;
    speakHindiConfirmation(msg || 'Entry ready hai.');
  };

  return (
    <div className="flex flex-col gap-4 lg:grid lg:grid-cols-12 lg:gap-6 lg:items-start">
      {/* Primary Capture & AI Structuring Column */}
      <div className="flex flex-col gap-4 lg:col-span-7">
        {/* Section Title */}
        <div className="flex items-baseline justify-between gap-2">
          <h2 className="font-headline text-headline-md text-light-on-surface">
            Voice &amp; Bill Scan
          </h2>
          <span className="font-label text-label-sm text-light-on-surface-variant shrink-0">
            Hinglish + Hindi
          </span>
        </div>

        {/* Dual Capture Hero Grid — matches Stitch exactly */}
        <section
          className="grid grid-cols-2 gap-3 items-stretch"
          aria-label="Capture methods"
        >
          <button
            type="button"
            onClick={onOpenSnapBill}
            className="h-full min-h-[148px] text-left rounded-lg bg-light-surface-container-lowest border border-light-outline-variant p-4 flex flex-col justify-between gap-3 transition-colors duration-150 hover:bg-light-surface-container-low focus-visible:outline-2 focus-visible:outline-light-primary active:scale-[0.99]"
          >
            <div className="w-11 h-11 rounded-full bg-light-surface-variant text-light-primary flex items-center justify-center">
              <Camera className="w-6 h-6" aria-hidden="true" />
            </div>
            <div className="flex flex-col gap-1">
              <h3 className="font-title text-title-md text-light-on-surface">
                Snap Bill
              </h3>
              <p className="font-body text-body-md text-light-on-surface-variant text-pretty">
                Photo of handwritten kaccha parcha
              </p>
            </div>
          </button>

          <button
            type="button"
            onClick={onOpenVoice}
            className="h-full min-h-[148px] text-left rounded-lg bg-light-primary text-light-on-primary p-4 flex flex-col justify-between gap-3 transition-colors duration-150 hover:bg-light-primary-container focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-light-primary active:scale-[0.99]"
          >
            <div className="w-11 h-11 rounded-full bg-light-primary-container text-light-on-primary flex items-center justify-center">
              <Mic className="w-6 h-6" aria-hidden="true" />
            </div>
            <div className="flex flex-col gap-1">
              <h3 className="font-title text-title-md text-light-on-primary">
                Hold to Speak
              </h3>
              <p className="font-body text-body-md text-light-on-primary/95 text-pretty">
                Add stock or make a bill in Hinglish
              </p>
            </div>
          </button>
        </section>

        {/* Live AI Structuring Preview Card */}
        {parsedEntry ? (
          <article className="rounded-lg bg-light-surface-container-lowest border border-light-outline-variant p-4 flex flex-col gap-3">
            <header className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 min-w-0">
                <Sparkles
                  className="w-[18px] h-[18px] text-light-tertiary shrink-0"
                  aria-hidden="true"
                />
                <h3 className="font-title text-title-md text-light-on-surface truncate">
                  {parsedEntry.source === 'parcha'
                    ? `AI Parsed Parcha${parsedEntry.supplierName ? ` · ${parsedEntry.supplierName}` : ''}`
                    : 'AI Parsed Entry'}
                </h3>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={handleSpeakSummary}
                  title="Read aloud"
                  aria-label="Read parsed entry aloud"
                  className="w-8 h-8 rounded-full flex items-center justify-center text-light-on-surface-variant hover:bg-light-surface-container-low"
                >
                  <Volume2 className="w-4 h-4" />
                </button>
                <span className="font-label text-label-sm text-light-on-surface-variant tabular-nums">
                  {timeAgoLabel(parsedEntry.createdAt)}
                </span>
              </div>
            </header>

            <div className="rounded-md bg-light-surface-container-low border border-light-outline-variant p-3 flex items-start gap-3">
              {parsedEntry.imagePreview && (
                <img
                  src={parsedEntry.imagePreview}
                  alt="Scanned bill thumbnail"
                  className="w-12 h-14 rounded-sm object-cover border border-light-outline-variant shrink-0"
                />
              )}
              <p className="font-body text-body-md text-light-on-surface text-pretty">
                “{parsedEntry.rawText}”
              </p>
            </div>

            <div className="flex flex-col gap-2">
              {parsedEntry.stockUpdates.map((item, idx) => {
                const prevStock = getPreviousStock(
                  item.matchedInventoryId,
                  item.previousStock
                );
                const nextStock =
                  prevStock !== undefined ? prevStock + item.quantityDelta : undefined;
                const isLastStock = idx === parsedEntry.stockUpdates.length - 1;
                const showBorder = !isLastStock || Boolean(parsedEntry.billDraft);
                return (
                  <div
                    key={item.id}
                    className={`flex items-center justify-between gap-2 py-1 ${
                      showBorder ? 'border-b border-light-outline-variant pb-2.5' : ''
                    }`}
                  >
                    <div className="flex flex-col min-w-0">
                      <span className="font-label text-label-lg text-light-on-surface truncate">
                        {item.name} ({item.quantityDelta >= 0 ? '+' : ''}
                        {item.quantityDelta} {item.unit})
                      </span>
                      <span className="font-body text-label-sm text-light-on-surface-variant tabular-nums">
                        Rate {formatINR(item.rate)}
                        {prevStock !== undefined && nextStock !== undefined
                          ? ` • Stock ${prevStock} → ${nextStock}`
                          : ' • New catalog item'}
                      </span>
                    </div>
                    <span className="inline-flex items-center px-2 py-1 rounded-full bg-light-success-container text-light-on-success-container font-label text-label-sm tabular-nums shrink-0">
                      Stock {item.quantityDelta >= 0 ? '+' : ''}
                      {item.quantityDelta}
                    </span>
                  </div>
                );
              })}

              {parsedEntry.billDraft && (
                <div className="flex items-center justify-between gap-2 py-1">
                  <div className="flex flex-col min-w-0">
                    <span className="font-label text-label-lg text-light-on-surface truncate">
                      Bill for {parsedEntry.billDraft.customerName}
                    </span>
                    <span className="font-body text-label-sm text-light-on-surface-variant tabular-nums">
                      {parsedEntry.billDraft.items.length} item
                      {parsedEntry.billDraft.items.length === 1 ? '' : 's'} • UPI QR ready
                    </span>
                  </div>
                  <span className="font-headline text-title-lg text-light-on-surface tabular-nums shrink-0">
                    {formatINR(parsedEntry.billDraft.total)}
                  </span>
                </div>
              )}
            </div>

            {parsedEntry.status === 'confirmed' ? (
              <div className="pt-2 border-t border-light-outline-variant flex items-center justify-between gap-2 text-light-success">
                <div className="inline-flex items-center gap-1.5 font-label text-label-md">
                  <CheckCircle2 className="w-4 h-4" />
                  <span>Confirmed &amp; synced to store</span>
                </div>
              </div>
            ) : (
              <footer className="pt-2 border-t border-light-outline-variant flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setEditing(true)}
                  className="inline-flex items-center justify-center min-h-[40px] px-4 rounded-full bg-light-surface-container-lowest text-light-on-surface border border-light-outline-variant font-label text-label-md transition-colors hover:bg-light-surface-container whitespace-nowrap"
                >
                  Edit
                </button>
                <button
                  type="button"
                  onClick={() =>
                    onConfirmParsed(parsedEntry, Boolean(parsedEntry.billDraft))
                  }
                  className="inline-flex items-center justify-center min-h-[40px] px-5 rounded-full bg-light-primary text-light-on-primary font-label text-label-md transition-colors hover:bg-light-primary-container whitespace-nowrap"
                >
                  {parsedEntry.billDraft ? 'Confirm & Open Bill' : 'Confirm Stock Update'}
                </button>
              </footer>
            )}
          </article>
        ) : (
          <div className="rounded-lg bg-light-surface-container-lowest border border-light-outline-variant p-6 text-center flex flex-col items-center gap-2">
            <Sparkles className="w-6 h-6 text-light-tertiary" />
            <p className="font-title text-title-md text-light-on-surface">
              Ready for your next scan or voice entry
            </p>
            <p className="font-body text-body-md text-light-on-surface-variant max-w-sm">
              Snap a handwritten parcha or tap Hold to Speak in Hinglish to parse stock updates and bills automatically.
            </p>
          </div>
        )}
      </div>

      {/* Right Column on Desktop: Today's Entries + Low Stock Glance */}
      <div className="flex flex-col gap-4 lg:col-span-5">
        <section className="flex flex-col gap-2" aria-label="Recent entries">
          <div className="flex items-center justify-between">
            <h3 className="font-title text-title-md text-light-on-surface">
              Today’s Entries
            </h3>
            <span className="font-label text-label-sm text-light-on-surface-variant">
              Synced to Storefront
            </span>
          </div>

          {entries.length === 0 ? (
            <div className="rounded-md bg-light-surface-container-lowest border border-light-outline-variant p-5 text-center">
              <p className="font-title text-body-md font-bold text-light-on-surface">
                No entries yet
              </p>
              <p className="font-body text-label-sm text-light-on-surface-variant mt-0.5">
                Confirmed scans, voice updates, and saved bills will appear here.
              </p>
            </div>
          ) : (
            <div className="flex flex-col gap-2">
              {entries.map((entry) => (
                <button
                  key={entry.id}
                  type="button"
                  onClick={() => setSelectedLog(entry)}
                  className="w-full text-left rounded-md bg-light-surface-container-lowest border border-light-outline-variant p-3 flex items-center justify-between gap-3 hover:bg-light-surface-container-low transition-colors"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div
                      className={`w-9 h-9 rounded-md bg-light-surface-container-low flex items-center justify-center shrink-0 ${
                        entry.type === 'voice'
                          ? 'text-light-primary'
                          : 'text-light-on-surface-variant'
                      }`}
                    >
                      {entry.type === 'voice' ? (
                        <AudioLines className="w-5 h-5" aria-hidden="true" />
                      ) : (
                        <Receipt className="w-5 h-5" aria-hidden="true" />
                      )}
                    </div>
                    <div className="min-w-0">
                      <p className="font-title text-body-md font-bold text-light-on-surface truncate">
                        {entry.title}
                      </p>
                      <p className="font-body text-label-sm text-light-on-surface-variant tabular-nums truncate">
                        {entry.subtitle} • {timeAgoLabel(entry.createdAt)}
                      </p>
                    </div>
                  </div>
                  {entry.amountLabel ? (
                    <span className="font-title text-title-md text-light-on-surface tabular-nums shrink-0">
                      {entry.amountLabel}
                    </span>
                  ) : (
                    <span className="font-label text-label-sm text-light-success shrink-0">
                      {entry.statusLabel || 'Updated'}
                    </span>
                  )}
                </button>
              ))}
            </div>
          )}
        </section>

        {/* Desktop-friendly Low Stock Summary card */}
        {lowStockItems.length > 0 && (
          <section className="rounded-lg bg-light-surface-container-lowest border border-light-outline-variant p-4 flex flex-col gap-3">
            <div className="flex items-center justify-between gap-2">
              <div>
                <h3 className="font-title text-title-md text-light-on-surface">
                  Low Stock Alerts ({lowStockItems.length})
                </h3>
                <p className="font-body text-label-sm text-light-on-surface-variant">
                  Items at or below reorder level
                </p>
              </div>
              <button
                type="button"
                onClick={onNavigateInventory}
                className="inline-flex items-center gap-0.5 font-label text-label-md text-light-primary hover:underline whitespace-nowrap"
              >
                View all
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>

            <div className="flex flex-col divide-y divide-light-outline-variant/60">
              {lowStockItems.slice(0, 4).map((item) => (
                <div
                  key={item.id}
                  className="py-2 flex items-center justify-between gap-2"
                >
                  <div className="min-w-0">
                    <p className="font-body text-body-md font-bold text-light-on-surface truncate">
                      {item.name}
                    </p>
                    <p className="font-body text-label-sm text-light-on-surface-variant tabular-nums">
                      Min {item.lowStockThreshold} {item.unit} • {formatINR(item.price)}
                    </p>
                  </div>
                  <span className="px-2 py-0.5 rounded-full bg-light-error-container text-light-on-error-container font-label text-label-sm tabular-nums shrink-0">
                    {item.stock} left
                  </span>
                </div>
              ))}
            </div>
          </section>
        )}
      </div>

      {/* Edit Parsed Entry Modal */}
      {editing && parsedEntry && (
        <ParsedEntryEditor
          entry={parsedEntry}
          onClose={() => setEditing(false)}
          onSave={onUpdateParsed}
        />
      )}

      {/* Entry Log Detail Sheet */}
      {selectedLog && (
        <div
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/45 backdrop-blur-xs p-0 sm:p-4"
          role="dialog"
          aria-modal="true"
          onClick={() => setSelectedLog(null)}
        >
          <div
            className="w-full sm:max-w-md rounded-t-3xl sm:rounded-2xl bg-light-surface-container-lowest border border-light-outline-variant p-5 flex flex-col gap-3"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-2">
              <div>
                <h3 className="font-headline text-title-lg text-light-on-surface">
                  {selectedLog.title}
                </h3>
                <p className="font-body text-label-sm text-light-on-surface-variant tabular-nums">
                  {selectedLog.subtitle} • {timeAgoLabel(selectedLog.createdAt)}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedLog(null)}
                aria-label="Close entry detail"
                className="w-9 h-9 rounded-full flex items-center justify-center text-light-on-surface-variant hover:bg-light-surface-container"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="divide-y divide-light-outline-variant border-t border-b border-light-outline-variant">
              {selectedLog.items.map((item, idx) => (
                <div
                  key={idx}
                  className="py-2.5 flex items-center justify-between gap-3"
                >
                  <div className="min-w-0">
                    <p className="font-title text-body-md font-bold text-light-on-surface truncate">
                      {item.name}
                    </p>
                    <p className="font-body text-label-sm text-light-on-surface-variant">
                      {item.detail}
                    </p>
                  </div>
                  {item.amount !== undefined && (
                    <span className="font-title text-body-md font-bold text-light-on-surface tabular-nums shrink-0">
                      {formatINR(item.amount)}
                    </span>
                  )}
                </div>
              ))}
            </div>

            {selectedLog.amountLabel && (
              <div className="flex items-center justify-between pt-1">
                <span className="font-label text-label-md text-light-on-surface-variant">
                  Total Value
                </span>
                <span className="font-headline text-title-lg text-light-primary tabular-nums">
                  {selectedLog.amountLabel}
                </span>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
