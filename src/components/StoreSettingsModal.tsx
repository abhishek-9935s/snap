import React, { useEffect, useState } from 'react';
import { RotateCcw, ShieldCheck, X } from 'lucide-react';
import type { StoreProfile } from '../types';

interface StoreSettingsModalProps {
  open: boolean;
  profile: StoreProfile;
  onClose: () => void;
  onSave: (next: StoreProfile) => void;
  onResetDemo: () => void;
}

const UPI_REGEX = /^[a-zA-Z0-9._-]{2,256}@[a-zA-Z]{2,64}$/;
const IFSC_REGEX = /^[A-Z]{4}0[A-Z0-9]{6}$/;
const GST_REGEX = /^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z]{1}[1-9A-Z]{1}Z[0-9A-Z]{1}$/;
const PIN_REGEX = /^[1-9][0-9]{5}$/;

export const StoreSettingsModal: React.FC<StoreSettingsModalProps> = ({
  open,
  profile,
  onClose,
  onSave,
  onResetDemo,
}) => {
  const [form, setForm] = useState<StoreProfile>(profile);
  const [accountNumber, setAccountNumber] = useState('');
  const [accountConfirm, setAccountConfirm] = useState('');
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (open) {
      setForm(profile);
      setAccountNumber('');
      setAccountConfirm('');
      setError(null);
    }
  }, [open, profile]);

  if (!open) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    const upi = form.upiId.trim();
    if (upi && !UPI_REGEX.test(upi)) {
      setError('Enter a valid UPI ID (e.g., shopname@okicici).');
      return;
    }

    const ifsc = (form.bankIfsc ?? '').trim().toUpperCase();
    if (ifsc && !IFSC_REGEX.test(ifsc)) {
      setError('IFSC code must be 11 characters (e.g., SBIN0001234).');
      return;
    }

    const gst = (form.gstNumber ?? '').trim().toUpperCase();
    if (gst && !GST_REGEX.test(gst)) {
      setError('GST number must be a valid 15-character GSTIN or left blank.');
      return;
    }

    const pin = (form.pincode ?? '').trim();
    if (pin && !PIN_REGEX.test(pin)) {
      setError('Pincode must be 6 digits.');
      return;
    }

    const cleanAcct = accountNumber.replace(/\s+/g, '');
    if (cleanAcct) {
      if (!/^[0-9]{9,18}$/.test(cleanAcct)) {
        setError('Bank account number must be 9 to 18 digits.');
        return;
      }
      if (cleanAcct !== accountConfirm.replace(/\s+/g, '')) {
        setError('Account numbers do not match.');
        return;
      }
    }

    onSave({
      ...form,
      storeName: form.storeName.trim() || 'My Store',
      ownerName: (form.ownerName ?? '').trim() || undefined,
      address: (form.address ?? '').trim() || undefined,
      city: form.city.trim(),
      pincode: pin || undefined,
      gstNumber: gst || undefined,
      upiId: upi,
      bankName: (form.bankName ?? '').trim() || undefined,
      bankAccountName: (form.bankAccountName ?? '').trim() || undefined,
      // Only store masked last 4 digits in browser preview storage
      bankAccountLast4: cleanAcct ? cleanAcct.slice(-4) : form.bankAccountLast4,
      bankIfsc: ifsc || undefined,
      phone: form.phone.trim(),
    });
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/45 backdrop-blur-xs p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      onClick={onClose}
    >
      <form
        onSubmit={handleSubmit}
        onClick={(e) => e.stopPropagation()}
        className="w-full sm:max-w-lg rounded-t-3xl sm:rounded-2xl bg-light-surface-container-lowest border border-light-outline-variant p-5 flex flex-col gap-3.5 max-h-[90vh] overflow-y-auto"
      >
        <div className="flex items-center justify-between gap-2">
          <div>
            <h3 className="font-headline text-headline-md text-light-on-surface">
              Shop Profile &amp; Bank / UPI
            </h3>
            <p className="font-body text-label-sm text-light-on-surface-variant">
              Direct-to-owner UPI ID &amp; shop details for bills
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close store settings"
            className="w-9 h-9 rounded-full flex items-center justify-center text-light-on-surface-variant hover:bg-light-surface-container"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <label className="flex flex-col gap-1">
            <span className="font-label text-label-sm text-light-on-surface">Shop Name</span>
            <input
              type="text"
              value={form.storeName}
              onChange={(e) => setForm({ ...form, storeName: e.target.value })}
              className="min-h-[40px] rounded-lg border border-light-outline-variant px-3 text-body-md"
            />
          </label>
          <label className="flex flex-col gap-1">
            <span className="font-label text-label-sm text-light-on-surface">Owner Name</span>
            <input
              type="text"
              value={form.ownerName ?? ''}
              onChange={(e) => setForm({ ...form, ownerName: e.target.value })}
              placeholder="Owner full name"
              className="min-h-[40px] rounded-lg border border-light-outline-variant px-3 text-body-md"
            />
          </label>
        </div>

        <label className="flex flex-col gap-1">
          <span className="font-label text-label-sm text-light-on-surface">Full Shop Address</span>
          <input
            type="text"
            value={form.address ?? ''}
            onChange={(e) => setForm({ ...form, address: e.target.value })}
            placeholder="Street, area, landmark"
            className="min-h-[40px] rounded-lg border border-light-outline-variant px-3 text-body-md"
          />
        </label>

        <div className="grid grid-cols-3 gap-2.5">
          <label className="flex flex-col gap-1">
            <span className="font-label text-label-sm text-light-on-surface">City</span>
            <input
              type="text"
              value={form.city}
              onChange={(e) => setForm({ ...form, city: e.target.value })}
              className="min-h-[40px] rounded-lg border border-light-outline-variant px-2.5 text-body-md"
            />
          </label>
          <label className="flex flex-col gap-1">
            <span className="font-label text-label-sm text-light-on-surface">Pincode</span>
            <input
              type="text"
              maxLength={6}
              value={form.pincode ?? ''}
              onChange={(e) => setForm({ ...form, pincode: e.target.value.replace(/[^0-9]/g, '') })}
              placeholder="208001"
              className="min-h-[40px] rounded-lg border border-light-outline-variant px-2.5 text-body-md tabular-nums"
            />
          </label>
          <label className="flex flex-col gap-1">
            <span className="font-label text-label-sm text-light-on-surface">GST (Optional)</span>
            <input
              type="text"
              maxLength={15}
              value={form.gstNumber ?? ''}
              onChange={(e) => setForm({ ...form, gstNumber: e.target.value.toUpperCase() })}
              placeholder="15 chars"
              className="min-h-[40px] rounded-lg border border-light-outline-variant px-2.5 font-mono text-label-sm"
            />
          </label>
        </div>

        <label className="flex flex-col gap-1">
          <span className="font-label text-label-sm text-light-on-surface">Phone</span>
          <input
            type="tel"
            value={form.phone}
            onChange={(e) => setForm({ ...form, phone: e.target.value })}
            className="min-h-[40px] rounded-lg border border-light-outline-variant px-3 text-body-md tabular-nums"
          />
        </label>

        {/* Direct-to-Owner UPI & Bank section */}
        <div className="pt-3 border-t border-light-outline-variant flex flex-col gap-2.5">
          <div className="flex items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 font-title text-title-md text-light-on-surface">
              <ShieldCheck className="w-4 h-4 text-light-primary" />
              Direct UPI &amp; Bank Details
            </span>
            {form.bankAccountLast4 && (
              <span className="font-mono text-label-sm text-light-success">
                •••• {form.bankAccountLast4}
              </span>
            )}
          </div>

          <label className="flex flex-col gap-1">
            <span className="font-label text-label-sm text-light-on-surface">
              Real UPI ID (VPA)
            </span>
            <input
              type="text"
              value={form.upiId}
              onChange={(e) => setForm({ ...form, upiId: e.target.value })}
              placeholder="shopname@okicici"
              className="min-h-[40px] rounded-lg border border-light-outline-variant px-3 font-mono text-mono-md"
            />
          </label>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <label className="flex flex-col gap-1">
              <span className="font-label text-label-sm text-light-on-surface">Bank Name</span>
              <input
                type="text"
                value={form.bankName ?? ''}
                onChange={(e) => setForm({ ...form, bankName: e.target.value })}
                placeholder="State Bank of India"
                className="min-h-[40px] rounded-lg border border-light-outline-variant px-3 text-body-md"
              />
            </label>
            <label className="flex flex-col gap-1">
              <span className="font-label text-label-sm text-light-on-surface">
                Account Holder
              </span>
              <input
                type="text"
                value={form.bankAccountName ?? ''}
                onChange={(e) => setForm({ ...form, bankAccountName: e.target.value })}
                placeholder="Account holder name"
                className="min-h-[40px] rounded-lg border border-light-outline-variant px-3 text-body-md"
              />
            </label>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <label className="flex flex-col gap-1">
              <span className="font-label text-label-sm text-light-on-surface">
                Account Number (masked)
              </span>
              <input
                type="password"
                inputMode="numeric"
                value={accountNumber}
                onChange={(e) => setAccountNumber(e.target.value.replace(/[^0-9]/g, ''))}
                placeholder="9–18 digits"
                className="min-h-[40px] rounded-lg border border-light-outline-variant px-3 font-mono text-mono-md"
              />
            </label>
            <label className="flex flex-col gap-1">
              <span className="font-label text-label-sm text-light-on-surface">
                Confirm Account No.
              </span>
              <input
                type="text"
                inputMode="numeric"
                value={accountConfirm}
                onChange={(e) => setAccountConfirm(e.target.value.replace(/[^0-9]/g, ''))}
                placeholder="Re-enter digits"
                className="min-h-[40px] rounded-lg border border-light-outline-variant px-3 font-mono text-mono-md"
              />
            </label>
          </div>

          <label className="flex flex-col gap-1">
            <span className="font-label text-label-sm text-light-on-surface">
              IFSC Code (11 characters)
            </span>
            <input
              type="text"
              maxLength={11}
              value={form.bankIfsc ?? ''}
              onChange={(e) => setForm({ ...form, bankIfsc: e.target.value.toUpperCase() })}
              placeholder="SBIN0001234"
              className="min-h-[40px] rounded-lg border border-light-outline-variant px-3 font-mono text-mono-md"
            />
          </label>
        </div>

        {error && (
          <div
            role="alert"
            className="rounded-lg bg-light-error-container text-light-on-error-container px-3 py-2 text-body-md"
          >
            {error}
          </div>
        )}

        <div className="pt-2 border-t border-light-outline-variant flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={() => {
              onResetDemo();
              onClose();
            }}
            className="inline-flex items-center gap-1.5 min-h-[40px] px-3 rounded-full text-light-on-surface-variant hover:bg-light-surface-container font-label text-label-sm"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            Clear All Data
          </button>
          <button
            type="submit"
            className="min-h-[42px] px-5 rounded-full bg-light-primary hover:bg-light-primary-container text-light-on-primary font-label text-label-md"
          >
            Save Store
          </button>
        </div>
      </form>
    </div>
  );
};
