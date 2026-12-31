import type { BillLineItem, StoreProfile } from '../types';

// Bumped version prefix so previously cached sample data is never loaded
const STORAGE_PREFIX = 'snapcatalog_v2_';

export function loadFromStorage<T>(key: string, fallback: T): T {
  try {
    const raw = window.localStorage.getItem(`${STORAGE_PREFIX}${key}`);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

export function saveToStorage<T>(key: string, value: T): void {
  try {
    window.localStorage.setItem(`${STORAGE_PREFIX}${key}`, JSON.stringify(value));
  } catch {
    // Ignore storage quota errors gracefully
  }
}

export function clearAppStorage(): void {
  try {
    const toRemove: string[] = [];
    for (let i = 0; i < window.localStorage.length; i++) {
      const k = window.localStorage.key(i);
      if (k && k.startsWith('snapcatalog_')) {
        toRemove.push(k);
      }
    }
    toRemove.forEach((k) => window.localStorage.removeItem(k));
  } catch {
    // Ignore errors
  }
}

export function formatINR(amount: number): string {
  const safe = Number.isFinite(amount) ? Math.round(amount) : 0;
  return `₹${safe.toLocaleString('en-IN')}`;
}

export function timeAgoLabel(timestamp: number): string {
  const diffMs = Math.max(0, Date.now() - timestamp);
  const mins = Math.floor(diffMs / 60000);
  if (mins < 1) return 'Just now';
  if (mins < 60) return `${mins}m ago`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  return `${days}d ago`;
}

export function buildUpiUri(
  profile: StoreProfile,
  amount: number,
  invoiceNo: string,
  customerName: string
): string {
  const cleanUpi = profile.upiId.trim();
  if (!cleanUpi) return '';
  const pa = encodeURIComponent(cleanUpi);
  const pn = encodeURIComponent(profile.storeName.trim() || 'Store');
  const am = Math.max(0, Number(amount.toFixed(2))).toFixed(2);
  const tn = encodeURIComponent(`${invoiceNo} ${customerName || 'Bill'}`);
  return `upi://pay?pa=${pa}&pn=${pn}&am=${am}&cu=INR&tn=${tn}`;
}

export function buildWhatsappSummary(
  profile: StoreProfile,
  invoiceNo: string,
  customerName: string,
  items: BillLineItem[],
  subtotal: number,
  discount: number,
  total: number,
  paymentMode: string
): string {
  const header = profile.city
    ? `*${profile.storeName}* (${profile.city})`
    : `*${profile.storeName}*`;
  const lines = [
    header,
    `Bill: ${invoiceNo} · ${customerName || 'Customer'}`,
    '-------------------------',
    ...items.map(
      (item, idx) =>
        `${idx + 1}. ${item.name} — ${item.quantity} ${item.unit} × ₹${item.rate} = ₹${Math.round(
          item.quantity * item.rate
        )}`
    ),
    '-------------------------',
    ...(discount > 0
      ? [`Subtotal: ₹${Math.round(subtotal)}`, `Discount: -₹${Math.round(discount)}`]
      : []),
    `*Total Payable: ₹${Math.round(total)}*`,
    `Mode: ${paymentMode.toUpperCase()}`,
    ...(paymentMode === 'upi' && profile.upiId.trim() ? [`UPI: ${profile.upiId.trim()}`] : []),
    'Thank you for your business!',
  ];
  return lines.join('\n');
}

export function uid(prefix = 'id'): string {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
}

export async function fileToDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(new Error('Could not read the selected file.'));
    reader.readAsDataURL(file);
  });
}

export function speakHindiConfirmation(text: string): void {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
  try {
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = 'en-IN';
    utterance.rate = 0.96;
    window.speechSynthesis.speak(utterance);
  } catch {
    // Silently ignore if speech synthesis is unavailable
  }
}
