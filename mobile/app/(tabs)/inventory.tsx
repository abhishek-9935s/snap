import { useMemo, useState } from 'react';
import {
  Alert,
  Modal,
  Pressable,
  ScrollView,
  Text,
  TextInput,
  View,
} from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import { Camera, Minus, Plus } from 'lucide-react-native';
import { supabase, type InventoryRecord } from '@/lib/supabase';
import { inventoryItemSchema } from '@/lib/validation';
import { useSnapCatalogStore } from '@/store/useSnapCatalogStore';

export default function InventoryScreen() {
  const { shop, inventory, fetchAll } = useSnapCatalogStore();
  const [search, setSearch] = useState('');
  const [modalOpen, setModalOpen] = useState(false);
  const [name, setName] = useState('');
  const [category, setCategory] = useState('Staples');
  const [unit, setUnit] = useState<'pkt' | 'kg' | 'pcs' | 'litre'>('pkt');
  const [price, setPrice] = useState('');
  const [stockQty, setStockQty] = useState('');

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return inventory.filter(
      (i) =>
        !q ||
        i.name.toLowerCase().includes(q) ||
        (i.hindi_alias ?? '').toLowerCase().includes(q)
    );
  }, [inventory, search]);

  const adjustStock = async (item: InventoryRecord, delta: number) => {
    const next = Math.max(0, Number(item.stock_qty) + delta);
    const { error } = await supabase
      .from('inventory_items')
      .update({ stock_qty: next })
      .eq('id', item.id);
    if (error) {
      Alert.alert('Update Failed', error.message);
      return;
    }
    await fetchAll();
  };

  const handleAddItem = async () => {
    if (!shop) return;
    const parsed = inventoryItemSchema.safeParse({
      name,
      category,
      unit,
      price,
      stock_qty: stockQty,
      low_stock_threshold: 10,
    });
    if (!parsed.success) {
      Alert.alert('Check Input', parsed.error.issues[0].message);
      return;
    }

    const { error } = await supabase.from('inventory_items').insert({
      shop_id: shop.id,
      ...parsed.data,
    });
    if (error) {
      Alert.alert('Save Failed', error.message);
      return;
    }

    setName('');
    setPrice('');
    setStockQty('');
    setModalOpen(false);
    await fetchAll();
  };

  const handleScanBill = async () => {
    const perm = await ImagePicker.requestCameraPermissionsAsync();
    if (!perm.granted) {
      Alert.alert('Camera Needed', 'Allow camera access to scan handwritten kaccha parcha.');
      return;
    }
    const result = await ImagePicker.launchCameraAsync({ base64: true, quality: 0.7 });
    if (result.canceled || !result.assets[0]?.base64) return;

    const { data, error } = await supabase.functions.invoke('parse-entry', {
      body: {
        mode: 'parcha',
        imageBase64: result.assets[0].base64,
        mimeType: result.assets[0].mimeType ?? 'image/jpeg',
        catalog: inventory.map((i) => ({ id: i.id, name: i.name, unit: i.unit, price: i.price })),
      },
    });
    if (error) {
      Alert.alert('Scan Error', error.message);
      return;
    }
    Alert.alert('Bill Parsed', `Found ${data?.result?.items?.length ?? 0} items.`);
  };

  return (
    <View className="flex-1 bg-surface pt-14 px-4">
      <View className="flex-row items-center justify-between mb-3">
        <Text className="text-navy text-2xl font-bold">Inventory</Text>
        <View className="flex-row gap-2">
          <Pressable
            onPress={handleScanBill}
            className="bg-white border border-slate-300 rounded-full px-3 py-2 flex-row items-center gap-1"
          >
            <Camera size={16} color="#0F172A" />
            <Text className="text-navy font-bold text-xs">Scan</Text>
          </Pressable>
          <Pressable
            onPress={() => setModalOpen(true)}
            className="bg-emerald rounded-full px-4 py-2"
          >
            <Text className="text-white font-bold text-xs">+ Add Item</Text>
          </Pressable>
        </View>
      </View>

      <TextInput
        className="border border-slate-300 rounded-xl px-3.5 py-2.5 text-navy bg-white mb-3"
        placeholder="Search English or Hinglish…"
        value={search}
        onChangeText={setSearch}
      />

      <ScrollView contentContainerStyle={{ paddingBottom: 32, gap: 10 }}>
        {filtered.map((item) => {
          const isLow = Number(item.stock_qty) <= Number(item.low_stock_threshold);
          return (
            <View
              key={item.id}
              className="bg-white border border-slate-200 rounded-2xl p-3.5 flex-row items-center justify-between"
            >
              <View className="flex-1 pr-3">
                <Text className="text-navy font-bold text-sm">{item.name}</Text>
                <Text className="text-slate-500 text-xs mt-0.5">
                  ₹{item.price} / {item.unit} · {item.category}
                </Text>
                {isLow && (
                  <Text className="text-red-600 text-xs font-bold mt-1">Low Stock</Text>
                )}
              </View>

              <View className="flex-row items-center bg-slate-100 rounded-full p-1 gap-2">
                <Pressable
                  onPress={() => adjustStock(item, -1)}
                  className="w-8 h-8 rounded-full bg-white items-center justify-center"
                >
                  <Minus size={14} color="#0F172A" />
                </Pressable>
                <Text className="text-navy font-bold text-sm min-w-[32px] text-center">
                  {item.stock_qty}
                </Text>
                <Pressable
                  onPress={() => adjustStock(item, 1)}
                  className="w-8 h-8 rounded-full bg-emerald items-center justify-center"
                >
                  <Plus size={14} color="#FFFFFF" />
                </Pressable>
              </View>
            </View>
          );
        })}
      </ScrollView>

      <Modal visible={modalOpen} transparent animationType="slide">
        <View className="flex-1 bg-black/40 justify-end">
          <View className="bg-white rounded-t-3xl p-5 gap-3">
            <Text className="text-navy text-lg font-bold">Add Inventory Item</Text>
            <TextInput
              className="border border-slate-300 rounded-xl px-3.5 py-3 text-navy"
              placeholder="Item name"
              value={name}
              onChangeText={setName}
            />
            <TextInput
              className="border border-slate-300 rounded-xl px-3.5 py-3 text-navy"
              placeholder="Category (e.g., Staples)"
              value={category}
              onChangeText={setCategory}
            />
            <View className="flex-row gap-2">
              {(['pkt', 'kg', 'pcs', 'litre'] as const).map((u) => (
                <Pressable
                  key={u}
                  onPress={() => setUnit(u)}
                  className={`flex-1 py-2 rounded-xl border items-center ${
                    unit === u ? 'bg-navy border-navy' : 'border-slate-300'
                  }`}
                >
                  <Text className={unit === u ? 'text-white font-bold text-xs' : 'text-navy text-xs'}>
                    {u}
                  </Text>
                </Pressable>
              ))}
            </View>
            <View className="flex-row gap-2">
              <TextInput
                className="flex-1 border border-slate-300 rounded-xl px-3.5 py-3 text-navy"
                placeholder="Rate (₹)"
                keyboardType="numeric"
                value={price}
                onChangeText={setPrice}
              />
              <TextInput
                className="flex-1 border border-slate-300 rounded-xl px-3.5 py-3 text-navy"
                placeholder="Stock qty"
                keyboardType="numeric"
                value={stockQty}
                onChangeText={setStockQty}
              />
            </View>
            <View className="flex-row gap-2 mt-2">
              <Pressable
                onPress={() => setModalOpen(false)}
                className="flex-1 border border-slate-300 rounded-xl py-3.5 items-center"
              >
                <Text className="text-navy font-bold">Cancel</Text>
              </Pressable>
              <Pressable
                onPress={handleAddItem}
                className="flex-1 bg-emerald rounded-xl py-3.5 items-center"
              >
                <Text className="text-white font-bold">Save Item</Text>
              </Pressable>
            </View>
          </View>
        </View>
      </Modal>
    </View>
  );
}
