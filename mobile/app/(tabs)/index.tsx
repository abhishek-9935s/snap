import { useMemo } from 'react';
import { Pressable, RefreshControl, ScrollView, Text, View } from 'react-native';
import { router } from 'expo-router';
import { Camera, Mic, PackagePlus, Receipt } from 'lucide-react-native';
import { useSnapCatalogStore } from '@/store/useSnapCatalogStore';

export default function HomeDashboardScreen() {
  const { shop, inventory, invoices, offlineQueue, loading, fetchAll } =
    useSnapCatalogStore();

  const kpis = useMemo(() => {
    const todayKey = new Date().toISOString().slice(0, 10);
    const todaySales = invoices
      .filter((inv) => inv.created_at.slice(0, 10) === todayKey)
      .reduce((sum, inv) => sum + Number(inv.total_amount), 0);

    const pendingUdhaar = invoices
      .filter((inv) => inv.payment_status !== 'PAID')
      .reduce((sum, inv) => sum + Number(inv.total_amount), 0);

    const lowStock = inventory.filter(
      (item) => Number(item.stock_qty) <= Number(item.low_stock_threshold)
    ).length;

    return {
      todaySales,
      pendingUdhaar,
      totalItems: inventory.length,
      lowStock,
    };
  }, [inventory, invoices]);

  return (
    <ScrollView
      className="flex-1 bg-surface"
      refreshControl={<RefreshControl refreshing={loading} onRefresh={fetchAll} />}
      contentContainerStyle={{ padding: 16, paddingTop: 52, paddingBottom: 32 }}
    >
      <View className="flex-row items-center justify-between mb-5">
        <View>
          <Text className="text-navy text-2xl font-bold">{shop?.shop_name ?? 'SnapCatalog'}</Text>
          <Text className="text-slate-500 text-xs mt-0.5">
            {shop?.city ?? 'Offline-first'} · {offlineQueue.length > 0 ? `${offlineQueue.length} pending sync` : 'Realtime synced'}
          </Text>
        </View>
        {!shop?.upi_id && (
          <Pressable
            onPress={() => router.push('/(tabs)/settings')}
            className="bg-amber-100 border border-amber-300 px-3 py-1.5 rounded-full"
          >
            <Text className="text-amber-800 text-xs font-bold">Add UPI ID</Text>
          </Pressable>
        )}
      </View>

      {/* Live KPI Cards */}
      <View className="flex-row flex-wrap gap-3 mb-5">
        <View className="w-[48%] bg-navy rounded-2xl p-4">
          <Text className="text-slate-300 text-xs font-semibold">Today&apos;s Sales</Text>
          <Text className="text-white text-2xl font-bold mt-1">
            ₹{Math.round(kpis.todaySales).toLocaleString('en-IN')}
          </Text>
        </View>
        <View className="w-[48%] bg-white border border-slate-200 rounded-2xl p-4">
          <Text className="text-slate-500 text-xs font-semibold">Pending Udhaar</Text>
          <Text className="text-amber-600 text-2xl font-bold mt-1">
            ₹{Math.round(kpis.pendingUdhaar).toLocaleString('en-IN')}
          </Text>
        </View>
        <View className="w-[48%] bg-white border border-slate-200 rounded-2xl p-4">
          <Text className="text-slate-500 text-xs font-semibold">Total Items</Text>
          <Text className="text-navy text-2xl font-bold mt-1">{kpis.totalItems}</Text>
        </View>
        <Pressable
          onPress={() => router.push('/(tabs)/inventory')}
          className="w-[48%] bg-red-50 border border-red-200 rounded-2xl p-4"
        >
          <Text className="text-red-700 text-xs font-semibold">Low Stock Alerts</Text>
          <Text className="text-red-700 text-2xl font-bold mt-1">{kpis.lowStock}</Text>
        </Pressable>
      </View>

      {/* Quick Actions */}
      <Text className="text-navy font-bold text-base mb-3">Quick Actions</Text>
      <View className="flex-row flex-wrap gap-3 mb-6">
        <Pressable
          onPress={() => router.push('/(tabs)/billing')}
          className="w-[48%] bg-emerald rounded-2xl p-4 gap-2"
        >
          <Receipt color="#FFFFFF" size={24} />
          <Text className="text-white font-bold text-base">Quick Bill</Text>
          <Text className="text-emerald-50 text-xs">UPI QR &amp; WhatsApp</Text>
        </Pressable>
        <Pressable
          onPress={() => router.push('/(tabs)/inventory')}
          className="w-[48%] bg-white border border-slate-200 rounded-2xl p-4 gap-2"
        >
          <Camera color="#0F172A" size={24} />
          <Text className="text-navy font-bold text-base">Scan Bill</Text>
          <Text className="text-slate-500 text-xs">Handwritten parcha</Text>
        </Pressable>
        <Pressable
          onPress={() => router.push('/(tabs)/inventory')}
          className="w-[48%] bg-white border border-slate-200 rounded-2xl p-4 gap-2"
        >
          <Mic color="#059669" size={24} />
          <Text className="text-navy font-bold text-base">Voice Add</Text>
          <Text className="text-slate-500 text-xs">Hinglish commands</Text>
        </Pressable>
        <Pressable
          onPress={() => router.push('/(tabs)/inventory')}
          className="w-[48%] bg-white border border-slate-200 rounded-2xl p-4 gap-2"
        >
          <PackagePlus color="#0F172A" size={24} />
          <Text className="text-navy font-bold text-base">Add Item</Text>
          <Text className="text-slate-500 text-xs">Update catalog stock</Text>
        </Pressable>
      </View>

      {/* Recent Invoices */}
      <Text className="text-navy font-bold text-base mb-2">Recent Bills</Text>
      {invoices.length === 0 ? (
        <View className="bg-white border border-slate-200 rounded-2xl p-6 items-center">
          <Text className="text-slate-500 text-sm">No bills yet. Create your first Quick Bill.</Text>
        </View>
      ) : (
        <View className="gap-2">
          {invoices.slice(0, 6).map((inv) => (
            <View
              key={inv.id}
              className="bg-white border border-slate-200 rounded-xl p-3.5 flex-row items-center justify-between"
            >
              <View>
                <Text className="text-navy font-bold text-sm">
                  {inv.customer_name} · INV-{inv.invoice_number}
                </Text>
                <Text className="text-slate-500 text-xs mt-0.5">
                  {inv.payment_mode} · {inv.payment_status}
                  {inv.utr_reference ? ` · UTR ${inv.utr_reference}` : ''}
                </Text>
              </View>
              <Text className="text-navy font-bold text-base">
                ₹{Math.round(Number(inv.total_amount)).toLocaleString('en-IN')}
              </Text>
            </View>
          ))}
        </View>
      )}
    </ScrollView>
  );
}
