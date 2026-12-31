# SnapCatalog — Expo React Native + Supabase Setup Guide

Cross-platform Android & iOS mobile app for local Indian retailers built with **Expo SDK 52**, **TypeScript**, **NativeWind**, **Expo Router**, **Zod**, **Zustand**, **AsyncStorage**, and **Supabase** (PostgreSQL + Auth + Realtime + Edge Functions).

## Folder Structure

```
mobile/
  app/
    _layout.tsx              # Auth gate + Splash + Expo Router stack
    index.tsx                # Splash & redirect
    (auth)/
      login.tsx              # +91 Phone OTP login
      verify-otp.tsx         # 6-digit OTP verification + resend timer
      register-shop.tsx      # Mandatory first-time shop onboarding
    (tabs)/
      _layout.tsx            # Bottom tab navigation
      index.tsx              # Real-time Home Dashboard + Quick Actions
      billing.tsx            # Quick Billing + Dynamic UPI QR + PDF + WhatsApp
      inventory.tsx          # Realtime Inventory CRUD + AI Scan/Voice hook
      settings.tsx           # Shop Profile + Encrypted Bank & UPI Setup
  src/
    lib/
      supabase.ts            # Supabase client + TypeScript models
      validation.ts          # Zod schemas (Phone, OTP, UPI, IFSC, GST, Item)
      billing.ts             # NPCI UPI URI, expo-print PDF, expo-sharing WhatsApp
    store/
      useSnapCatalogStore.ts # Zustand + AsyncStorage offline cache + Realtime
supabase/
  migrations/
    20261231000001_snapcatalog_schema.sql
  functions/
    save-bank-details/index.ts
    razorpay-payment-link/index.ts
    parse-entry/index.ts
```

## 1. Environment Variables

Copy `.env.example` to `.env`:

```bash
cp .env.example .env
```

Fill in:
- `EXPO_PUBLIC_SUPABASE_URL`
- `EXPO_PUBLIC_SUPABASE_ANON_KEY`

## 2. Supabase CLI Setup

```bash
# Install & authenticate CLI
npm install -g supabase
supabase login

# Link to your project
supabase link --project-ref YOUR_PROJECT_REF

# Push database schema, RLS policies, atomic RPC, and Realtime publications
supabase db push

# Configure server-only Edge Function secrets (never placed in Expo client!)
supabase secrets set BANK_ENCRYPTION_KEY="$(openssl rand -base64 32)"
supabase secrets set GEMINI_API_KEY="YOUR_GEMINI_API_KEY"
# Optional Razorpay Payment Links / Route
supabase secrets set RAZORPAY_KEY_ID="rzp_live_xxx"
supabase secrets set RAZORPAY_KEY_SECRET="YOUR_SECRET"
supabase secrets set RAZORPAY_WEBHOOK_SECRET="YOUR_WEBHOOK_SECRET"

# Deploy Edge Functions
supabase functions deploy save-bank-details
supabase functions deploy razorpay-payment-link
supabase functions deploy parse-entry
```

## 3. Enable Phone OTP Auth in Supabase

1. Open **Supabase Dashboard → Authentication → Providers → Phone**.
2. Enable Phone sign-in and connect **Twilio** or **MSG91** (or configure a Firebase Phone Auth token exchange hook).
3. For local testing, add a test phone number + fixed OTP under **Test Phone Numbers**.

## 4. Run Locally

```bash
cd mobile
npm install
npx expo start
```

## 5. Build Android APK / iOS IPA with EAS Build

```bash
npm install -g eas-cli
eas login
eas build:configure

# Android APK (preview/internal testing)
eas build --platform android --profile preview

# Production store builds
eas build --platform android --profile production
eas build --platform ios --profile production
```
