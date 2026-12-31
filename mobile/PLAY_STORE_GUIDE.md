# Publishing SnapCatalog to the Google Play Store

Publishing directly to Google Play requires your own **Google Play Developer account** ($25 one-time fee), signing keystore, and store compliance disclosures. Choose either path below:

---

## Option A — Native Expo App (Recommended)

This uses the React Native + Supabase app inside `mobile/`.

### 1. Prerequisites
- Google Play Developer account: https://play.google.com/console
- Expo account: https://expo.dev
- Your published Supabase project (`supabase db push` + Edge Functions deployed)

### 2. Build the Signed Android App Bundle (`.aab`)

```bash
cd mobile
npm install
npm install -g eas-cli
eas login

# Set your Supabase public env vars in EAS Secrets/Environment
eas env:create --name EXPO_PUBLIC_SUPABASE_URL --value "https://YOUR_PROJECT.supabase.co" --environment production
eas env:create --name EXPO_PUBLIC_SUPABASE_ANON_KEY --value "YOUR_ANON_KEY" --environment production

# Build signed .aab for Google Play
eas build --platform android --profile production
```

### 3. First Upload to Google Play Console
1. Open Google Play Console → **Create app** → Name: `SnapCatalog`, Type: **App**, Free.
2. Complete **App content** disclosures:
   - Privacy Policy URL (required for camera/microphone/phone permissions)
   - Data Safety form (Phone number, Shop/Bank details encrypted, Photos/Audio processed server-side)
   - Content rating questionnaire & Target audience
3. Upload store listing assets:
   - App icon: `512 × 512` PNG (ready at `public/pwa-512x512.png`)
   - Feature graphic: `1024 × 500` PNG
   - At least 2 phone screenshots (16:9 or 9:16)
4. Go to **Testing → Internal testing** → Create new release → Upload the `.aab` downloaded from EAS.
5. After testing, promote the release to **Production** (or automate future uploads with `eas submit --platform android --profile production` using a Play service-account JSON key).

---

## Option B — Wrap the Published Web App (Fastest PWA → `.aab`)

1. Publish this web app using AI Studio **Publish** to get a permanent HTTPS production URL.
2. Go to https://www.pwabuilder.com and enter your published URL.
3. Click **Package for stores → Android → Generate Package** to download a signed `.aab` (`assetlinks.json` included).
4. Place the generated `assetlinks.json` at `public/.well-known/assetlinks.json` so the app opens full-screen without the Chrome URL bar.
5. Upload the `.aab` to Google Play Console → **Internal testing → Production**.
