import type {
  EntryLog,
  InventoryItem,
  ParsedEntry,
  SavedBill,
  StoreProfile,
} from '../types';

export const LOGO_URL = '/src/assets/images/snapcatalog_logo_1798708241716.jpg';

export const EMPTY_STORE_PROFILE: StoreProfile = {
  storeName: 'My Store',
  ownerName: '',
  shopCategory: 'Retail Store',
  address: '',
  city: '',
  pincode: '',
  gstNumber: '',
  upiId: '',
  bankName: '',
  bankAccountName: '',
  bankAccountLast4: '',
  bankIfsc: '',
  phone: '',
  freeQuotaRemaining: 30,
  freeQuotaLimit: 30,
  nextInvoiceNum: 1001,
};

export const EMPTY_INVENTORY: InventoryItem[] = [];
export const EMPTY_PARSED_ENTRY: ParsedEntry | null = null;
export const EMPTY_ENTRIES: EntryLog[] = [];
export const EMPTY_SAVED_BILLS: SavedBill[] = [];
