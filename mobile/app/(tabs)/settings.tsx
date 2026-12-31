import { useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Pressable,
  ScrollView,
  Text,
  TextInput,
  View,
} from 'react-native';
import { router } from 'expo-router';
import { Controller, useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { supabase } from '@/lib/supabase';
import { bankUpiSchema } from '@/lib/validation';
import { useSnapCatalogStore } from '@/store/useSnapCatalogStore';

type BankFormValues = z.infer<typeof bankUpiSchema>;

export default function SettingsScreen() {
  const { shop, fetchAll, clearAll } = useSnapCatalogStore();
  const [saving, setSaving] = useState(false);

  const {
    control,
    handleSubmit,
    formState: { errors },
  } = useForm<BankFormValues>({
    resolver: zodResolver(bankUpiSchema),
    defaultValues: {
      upi_id: shop?.upi_id ?? '',
      bank_name: shop?.bank_name ?? '',
      bank_account_name: shop?.bank_account_name ?? '',
      bank_account_number: '',
      bank_account_confirm: '',
      bank_ifsc: shop?.bank_ifsc ?? '',
    },
  });

  const onSaveBank = async (values: BankFormValues) => {
    setSaving(true);
    try {
      const { error } = await supabase.functions.invoke('save-bank-details', {
        body: {
          upi_id: values.upi_id,
          bank_name: values.bank_name,
          bank_account_name: values.bank_account_name,
          bank_account_number: values.bank_account_number,
          bank_ifsc: values.bank_ifsc,
        },
      });
      if (error) throw error;
      await fetchAll();
      Alert.alert('Saved Securely', 'Your UPI & encrypted bank details have been updated.');
    } catch (err) {
      Alert.alert(
        'Save Failed',
        err instanceof Error ? err.message : 'Unable to save payment settings.'
      );
    } finally {
      setSaving(false);
    }
  };

  const handleSignOut = async () => {
    await supabase.auth.signOut();
    clearAll();
    router.replace('/(auth)/login');
  };

  return (
    <ScrollView
      className="flex-1 bg-surface"
      contentContainerStyle={{ padding: 16, paddingTop: 52, paddingBottom: 40, gap: 16 }}
    >
      <View>
        <Text className="text-navy text-2xl font-bold">Shop Profile &amp; Bank</Text>
        <Text className="text-slate-500 text-xs mt-0.5">
          {shop?.shop_name} · {shop?.phone} {shop?.gst_number ? `· GST ${shop.gst_number}` : ''}
        </Text>
      </View>

      <View className="bg-white border border-slate-200 rounded-2xl p-5 gap-3.5">
        <View>
          <Text className="text-navy font-bold text-base">Direct-to-Owner UPI &amp; Bank</Text>
          <Text className="text-slate-500 text-xs mt-0.5">
            Zero-commission payments go straight to your bank account. Account numbers are encrypted server-side.
          </Text>
          {shop?.bank_account_last4 && (
            <Text className="text-emerald-dark font-semibold text-xs mt-1">
              Saved account ending in •••• {shop.bank_account_last4}
            </Text>
          )}
        </View>

        {(
          [
            { name: 'upi_id', label: 'Real UPI ID (VPA)', placeholder: 'shopname@okicici' },
            { name: 'bank_name', label: 'Bank Name', placeholder: 'State Bank of India' },
            { name: 'bank_account_name', label: 'Account Holder Name', placeholder: 'Rajesh Gupta' },
            { name: 'bank_account_number', label: 'Account Number', placeholder: '9–18 digits', secure: true },
            { name: 'bank_account_confirm', label: 'Confirm Account Number', placeholder: 'Re-enter account number' },
            { name: 'bank_ifsc', label: 'IFSC Code (11 chars)', placeholder: 'SBIN0001234', caps: true },
          ] as const
        ).map((field) => (
          <View key={field.name}>
            <Text className="text-navy font-semibold text-sm mb-1">{field.label}</Text>
            <Controller
              control={control}
              name={field.name}
              render={({ field: { value, onChange, onBlur } }) => (
                <TextInput
                  className="border border-slate-300 rounded-xl px-3.5 py-3 text-navy bg-slate-50"
                  placeholder={field.placeholder}
                  secureTextEntry={'secure' in field && field.secure}
                  autoCapitalize={'caps' in field && field.caps ? 'characters' : 'none'}
                  keyboardType={
                    field.name.includes('account_number') || field.name.includes('confirm')
                      ? 'number-pad'
                      : 'default'
                  }
                  value={value ?? ''}
                  onChangeText={onChange}
                  onBlur={onBlur}
                />
              )}
            />
            {errors[field.name] && (
              <Text className="text-red-600 text-xs mt-1">{errors[field.name]?.message}</Text>
            )}
          </View>
        ))}

        <Pressable
          onPress={handleSubmit(onSaveBank)}
          disabled={saving}
          className="mt-2 bg-emerald rounded-xl py-4 items-center"
        >
          {saving ? (
            <ActivityIndicator color="#FFFFFF" />
          ) : (
            <Text className="text-white font-bold text-base">Save Bank &amp; UPI Details</Text>
          )}
        </Pressable>
      </View>

      <Pressable
        onPress={handleSignOut}
        className="bg-red-50 border border-red-200 rounded-xl py-3.5 items-center"
      >
        <Text className="text-red-700 font-bold text-sm">Sign Out</Text>
      </Pressable>
    </ScrollView>
  );
}
