import * as Print from 'expo-print';
import * as Sharing from 'expo-sharing';
import { Linking } from 'react-native';
import type { ShopRecord } from './supabase';

export interface ReceiptLine {
  item_name: string;
  qty: number;
  unit: string;
  unit_price: number;
}

function escapeHtml(raw: string): string {
  return String(raw)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

export function buildUpiPayUri(params: {
  upiId: string;
  shopName: string;
  amount: number;
  invoiceRef: string;
}): string {
  const pa = encodeURIComponent(params.upiId.trim());
  const pn = encodeURIComponent(params.shopName.trim());
  const am = Math.max(0, params.amount).toFixed(2);
  const tn = encodeURIComponent(params.invoiceRef);
  return `upi://pay?pa=${pa}&pn=${pn}&am=${am}&tn=${tn}&cu=INR`;
}

export async function generateAndShareInvoicePdf(params: {
  shop: ShopRecord;
  invoiceNumber: number;
  customerName: string;
  items: ReceiptLine[];
  subtotal: number;
  discount: number;
  total: number;
  paymentMode: string;
  paymentStatus: string;
  utrReference?: string;
}): Promise<string> {
  const rowsHtml = params.items
    .map(
      (item, idx) => `
      <tr>
        <td>${idx + 1}</td>
        <td>${escapeHtml(item.item_name)}</td>
        <td style="text-align:right;">${item.qty} ${escapeHtml(item.unit)}</td>
        <td style="text-align:right;">₹${Number(item.unit_price).toFixed(2)}</td>
        <td style="text-align:right;">₹${(item.qty * item.unit_price).toFixed(2)}</td>
      </tr>`
    )
    .join('');

  const html = `
  <!doctype html>
  <html>
    <head>
      <meta charset="utf-8" />
      <style>
        body { font-family: Helvetica, Arial, sans-serif; color: #0F172A; padding: 24px; }
        .header { display: flex; justify-content: space-between; border-bottom: 2px solid #10B981; padding-bottom: 12px; }
        h1 { margin: 0; font-size: 20px; }
        .muted { color: #475569; font-size: 12px; }
        table { width: 100%; border-collapse: collapse; margin-top: 16px; font-size: 13px; }
        th, td { border-bottom: 1px solid #E2E8F0; padding: 8px 6px; text-align: left; }
        th { background: #F1F5F9; }
        .total { font-size: 18px; font-weight: bold; color: #059669; }
        .paybox { margin-top: 20px; padding: 12px; background: #F8FAFC; border: 1px solid #CBD5E1; border-radius: 8px; }
      </style>
    </head>
    <body>
      <div class="header">
        <div>
          <h1>${escapeHtml(params.shop.shop_name)}</h1>
          <div class="muted">${escapeHtml(params.shop.address)}, ${escapeHtml(params.shop.city)} - ${escapeHtml(params.shop.pincode)}</div>
          <div class="muted">Phone: ${escapeHtml(params.shop.phone)}${params.shop.gst_number ? ` · GST: ${escapeHtml(params.shop.gst_number)}` : ''}</div>
        </div>
        <div style="text-align:right;">
          <strong>INV-${params.invoiceNumber}</strong>
          <div class="muted">Status: ${escapeHtml(params.paymentStatus)}</div>
          <div class="muted">Mode: ${escapeHtml(params.paymentMode)}</div>
        </div>
      </div>
      <p style="margin-top:14px;"><strong>Customer:</strong> ${escapeHtml(params.customerName)}</p>
      <table>
        <thead>
          <tr><th>#</th><th>Item</th><th style="text-align:right;">Qty</th><th style="text-align:right;">Rate</th><th style="text-align:right;">Amount</th></tr>
        </thead>
        <tbody>${rowsHtml}</tbody>
      </table>
      <div style="text-align:right; margin-top:12px;">
        <div class="muted">Subtotal: ₹${params.subtotal.toFixed(2)}</div>
        ${params.discount > 0 ? `<div class="muted">Discount: -₹${params.discount.toFixed(2)}</div>` : ''}
        <div class="total">Total Payable: ₹${params.total.toFixed(2)}</div>
        ${params.utrReference ? `<div class="muted">UTR Ref: ${escapeHtml(params.utrReference)}</div>` : ''}
      </div>
      ${
        params.shop.upi_id
          ? `<div class="paybox"><strong>Direct UPI Payment:</strong> ${escapeHtml(params.shop.upi_id)}<div class="muted">Pay ₹${params.total.toFixed(2)} directly to ${escapeHtml(params.shop.shop_name)}.</div></div>`
          : ''
      }
      <p class="muted" style="margin-top:24px; text-align:center;">Thank you for shopping with us · Generated with SnapCatalog</p>
    </body>
  </html>`;

  const { uri } = await Print.printToFileAsync({ html });
  if (await Sharing.isAvailableAsync()) {
    await Sharing.shareAsync(uri, {
      mimeType: 'application/pdf',
      dialogTitle: `Share Invoice INV-${params.invoiceNumber}`,
    });
  }
  return uri;
}

export async function shareInvoiceOnWhatsApp(params: {
  shop: ShopRecord;
  invoiceNumber: number;
  customerName: string;
  customerPhone?: string;
  items: ReceiptLine[];
  total: number;
  paymentStatus: string;
}): Promise<void> {
  const upiLine = params.shop.upi_id
    ? `\nPay via UPI: ${buildUpiPayUri({
        upiId: params.shop.upi_id,
        shopName: params.shop.shop_name,
        amount: params.total,
        invoiceRef: `INV-${params.invoiceNumber}`,
      })}\nUPI ID: ${params.shop.upi_id}`
    : '';

  const text = [
    `*${params.shop.shop_name}*`,
    `Invoice: INV-${params.invoiceNumber} (${params.paymentStatus})`,
    `Customer: ${params.customerName}`,
    '--------------------',
    ...params.items.map(
      (i, idx) =>
        `${idx + 1}. ${i.item_name} — ${i.qty} ${i.unit} × ₹${i.unit_price} = ₹${(
          i.qty * i.unit_price
        ).toFixed(0)}`
    ),
    '--------------------',
    `*Total: ₹${params.total.toFixed(0)}*`,
    upiLine,
    '\nDhanyavaad!',
  ]
    .filter(Boolean)
    .join('\n');

  const phoneDigits = (params.customerPhone ?? '').replace(/[^0-9]/g, '');
  const waUrl = phoneDigits
    ? `https://wa.me/${phoneDigits.length === 10 ? `91${phoneDigits}` : phoneDigits}?text=${encodeURIComponent(text)}`
    : `https://wa.me/?text=${encodeURIComponent(text)}`;

  await Linking.openURL(waUrl);
}
