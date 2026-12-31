export type ActiveTab = 'scan' | 'inventory' | 'bill';

export type InventoryCategory =
  | 'Staples'
  | 'Oils & Dairy'
  | 'Snacks & Drinks'
  | 'Household';

export interface InventoryItem {
  id: string;
  name: string;
  hindiAlias?: string;
  category: InventoryCategory;
  unit: string;
  price: number;
  stock: number;
  lowStockThreshold: number;
  updatedAt: number;
}

export interface ParsedStockUpdate {
  id: string;
  matchedInventoryId?: string;
  name: string;
  quantityDelta: number;
  unit: string;
  rate: number;
  previousStock?: number;
  category: InventoryCategory;
}

export interface BillLineItem {
  id: string;
  inventoryId?: string;
  name: string;
  quantity: number;
  unit: string;
  rate: number;
}

export interface ParsedBillDraft {
  customerName: string;
  items: BillLineItem[];
  total: number;
}

export interface ParsedEntry {
  id: string;
  source: 'voice' | 'parcha';
  rawText: string;
  supplierName?: string;
  imagePreview?: string;
  createdAt: number;
  stockUpdates: ParsedStockUpdate[];
  billDraft?: ParsedBillDraft;
  status: 'pending' | 'confirmed';
}

export interface EntryLogItem {
  name: string;
  detail: string;
  amount?: number;
}

export interface EntryLog {
  id: string;
  type: 'parcha' | 'voice' | 'bill';
  title: string;
  subtitle: string;
  createdAt: number;
  amountLabel?: string;
  statusLabel?: string;
  items: EntryLogItem[];
}

export type PaymentMode = 'upi' | 'cash' | 'bank_transfer' | 'udhaar';
export type PaymentStatus = 'PAID' | 'PENDING' | 'PARTIAL';

export interface SavedBill {
  id: string;
  invoiceNo: string;
  customerName: string;
  customerPhone?: string;
  items: BillLineItem[];
  subtotal: number;
  discount: number;
  total: number;
  paymentMode: PaymentMode;
  paymentStatus?: PaymentStatus;
  utrReference?: string;
  createdAt: number;
}

export interface StoreProfile {
  storeName: string;
  ownerName?: string;
  shopCategory?: string;
  address?: string;
  city: string;
  pincode?: string;
  gstNumber?: string;
  upiId: string;
  bankName?: string;
  bankAccountName?: string;
  bankAccountLast4?: string;
  bankIfsc?: string;
  phone: string;
  freeQuotaRemaining: number;
  freeQuotaLimit: number;
  nextInvoiceNum: number;
}
