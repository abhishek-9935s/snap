import AsyncStorage from '@react-native-async-storage/async-storage';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';
import {
  supabase,
  type CustomerRecord,
  type InventoryRecord,
  type InvoiceRecord,
  type ShopRecord,
} from '../lib/supabase';

export interface OfflineQueuedBill {
  tempId: string;
  payload: Record<string, unknown>;
  createdAt: string;
}

interface SnapCatalogState {
  shop: ShopRecord | null;
  inventory: InventoryRecord[];
  invoices: InvoiceRecord[];
  customers: CustomerRecord[];
  offlineQueue: OfflineQueuedBill[];
  loading: boolean;
  setShop: (shop: ShopRecord | null) => void;
  fetchAll: () => Promise<void>;
  subscribeRealtime: (shopId: string) => () => void;
  enqueueOfflineBill: (payload: Record<string, unknown>) => void;
  flushOfflineQueue: () => Promise<void>;
  clearAll: () => void;
}

export const useSnapCatalogStore = create<SnapCatalogState>()(
  persist(
    (set, get) => ({
      shop: null,
      inventory: [],
      invoices: [],
      customers: [],
      offlineQueue: [],
      loading: false,

      setShop: (shop) => set({ shop }),

      fetchAll: async () => {
        set({ loading: true });
        try {
          const {
            data: { user },
          } = await supabase.auth.getUser();
          if (!user) {
            set({ loading: false });
            return;
          }

          const { data: shopData } = await supabase
            .from('shops')
            .select(
              'id, owner_id, shop_name, owner_name, shop_category, phone, address, city, pincode, gst_number, upi_id, bank_account_name, bank_account_last4, bank_ifsc, bank_name, next_invoice_number'
            )
            .eq('owner_id', user.id)
            .maybeSingle();

          if (!shopData) {
            set({ shop: null, loading: false });
            return;
          }

          const [invRes, billRes, custRes] = await Promise.all([
            supabase
              .from('inventory_items')
              .select('*')
              .eq('shop_id', shopData.id)
              .eq('is_active', true)
              .order('name'),
            supabase
              .from('invoices')
              .select('*')
              .eq('shop_id', shopData.id)
              .order('created_at', { ascending: false })
              .limit(100),
            supabase
              .from('customers')
              .select('*')
              .eq('shop_id', shopData.id)
              .order('name'),
          ]);

          set({
            shop: shopData as ShopRecord,
            inventory: (invRes.data ?? []) as InventoryRecord[],
            invoices: (billRes.data ?? []) as InvoiceRecord[],
            customers: (custRes.data ?? []) as CustomerRecord[],
            loading: false,
          });
        } catch {
          // Keep cached AsyncStorage state intact when offline
          set({ loading: false });
        }
      },

      subscribeRealtime: (shopId: string) => {
        const channel = supabase
          .channel(`snapcatalog-${shopId}`)
          .on(
            'postgres_changes',
            { event: '*', schema: 'public', table: 'inventory_items', filter: `shop_id=eq.${shopId}` },
            () => {
              get().fetchAll();
            }
          )
          .on(
            'postgres_changes',
            { event: '*', schema: 'public', table: 'invoices', filter: `shop_id=eq.${shopId}` },
            () => {
              get().fetchAll();
            }
          )
          .on(
            'postgres_changes',
            { event: '*', schema: 'public', table: 'customers', filter: `shop_id=eq.${shopId}` },
            () => {
              get().fetchAll();
            }
          )
          .subscribe();

        return () => {
          supabase.removeChannel(channel);
        };
      },

      enqueueOfflineBill: (payload) =>
        set((state) => ({
          offlineQueue: [
            ...state.offlineQueue,
            {
              tempId: `offline-${Date.now()}`,
              payload,
              createdAt: new Date().toISOString(),
            },
          ],
        })),

      flushOfflineQueue: async () => {
        const queue = get().offlineQueue;
        if (queue.length === 0) return;

        const remaining: OfflineQueuedBill[] = [];
        for (const item of queue) {
          const { error } = await supabase.rpc('create_invoice_atomic', item.payload);
          if (error) {
            remaining.push(item);
          }
        }
        set({ offlineQueue: remaining });
        if (remaining.length !== queue.length) {
          await get().fetchAll();
        }
      },

      clearAll: () =>
        set({
          shop: null,
          inventory: [],
          invoices: [],
          customers: [],
          offlineQueue: [],
        }),
    }),
    {
      name: 'snapcatalog-offline-cache-v1',
      storage: createJSONStorage(() => AsyncStorage),
      partialize: (state) => ({
        shop: state.shop,
        inventory: state.inventory,
        invoices: state.invoices,
        customers: state.customers,
        offlineQueue: state.offlineQueue,
      }),
    }
  )
);
