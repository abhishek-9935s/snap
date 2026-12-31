import { useEffect } from 'react';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { supabase } from '@/lib/supabase';
import { useSnapCatalogStore } from '@/store/useSnapCatalogStore';

export default function RootLayout() {
  const { shop, fetchAll, subscribeRealtime, flushOfflineQueue } = useSnapCatalogStore();

  useEffect(() => {
    const { data: sub } = supabase.auth.onAuthStateChange((_event, session) => {
      if (session) {
        fetchAll().then(() => flushOfflineQueue());
      }
    });
    return () => {
      sub.subscription.unsubscribe();
    };
  }, [fetchAll, flushOfflineQueue]);

  useEffect(() => {
    if (!shop?.id) return;
    return subscribeRealtime(shop.id);
  }, [shop?.id, subscribeRealtime]);

  return (
    <>
      <StatusBar style="light" />
      <Stack screenOptions={{ headerShown: false }}>
        <Stack.Screen name="index" />
        <Stack.Screen name="(auth)" />
        <Stack.Screen name="(tabs)" />
      </Stack>
    </>
  );
}
