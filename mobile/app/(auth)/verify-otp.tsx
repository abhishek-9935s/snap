import { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Pressable,
  Text,
  TextInput,
  View,
} from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { supabase } from '@/lib/supabase';
import { otpSchema } from '@/lib/validation';
import { useSnapCatalogStore } from '@/store/useSnapCatalogStore';

export default function VerifyOtpScreen() {
  const { phone } = useLocalSearchParams<{ phone: string }>();
  const [otp, setOtp] = useState('');
  const [verifying, setVerifying] = useState(false);
  const [resendIn, setResendIn] = useState(30);
  const fetchAll = useSnapCatalogStore((s) => s.fetchAll);

  useEffect(() => {
    if (resendIn <= 0) return;
    const t = setInterval(() => setResendIn((s) => Math.max(0, s - 1)), 1000);
    return () => clearInterval(t);
  }, [resendIn]);

  const handleVerify = async () => {
    const parsed = otpSchema.safeParse(otp);
    if (!parsed.success) {
      Alert.alert('Invalid OTP', parsed.error.issues[0].message);
      return;
    }

    setVerifying(true);
    try {
      const { error } = await supabase.auth.verifyOtp({
        phone: phone ?? '',
        token: parsed.data,
        type: 'sms',
      });
      if (error) throw error;

      await fetchAll();
      const shop = useSnapCatalogStore.getState().shop;
      router.replace(shop ? '/(tabs)' : '/(auth)/register-shop');
    } catch (err) {
      Alert.alert(
        'Verification Failed',
        err instanceof Error ? err.message : 'Incorrect OTP. Please try again.'
      );
    } finally {
      setVerifying(false);
    }
  };

  const handleResend = async () => {
    if (resendIn > 0 || !phone) return;
    const { error } = await supabase.auth.signInWithOtp({ phone, options: { channel: 'sms' } });
    if (error) {
      Alert.alert('Resend Failed', error.message);
      return;
    }
    setResendIn(30);
  };

  return (
    <View className="flex-1 bg-navy justify-center px-6">
      <Text className="text-white text-3xl font-bold">Verify OTP</Text>
      <Text className="text-slate-300 text-base mt-2 mb-6">
        Enter the 6-digit code sent to {phone}
      </Text>

      <View className="bg-white rounded-2xl p-5">
        <TextInput
          className="border border-slate-300 rounded-xl py-4 text-center text-2xl font-bold tracking-[12px] text-navy bg-slate-50"
          keyboardType="number-pad"
          maxLength={6}
          textContentType="oneTimeCode"
          autoComplete="sms-otp"
          value={otp}
          onChangeText={(t) => setOtp(t.replace(/[^0-9]/g, ''))}
          placeholder="••••••"
        />

        <Pressable
          onPress={handleVerify}
          disabled={verifying}
          className="mt-5 bg-emerald rounded-xl py-4 items-center"
        >
          {verifying ? (
            <ActivityIndicator color="#FFFFFF" />
          ) : (
            <Text className="text-white font-bold text-base">Verify &amp; Continue</Text>
          )}
        </Pressable>

        <Pressable onPress={handleResend} disabled={resendIn > 0} className="mt-4 items-center">
          <Text className={`text-sm font-semibold ${resendIn > 0 ? 'text-slate-400' : 'text-emerald-dark'}`}>
            {resendIn > 0 ? `Resend OTP in ${resendIn}s` : 'Resend OTP'}
          </Text>
        </Pressable>
      </View>
    </View>
  );
}
