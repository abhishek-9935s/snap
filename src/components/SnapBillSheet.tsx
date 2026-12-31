import React, { useRef, useState } from 'react';
import { Camera, Loader2, Sparkles, Upload, X } from 'lucide-react';
import { fileToDataUrl, uid } from '../lib/utils';
import type {
  InventoryCategory,
  InventoryItem,
  ParsedEntry,
  ParsedStockUpdate,
} from '../types';

interface SnapBillSheetProps {
  open: boolean;
  onClose: () => void;
  inventory: InventoryItem[];
  onParsed: (entry: ParsedEntry) => void;
}

const VALID_CATEGORIES: InventoryCategory[] = [
  'Staples',
  'Oils & Dairy',
  'Snacks & Drinks',
  'Household',
];

function normalizeCategory(raw: string): InventoryCategory {
  const found = VALID_CATEGORIES.find(
    (cat) => cat.toLowerCase() === String(raw || '').toLowerCase()
  );
  return found || 'Staples';
}

export const SnapBillSheet: React.FC<SnapBillSheetProps> = ({
  open,
  onClose,
  inventory,
  onParsed,
}) => {
  const cameraInputRef = useRef<HTMLInputElement>(null);
  const galleryInputRef = useRef<HTMLInputElement>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!open) return null;

  const handleFileSelected = async (file: File | undefined) => {
    if (!file) return;
    setError(null);
    if (!file.type.startsWith('image/')) {
      setError('Please choose a valid photo or image file (JPG, PNG, or WEBP).');
      return;
    }
    try {
      const dataUrl = await fileToDataUrl(file);
      setPreviewUrl(dataUrl);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to read image.');
    }
  };

  const handleScan = async () => {
    if (!previewUrl) return;
    setError(null);
    setLoading(true);

    try {
      const response = await fetch('/api/ai/parse-parcha', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          imageBase64: previewUrl,
          inventory: inventory.map((i) => ({
            id: i.id,
            name: i.name,
            hindiAlias: i.hindiAlias,
            unit: i.unit,
            price: i.price,
            stock: i.stock,
            category: i.category,
          })),
        }),
      });

      const payload = await response.json();
      if (!response.ok) {
        throw new Error(payload?.error || 'Could not scan the bill photo.');
      }

      const parsed = payload.parsed;
      const items = Array.isArray(parsed?.items) ? parsed.items : [];
      if (items.length === 0) {
        throw new Error('No items could be read clearly. Try a brighter, closer photo.');
      }

      const stockUpdates: ParsedStockUpdate[] = items.map((item: Record<string, unknown>) => {
        const matchedId =
          typeof item.matchedInventoryId === 'string' && item.matchedInventoryId
            ? item.matchedInventoryId
            : undefined;
        const existing = inventory.find((inv) => inv.id === matchedId);
        const qty = Math.max(1, Number(item.quantity) || 1);
        const rate = Math.max(0, Number(item.rate) || existing?.price || 0);
        return {
          id: uid('su'),
          matchedInventoryId: existing?.id,
          name: String(item.name || existing?.name || 'Unnamed Item'),
          quantityDelta: qty,
          unit: String(item.unit || existing?.unit || 'pkt'),
          rate,
          previousStock: existing?.stock,
          category: existing?.category || normalizeCategory(String(item.category || 'Staples')),
        };
      });

      const supplierName = String(parsed?.supplierName || 'Wholesale Bill').trim();
      const totalAmt =
        Number(parsed?.billTotal) ||
        stockUpdates.reduce((sum, s) => sum + s.quantityDelta * s.rate, 0);

      const entry: ParsedEntry = {
        id: uid('parsed'),
        source: 'parcha',
        rawText:
          String(parsed?.transcriptSummary || '').trim() ||
          `Scanned ${stockUpdates.length} items from ${supplierName} (₹${Math.round(totalAmt).toLocaleString('en-IN')}).`,
        supplierName,
        imagePreview: previewUrl,
        createdAt: Date.now(),
        stockUpdates,
        status: 'pending',
      };

      onParsed(entry);
      setPreviewUrl(null);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to scan bill. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  const resetAndClose = () => {
    if (loading) return;
    setError(null);
    setPreviewUrl(null);
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/45 backdrop-blur-xs p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="snap-bill-title"
      onClick={resetAndClose}
    >
      <div
        className="w-full sm:max-w-lg rounded-t-3xl sm:rounded-2xl bg-light-surface-container-lowest border border-light-outline-variant p-5 flex flex-col gap-4 max-h-[90vh] overflow-y-auto"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="w-10 h-1 bg-light-outline-variant rounded-full mx-auto sm:hidden" />

        <div className="flex items-start justify-between gap-3">
          <div>
            <h2
              id="snap-bill-title"
              className="font-headline text-headline-md text-light-on-surface"
            >
              Snap Bill / Kaccha Parcha
            </h2>
            <p className="font-body text-body-md text-light-on-surface-variant">
              Take a photo or upload a handwritten or printed supplier bill to add stock.
            </p>
          </div>
          <button
            type="button"
            onClick={resetAndClose}
            aria-label="Close scan sheet"
            className="w-10 h-10 rounded-full flex items-center justify-center text-light-on-surface-variant hover:bg-light-surface-container shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <input
          ref={cameraInputRef}
          type="file"
          accept="image/*"
          capture="environment"
          className="hidden"
          onChange={(e) => handleFileSelected(e.target.files?.[0])}
        />
        <input
          ref={galleryInputRef}
          type="file"
          accept="image/*"
          className="hidden"
          onChange={(e) => handleFileSelected(e.target.files?.[0])}
        />

        {previewUrl ? (
          <div className="flex flex-col gap-3">
            <div className="relative rounded-xl overflow-hidden border border-light-outline-variant bg-light-surface-container-low max-h-72 flex items-center justify-center">
              <img
                src={previewUrl}
                alt="Selected bill preview"
                className="w-full max-h-72 object-contain"
              />
              {!loading && (
                <button
                  type="button"
                  onClick={() => setPreviewUrl(null)}
                  className="absolute top-2 right-2 px-3 py-1.5 rounded-full bg-light-inverse-surface/85 text-light-inverse-on-surface font-label text-label-sm"
                >
                  Change Photo
                </button>
              )}
            </div>

            {error && (
              <div
                role="alert"
                className="rounded-lg bg-light-error-container text-light-on-error-container px-3 py-2.5 text-body-md"
              >
                {error}
              </div>
            )}

            <button
              type="button"
              onClick={handleScan}
              disabled={loading}
              className="w-full min-h-[48px] rounded-full bg-light-primary hover:bg-light-primary-container disabled:opacity-70 text-light-on-primary font-label text-label-lg flex items-center justify-center gap-2 transition-colors"
            >
              {loading ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>Reading items from bill…</span>
                </>
              ) : (
                <>
                  <Sparkles className="w-4 h-4" />
                  <span>Read &amp; Parse Bill</span>
                </>
              )}
            </button>
          </div>
        ) : (
          <div className="flex flex-col gap-3">
            <div className="grid grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => cameraInputRef.current?.click()}
                className="min-h-[132px] rounded-xl bg-light-surface-container-low hover:bg-light-surface-variant border border-light-outline-variant p-4 flex flex-col items-center justify-center gap-2 text-center transition-colors"
              >
                <span className="w-11 h-11 rounded-full bg-light-primary text-light-on-primary flex items-center justify-center">
                  <Camera className="w-5 h-5" />
                </span>
                <span className="font-title text-title-md text-light-on-surface">
                  Take Photo
                </span>
                <span className="font-body text-label-sm text-light-on-surface-variant">
                  Use device camera
                </span>
              </button>

              <button
                type="button"
                onClick={() => galleryInputRef.current?.click()}
                className="min-h-[132px] rounded-xl bg-light-surface-container-low hover:bg-light-surface-variant border border-light-outline-variant p-4 flex flex-col items-center justify-center gap-2 text-center transition-colors"
              >
                <span className="w-11 h-11 rounded-full bg-light-surface-variant text-light-primary flex items-center justify-center">
                  <Upload className="w-5 h-5" />
                </span>
                <span className="font-title text-title-md text-light-on-surface">
                  Upload Image
                </span>
                <span className="font-body text-label-sm text-light-on-surface-variant">
                  From gallery or files
                </span>
              </button>
            </div>

            {error && (
              <div
                role="alert"
                className="rounded-lg bg-light-error-container text-light-on-error-container px-3 py-2.5 text-body-md"
              >
                {error}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
};
