import { useMemo, useState } from 'react';
import {
  Alert,
  Linking,
  Pressable,
  ScrollView,
  Text,
  TextInput,
  View,
} from 'react-native';
import QRCode from 'react-native-qrcode-svg';
import {
  buildUpiPayUri,
  generateAndShareInvoicePdf,
  shareInvoiceOnWhatsApp,
  type ReceiptLine,
} from '@/lib/billing';
import {
  supabase,
  type PaymentMode,
  type PaymentStatus,
} from '@/lib/supabase';
import { useSnapCatalogStore } from '@/store/useSnapCatalogStore';

export default function QuickBillingScreen() {
  const { shop, inventory, fetchAll, enqueueOfflineBill } = useSnapCatalogStore();
  const [search, setSearch] = useState('');
  const [customerName, setCustomerName] = useState('Cash Customer');
  const [customerPhone, setCustomerPhone] = useState('');
  const [lines, setLines] = useState<(ReceiptLine & { item_id?: string })[]>([]);
  const [discount, setDiscount] = useState('0');
  const [paymentMode, setPaymentMode] = useState<PaymentMode>('UPI');
  const [paymentStatus, setPaymentStatus] = useState<PaymentStatus>('PENDING');
  const [utrRef, setUtrRef] = useState('');
  const [savedInvoiceNum, setSavedInvoiceNum] = useState<number | null>(null);

  const subtotal = useMemo(
    () => lines.reduce((s, l) => s + l.qty * l.unit_price, 0),
    [lines]
  );
  const discountNum = Math.min(subtotal, Math.max(0, Number(discount) || 0));
  const total = Math.max(0, Math.round(subtotal - discountNum));
  const invoiceNum = savedInvoiceNum ?? (shop?.next_invoice_number ?? 1001);

  const upiUri = shop?.upi_id
    ? buildUpiPayUri({
        upiId: shop.upi_id,
        shopName: shop.shop_name,
        amount: total,
        invoiceRef: `INV-${invoiceNum}`,
      })
    : '';

  const filteredInv = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return inventory.slice(0, 8);
    return inventory.filter(
      (i) =>
        i.name.toLowerCase().includes(q) ||
        (i.hindi_alias ?? '').toLowerCase().includes(q)
    );
  }, [inventory, search]);

  const addItem = (itemId: string, name: string, unit: string, price: number) => {
    setLines((prev) => {
      const idx = prev.findIndex((p) => p.item_id === itemId);
      if (idx >= 0) {
        return prev.map((p, i) => (i === idx ? { ...p, qty: p.qty + 1 } : p));
      }
      return [...prev, { item_id: itemId, item_name: name, unit, qty: 1, unit_price: Number(price) }];
    });
  };

  const handleSaveBill = async (statusOverride?: PaymentStatus) => {
    if (!shop || lines.length === 0) return;
    const finalStatus = statusOverride ?? paymentStatus;
    const payload = {
      p_shop_id: shop.id,
      p_customer_id: null,
      p_customer_name: customerName.trim() || 'Cash Customer',
      p_customer_phone: customerPhone.trim() || null,
      p_tax_amount: 0,
      p_discount: discountNum,
      p_payment_status: finalStatus,
      p_payment_mode: paymentMode,
      p_utr_reference: utrRef.trim() || null,
      p_items: lines.map((l) => ({
        item_id: l.item_id ?? null,
        item_name: l.item_name,
        qty: l.qty,
        unit_price: l.unit_price,
      })),
    };

    try {
      const { data, error } = await supabase.rpc('create_invoice_atomic', payload);
      if (error) throw error;
      setPaymentStatus(finalStatus);
      setSavedInvoiceNum(data?.invoice_number ?? invoiceNum);
      await fetchAll();
      Alert.alert('Bill Saved', `Invoice INV-${data?.invoice_number ?? invoiceNum} marked ${finalStatus}.`);
    } catch {
      enqueueOfflineBill(payload);
      Alert.alert('Saved Offline', 'Queued locally and will auto-sync when online.');
    }
  };

  return (
    <ScrollView
      className="flex-1 bg-surface"
      contentContainerStyle={{ padding: 16, paddingTop: 52, paddingBottom: 40, gap: 14 }}
    >
      <Text className="text-navy text-2xl font-bold">Quick Bill · INV-{invoiceNum}</Text>

      <View className="bg-white border border-slate-200 rounded-2xl p-4 gap-3">
        <TextInput
          className="border border-slate-300 rounded-xl px-3.5 py-2.5 text-navy bg-slate-50"
          placeholder="Customer name"
          value={customerName}
          onChangeText={setCustomerName}
        />
        <TextInput
          className="border border-slate-300 rounded-xl px-3.5 py-2.5 text-navy bg-slate-50"
          placeholder="Customer phone (optional for WhatsApp)"
          keyboardType="phone-pad"
          value={customerPhone}
          onChangeText={setCustomerPhone}
        />
      </View>

      {/* Search & tap items */}
      <View className="bg-white border border-slate-200 rounded-2xl p-4 gap-2.5">
        <Text className="text-navy font-bold text-sm">Add Items from Inventory</Text>
        <TextInput
          className="border border-slate-300 rounded-xl px-3.5 py-2.5 text-navy bg-slate-50"
          placeholder="Search item or Hindi name…"
          value={search}
          onChangeText={setSearch}
        />
        <View className="flex-row flex-wrap gap-2">
          {filteredInv.map((item) => (
            <Pressable
              key={item.id}
              onPress={() => addItem(item.id, item.name, item.unit, Number(item.price))}
              className="bg-emerald-soft border border-emerald/30 px-3 py-2 rounded-xl"
            >
              <Text className="text-navy font-semibold text-xs">
                + {item.name} (₹{item.price})
              </Text>
            </Pressable>
          ))}
        </View>
      </View>

      {/* Line items */}
      {lines.length > 0 && (
        <View className="bg-white border border-slate-200 rounded-2xl p-4 gap-2">
          {lines.map((line, idx) => (
            <View
              key={`${line.item_id ?? line.item_name}-${idx}`}
              className="flex-row items-center justify-between border-b border-slate-100 pb-2"
            >
              <View className="flex-1 pr-2">
                <Text className="text-navy font-bold text-sm">{line.item_name}</Text>
                <Text className="text-slate-500 text-xs">
                  {line.qty} {line.unit} × ₹{line.unit_price}
                </Text>
              </View>
              <Text className="text-navy font-bold">₹{(line.qty * line.unit_price).toFixed(0)}</Text>
            </View>
          ))}

          <View className="flex-row items-center justify-between pt-2">
            <Text className="text-slate-600 text-sm">Discount (₹)</Text>
            <TextInput
              className="w-24 border border-slate-300 rounded-lg px-2 py-1 text-right text-navy"
              keyboardType="numeric"
              value={discount}
              onChangeText={setDiscount}
            />
          </View>
          <View className="flex-row items-center justify-between pt-1">
            <Text className="text-navy font-bold text-base">Total Payable</Text>
            <Text className="text-emerald-dark font-bold text-2xl">₹{total}</Text>
          </View>
        </View>
      )}

      {/* Payment mode & UTR */}
      <View className="bg-white border border-slate-200 rounded-2xl p-4 gap-3">
        <Text className="text-navy font-bold text-sm">Payment Mode</Text>
        <View className="flex-row gap-2">
          {(['UPI', 'CASH', 'CREDIT', 'BANK_TRANSFER'] as PaymentMode[]).map((mode) => (
            <Pressable
              key={mode}
              onPress={() => setPaymentMode(mode)}
              className={`flex-1 py-2.5 rounded-xl border items-center ${
                paymentMode === mode ? 'bg-navy border-navy' : 'bg-slate-50 border-slate-200'
              }`}
            >
              <Text
                className={`text-xs font-bold ${
                  paymentMode === mode ? 'text-white' : 'text-slate-700'
                }`}
              >
                {mode === 'CREDIT' ? 'Udhaar' : mode === 'BANK_TRANSFER' ? 'Bank' : mode}
              </Text>
            </Pressable>
          ))}
        </View>

        <TextInput
          className="border border-slate-300 rounded-xl px-3.5 py-2.5 text-navy bg-slate-50"
          placeholder="Optional UTR / Reference ID"
          value={utrRef}
          onChangeText={setUtrRef}
        />

        {/* Dynamic NPCI-compliant UPI QR Code */}
        {paymentMode === 'UPI' && total > 0 && upiUri !== '' && (
          <View className="items-center bg-slate-50 border border-slate-200 rounded-2xl p-4 gap-2">
            <QRCode value={upiUri} size={180} color="#0F172A" backgroundColor="#FFFFFF" />
            <Text className="text-navy font-bold text-sm">Direct-to-Owner UPI: {shop?.upi_id}</Text>
            <Pressable
              onPress={() => Linking.openURL(upiUri)}
              className="bg-emerald px-5 py-2.5 rounded-full"
            >
              <Text className="text-white font-bold text-xs">Pay via UPI App</Text>
            </Pressable>
          </View>
        )}
      </View>

      {/* Action Buttons */}
      <View className="gap-2.5">
        <Pressable
          onPress={() => handleSaveBill('PAID')}
          disabled={lines.length === 0}
          className="bg-emerald rounded-xl py-4 items-center"
        >
          <Text className="text-white font-bold text-base">Mark Paid &amp; Save Bill</Text>
        </Pressable>
        <Pressable
          onPress={() => handleSaveBill('PENDING')}
          disabled={lines.length === 0}
          className="bg-navy rounded-xl py-3.5 items-center"
        >
          <Text className="text-white font-bold text-sm">Save as Pending (Udhaar)</Text>
        </Pressable>
        <View className="flex-row gap-2.5">
          <Pressable
            onPress={() =>
              shop &&
              generateAndShareInvoicePdf({
                shop,
                invoiceNumber: invoiceNum,
                customerName,
                items: lines,
                subtotal,
                discount: discountNum,
                total,
                paymentMode,
                paymentStatus,
                utrReference: utrRef || undefined,
              })
            }
            disabled={!shop || lines.length === 0}
            className="flex-1 bg-white border border-slate-300 rounded-xl py-3.5 items-center"
          >
            <Text className="text-navy font-bold text-sm">Download PDF</Text>
          </Pressable>
          <Pressable
            onPress={() =>
              shop &&
              shareInvoiceOnWhatsApp({
                shop,
                invoiceNumber: invoiceNum,
                customerName,
                customerPhone,
                items: lines,
                total,
                paymentStatus,
              })
            }
            disabled={!shop || lines.length === 0}
            className="flex-1 bg-emerald-soft border border-emerald rounded-xl py-3.5 items-center"
          >
            <Text className="text-emerald-dark font-bold text-sm">Share WhatsApp</Text>
          </Pressable>
        </View>
      </View>
    </ScrollView>
  );
}
