import { useEffect } from 'react';
import { ActivityIndicator, Text, View } from 'react-native';
import { router } from 'expo-router';
import { supabase } from '@/lib/supabase';
import { useSnapCatalogStore } from '@/store/useSnapCatalogStore';

export default function SplashIndex() {
  const fetchAll = useSnapCatalogStore((s) => s.fetchAll);

  useEffect(() => {
    let active = true;
    (async () => {
      const {
        data: { session },
      } = await supabase.auth.getSession();

      if (!active) return;
      if (!session) {
        router.replace('/(auth)/login');
        return;
      }

      await fetchAll();
      const shop = useSnapCatalogStore.getState().shop;
      if (!active) return;
      router.replace(shop ? '/(tabs)' : '/(auth)/register-shop');
    })();

    return () => {
      active = false;
    };
  }, [fetchAll]);

  return (
    <View className="flex-1 bg-navy items-center justify-center px-8">
      <View className="w-16 h-16 rounded-2xl bg-emerald items-center justify-center mb-4">
        <Text className="text-navy text-2xl font-bold">SC</Text>
      </View>
      <Text className="text-white text-3xl font-bold tracking-tight">SnapCatalog</Text>
      <Text className="text-gold text-xs font-semibold mt-1 tracking-wide">
        AI INVENTORY · DIRECT UPI BILLING
      </Text>
      <ActivityIndicator color="#10B981" size="large" className="mt-8" />
    </View>
  );
}
