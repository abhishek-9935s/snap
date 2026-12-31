import React, { useEffect, useRef, useState } from 'react';
import { Loader2, Mic, Send, Square, X } from 'lucide-react';
import { uid } from '../lib/utils';
import type {
  BillLineItem,
  InventoryCategory,
  InventoryItem,
  ParsedBillDraft,
  ParsedEntry,
  ParsedStockUpdate,
} from '../types';

interface VoiceCaptureSheetProps {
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

export const VoiceCaptureSheet: React.FC<VoiceCaptureSheetProps> = ({
  open,
  onClose,
  inventory,
  onParsed,
}) => {
  const [recording, setRecording] = useState(false);
  const [seconds, setSeconds] = useState(0);
  const [transcriptText, setTranscriptText] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const timerRef = useRef<number | null>(null);
  const streamRef = useRef<MediaStream | null>(null);

  useEffect(() => {
    if (!open) {
      stopTracks();
      if (timerRef.current) window.clearInterval(timerRef.current);
      setRecording(false);
      setSeconds(0);
    }
  }, [open]);

  useEffect(() => {
    return () => {
      stopTracks();
      if (timerRef.current) window.clearInterval(timerRef.current);
    };
  }, []);

  if (!open) return null;

  function stopTracks() {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
  }

  const submitToParser = async (payload: {
    audioBase64?: string;
    mimeType?: string;
    transcriptText?: string;
  }) => {
    setError(null);
    setLoading(true);
    try {
      const response = await fetch('/api/ai/parse-voice', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...payload,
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

      const data = await response.json();
      if (!response.ok) {
        throw new Error(data?.error || 'Could not parse your voice entry.');
      }

      const parsed = data.parsed;
      const finalTranscript = String(data.transcript || payload.transcriptText || '').trim();

      const rawStock = Array.isArray(parsed?.stockUpdates) ? parsed.stockUpdates : [];
      const stockUpdates: ParsedStockUpdate[] = rawStock.map((item: Record<string, unknown>) => {
        const matchedId =
          typeof item.matchedInventoryId === 'string' && item.matchedInventoryId
            ? item.matchedInventoryId
            : undefined;
        const existing = inventory.find((inv) => inv.id === matchedId);
        return {
          id: uid('su'),
          matchedInventoryId: existing?.id,
          name: String(item.name || existing?.name || 'New Item'),
          quantityDelta: Number(item.quantityDelta) || 1,
          unit: String(item.unit || existing?.unit || 'pkt'),
          rate: Math.max(0, Number(item.rate) || existing?.price || 0),
          previousStock: existing?.stock,
          category: existing?.category || normalizeCategory(String(item.category || 'Staples')),
        };
      });

      let billDraft: ParsedBillDraft | undefined;
      if (parsed?.billDraft?.hasBill) {
        const rawBillItems = Array.isArray(parsed.billDraft.items)
          ? parsed.billDraft.items
          : [];
        const items: BillLineItem[] = rawBillItems.map((item: Record<string, unknown>) => {
          const matchedId =
            typeof item.matchedInventoryId === 'string' && item.matchedInventoryId
              ? item.matchedInventoryId
              : undefined;
          const existing = inventory.find((inv) => inv.id === matchedId);
          return {
            id: uid('bl'),
            inventoryId: existing?.id,
            name: String(item.name || existing?.name || 'Item'),
            quantity: Math.max(1, Number(item.quantity) || 1),
            unit: String(item.unit || existing?.unit || 'pkt'),
            rate: Math.max(0, Number(item.rate) || existing?.price || 0),
          };
        });

        const computedTotal = items.reduce((sum, i) => sum + i.quantity * i.rate, 0);
        const requestedTotal = Number(parsed.billDraft.requestedTotal) || 0;

        if (items.length === 0 && requestedTotal > 0) {
          items.push({
            id: uid('bl'),
            name: 'Bill Item',
            quantity: 1,
            unit: 'bill',
            rate: requestedTotal,
          });
        }

        billDraft = {
          customerName: String(parsed.billDraft.customerName || 'Customer').trim(),
          items,
          total: computedTotal > 0 ? computedTotal : requestedTotal,
        };
      }

      if (stockUpdates.length === 0 && !billDraft) {
        throw new Error(
          'No stock updates or bill items were detected. Try speaking or typing your entry clearly.'
        );
      }

      const entry: ParsedEntry = {
        id: uid('parsed'),
        source: 'voice',
        rawText: finalTranscript,
        createdAt: Date.now(),
        stockUpdates,
        billDraft,
        status: 'pending',
      };

      onParsed(entry);
      setTranscriptText('');
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to process voice command.');
    } finally {
      setLoading(false);
    }
  };

  const startRecording = async () => {
    setError(null);
    if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === 'undefined') {
      setError(
        'Microphone recording is not available in this browser. Type your command below instead.'
      );
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      streamRef.current = stream;
      chunksRef.current = [];

      const mimeType = MediaRecorder.isTypeSupported('audio/webm')
        ? 'audio/webm'
        : MediaRecorder.isTypeSupported('audio/mp4')
        ? 'audio/mp4'
        : '';

      const recorder = mimeType
        ? new MediaRecorder(stream, { mimeType })
        : new MediaRecorder(stream);

      recorder.ondataavailable = (ev) => {
        if (ev.data.size > 0) chunksRef.current.push(ev.data);
      };

      recorder.onstop = async () => {
        stopTracks();
        if (timerRef.current) window.clearInterval(timerRef.current);
        const finalType = recorder.mimeType || 'audio/webm';
        const blob = new Blob(chunksRef.current, { type: finalType });
        if (blob.size < 400) {
          setError('Recording was too short. Tap the mic, speak clearly, and tap stop.');
          return;
        }
        const reader = new FileReader();
        reader.onloadend = () => {
          const dataUrl = String(reader.result || '');
          submitToParser({ audioBase64: dataUrl, mimeType: finalType });
        };
        reader.readAsDataURL(blob);
      };

      mediaRecorderRef.current = recorder;
      recorder.start();
      setRecording(true);
      setSeconds(0);
      timerRef.current = window.setInterval(() => {
        setSeconds((s) => s + 1);
      }, 1000);
    } catch {
      setError(
        'Microphone permission denied. Please allow mic access or type your command below.'
      );
    }
  };

  const stopRecording = () => {
    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
      mediaRecorderRef.current.stop();
    }
    setRecording(false);
  };

  const handleTextSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!transcriptText.trim() || loading) return;
    submitToParser({ transcriptText: transcriptText.trim() });
  };

  const resetAndClose = () => {
    if (loading) return;
    if (recording) stopRecording();
    setError(null);
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/45 backdrop-blur-xs p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="voice-capture-title"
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
              id="voice-capture-title"
              className="font-headline text-headline-md text-light-on-surface"
            >
              Speak in Hinglish or Hindi
            </h2>
            <p className="font-body text-body-md text-light-on-surface-variant">
              Add stock or create a customer bill hands-free.
            </p>
          </div>
          <button
            type="button"
            onClick={resetAndClose}
            aria-label="Close voice sheet"
            className="w-10 h-10 rounded-full flex items-center justify-center text-light-on-surface-variant hover:bg-light-surface-container shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="rounded-2xl bg-light-surface-container-low border border-light-outline-variant p-5 flex flex-col items-center gap-3 text-center">
          <button
            type="button"
            disabled={loading}
            onClick={recording ? stopRecording : startRecording}
            className={`w-20 h-20 rounded-full flex items-center justify-center transition-transform active:scale-95 ${
              recording
                ? 'bg-light-error text-light-on-error'
                : 'bg-light-primary hover:bg-light-primary-container text-light-on-primary'
            } disabled:opacity-70`}
            aria-label={recording ? 'Stop recording' : 'Start voice recording'}
          >
            {loading ? (
              <Loader2 className="w-8 h-8 animate-spin" />
            ) : recording ? (
              <Square className="w-7 h-7 fill-current" />
            ) : (
              <Mic className="w-8 h-8" />
            )}
          </button>

          {recording ? (
            <div className="flex flex-col items-center gap-1.5">
              <div className="flex items-center gap-1 h-5" aria-hidden="true">
                {[0, 0.15, 0.3, 0.1, 0.25].map((delay, i) => (
                  <span
                    key={i}
                    style={{ animationDelay: `${delay}s` }}
                    className="w-1 h-5 rounded-full bg-light-error animate-voice-bar"
                  />
                ))}
              </div>
              <p className="font-label text-label-md text-light-error tabular-nums">
                Listening… 0:{String(seconds).padStart(2, '0')} (Tap to stop)
              </p>
            </div>
          ) : loading ? (
            <p className="font-label text-label-md text-light-primary">
              Transcribing &amp; structuring your command…
            </p>
          ) : (
            <p className="font-body text-body-md text-light-on-surface-variant">
              Tap the microphone to record, or type your entry below
            </p>
          )}
        </div>

        <form onSubmit={handleTextSubmit} className="flex items-end gap-2">
          <textarea
            rows={2}
            value={transcriptText}
            onChange={(e) => setTranscriptText(e.target.value)}
            placeholder="Type stock update or customer bill command…"
            disabled={loading || recording}
            className="flex-1 rounded-xl border border-light-outline-variant bg-light-surface-container-lowest px-3.5 py-2.5 font-body text-body-md text-light-on-surface placeholder:text-light-outline focus:outline-2 focus:outline-light-primary resize-none"
          />
          <button
            type="submit"
            disabled={loading || recording || !transcriptText.trim()}
            aria-label="Parse command"
            className="w-12 h-12 rounded-xl bg-light-primary hover:bg-light-primary-container disabled:opacity-40 text-light-on-primary flex items-center justify-center shrink-0 transition-colors"
          >
            <Send className="w-5 h-5" />
          </button>
        </form>

        {error && (
          <div
            role="alert"
            className="rounded-lg bg-light-error-container text-light-on-error-container px-3 py-2.5 text-body-md"
          >
            {error}
          </div>
        )}
      </div>
    </div>
  );
};
