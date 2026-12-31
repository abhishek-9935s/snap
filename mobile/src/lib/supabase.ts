import 'react-native-url-polyfill/auto';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { createClient } from '@supabase/supabase-js';

const supabaseUrl = process.env.EXPO_PUBLIC_SUPABASE_URL ?? '';
const supabaseAnonKey = process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY ?? '';

export const supabase = createClient(supabaseUrl, supabaseAnonKey, {
  auth: {
    storage: AsyncStorage,
    autoRefreshToken: true,
    persistSession: true,
    detectSessionInUrl: false,
  },
});

export interface ShopRecord {
  id: string;
  owner_id: string;
  shop_name: string;
  owner_name: string;
  shop_category: string;
  phone: string;
  address: string;
  city: string;
  pincode: string;
  gst_number: string | null;
  upi_id: string | null;
  bank_account_name: string | null;
  bank_account_last4: string | null;
  bank_ifsc: string | null;
  bank_name: string | null;
  next_invoice_number: number;
}

export interface InventoryRecord {
  id: string;
  shop_id: string;
  name: string;
  hindi_alias: string | null;
  sku: string | null;
  category: string;
  unit: string;
  price: number;
  cost_price: number | null;
  stock_qty: number;
  low_stock_threshold: number;
  is_active: boolean;
  updated_at: string;
}

export type PaymentStatus = 'PAID' | 'PENDING' | 'PARTIAL';
export type PaymentMode = 'UPI' | 'CASH' | 'BANK_TRANSFER' | 'CREDIT';

export interface InvoiceRecord {
  id: string;
  shop_id: string;
  invoice_number: number;
  customer_id: string | null;
  customer_name: string;
  customer_phone: string | null;
  subtotal: number;
  tax_amount: number;
  discount: number;
  total_amount: number;
  payment_status: PaymentStatus;
  payment_mode: PaymentMode;
  utr_reference: string | null;
  created_at: string;
}

export interface CustomerRecord {
  id: string;
  shop_id: string;
  name: string;
  phone: string | null;
  total_udhaar: number;
}
