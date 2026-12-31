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
import { shopRegistrationSchema } from '@/lib/validation';
import { useSnapCatalogStore } from '@/store/useSnapCatalogStore';

type FormValues = z.infer<typeof shopRegistrationSchema>;

export default function RegisterShopScreen() {
  const [saving, setSaving] = useState(false);
  const fetchAll = useSnapCatalogStore((s) => s.fetchAll);

  const {
    control,
    handleSubmit,
    formState: { errors },
  } = useForm<FormValues>({
    resolver: zodResolver(shopRegistrationSchema),
    defaultValues: {
      shop_name: '',
      owner_name: '',
      shop_category: 'Kirana / General Store',
      address: '',
      city: '',
      pincode: '',
      gst_number: '',
    },
  });

  const onSubmit = async (values: FormValues, goToBankSetup: boolean) => {
    setSaving(true);
    try {
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (!user || !user.phone) {
        throw new Error('Authenticated phone session required.');
      }

      const { error } = await supabase.from('shops').insert({
        owner_id: user.id,
        phone: user.phone.startsWith('+') ? user.phone : `+91${user.phone}`,
        shop_name: values.shop_name,
        owner_name: values.owner_name,
        shop_category: values.shop_category,
        address: values.address,
        city: values.city,
        pincode: values.pincode,
        gst_number: values.gst_number || null,
      });
      if (error) throw error;

      await fetchAll();
      router.replace(goToBankSetup ? '/(tabs)/settings' : '/(tabs)');
    } catch (err) {
      Alert.alert(
        'Registration Failed',
        err instanceof Error ? err.message : 'Unable to save shop profile.'
      );
    } finally {
      setSaving(false);
    }
  };

  return (
    <ScrollView className="flex-1 bg-surface" contentContainerStyle={{ padding: 20, paddingTop: 56 }}>
      <Text className="text-emerald-dark font-bold text-xs tracking-widest">STEP 1 OF 2</Text>
      <Text className="text-navy text-2xl font-bold mt-1">Register Your Shop</Text>
      <Text className="text-slate-600 text-sm mt-1 mb-5">
        These details appear on every bill and WhatsApp invoice.
      </Text>

      <View className="bg-white rounded-2xl p-5 border border-slate-200 gap-3.5">
        {(
          [
            { name: 'shop_name', label: 'Shop Name *', placeholder: 'Enter your shop name' },
            { name: 'owner_name', label: 'Owner Name *', placeholder: 'Owner full name' },
            { name: 'shop_category', label: 'Category *', placeholder: 'Retail / General Store' },
            { name: 'address', label: 'Full Shop Address *', placeholder: 'Street, area, landmark' },
            { name: 'city', label: 'City *', placeholder: 'Enter city' },
            { name: 'pincode', label: 'Pincode *', placeholder: '6-digit pincode' },
            { name: 'gst_number', label: 'GST Number (Optional)', placeholder: '15-character GSTIN' },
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
                  autoCapitalize={field.name === 'gst_number' ? 'characters' : 'words'}
                  keyboardType={field.name === 'pincode' ? 'number-pad' : 'default'}
                  maxLength={field.name === 'pincode' ? 6 : field.name === 'gst_number' ? 15 : undefined}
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
          onPress={handleSubmit((v) => onSubmit(v, true))}
          disabled={saving}
          className="mt-2 bg-emerald rounded-xl py-4 items-center"
        >
          {saving ? (
            <ActivityIndicator color="#FFFFFF" />
          ) : (
            <Text className="text-white font-bold text-base">Save &amp; Add Bank / UPI Now</Text>
          )}
        </Pressable>

        <Pressable
          onPress={handleSubmit((v) => onSubmit(v, false))}
          disabled={saving}
          className="py-3 items-center"
        >
          <Text className="text-slate-600 font-semibold text-sm">Add Bank / UPI Later</Text>
        </Pressable>
      </View>
    </ScrollView>
  );
}
