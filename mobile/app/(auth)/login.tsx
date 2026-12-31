import { useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  Text,
  TextInput,
  View,
} from 'react-native';
import { router } from 'expo-router';
import { Controller, useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { supabase } from '@/lib/supabase';
import { indianPhoneSchema } from '@/lib/validation';

const formSchema = z.object({ phone: indianPhoneSchema });
type FormValues = z.infer<typeof formSchema>;

export default function LoginScreen() {
  const [sending, setSending] = useState(false);
  const {
    control,
    handleSubmit,
    formState: { errors },
  } = useForm<FormValues>({
    resolver: zodResolver(formSchema),
    defaultValues: { phone: '' },
  });

  const onSubmit = async ({ phone }: FormValues) => {
    setSending(true);
    try {
      const e164 = `+91${phone}`;
      const { error } = await supabase.auth.signInWithOtp({
        phone: e164,
        options: { channel: 'sms' },
      });
      if (error) throw error;
      router.push({ pathname: '/(auth)/verify-otp', params: { phone: e164 } });
    } catch (err) {
      Alert.alert(
        'OTP Failed',
        err instanceof Error ? err.message : 'Unable to send OTP. Check Supabase Phone Auth setup.'
      );
    } finally {
      setSending(false);
    }
  };

  return (
    <KeyboardAvoidingView
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      className="flex-1 bg-navy justify-center px-6"
    >
      <View className="mb-8">
        <Text className="text-gold text-xs font-bold tracking-widest mb-2">
          SNAPCATALOG FOR RETAILERS
        </Text>
        <Text className="text-white text-3xl font-bold">Welcome back</Text>
        <Text className="text-slate-300 text-base mt-2">
          Sign in with your mobile number to manage inventory, WhatsApp bills &amp; direct UPI payments.
        </Text>
      </View>

      <View className="bg-white rounded-2xl p-5">
        <Text className="text-navy font-bold text-sm mb-2">Mobile Number (+91)</Text>
        <View className="flex-row items-center border border-slate-300 rounded-xl px-3 bg-slate-50">
          <Text className="text-navy font-bold text-base mr-2">+91</Text>
          <Controller
            control={control}
            name="phone"
            render={({ field: { value, onChange, onBlur } }) => (
              <TextInput
                className="flex-1 py-3.5 text-navy text-base"
                placeholder="9876543210"
                keyboardType="phone-pad"
                maxLength={10}
                value={value}
                onChangeText={(t) => onChange(t.replace(/[^0-9]/g, ''))}
                onBlur={onBlur}
              />
            )}
          />
        </View>
        {errors.phone && (
          <Text className="text-red-600 text-xs mt-1.5">{errors.phone.message}</Text>
        )}

        <Pressable
          onPress={handleSubmit(onSubmit)}
          disabled={sending}
          className="mt-5 bg-emerald rounded-xl py-4 items-center"
        >
          {sending ? (
            <ActivityIndicator color="#FFFFFF" />
          ) : (
            <Text className="text-white font-bold text-base">Send OTP</Text>
          )}
        </Pressable>
      </View>
    </KeyboardAvoidingView>
  );
}
