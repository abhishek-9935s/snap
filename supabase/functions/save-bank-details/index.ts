// Supabase Edge Function: save-bank-details
// Encrypts bank_account_number using AES-GCM (key stored in Edge Function secret BANK_ENCRYPTION_KEY)
// and stores only ciphertext + last4 in public.shops for the authenticated owner.
// Deploy: supabase functions deploy save-bank-details

import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

const UPI_REGEX = /^[a-zA-Z0-9._-]{2,256}@[a-zA-Z]{2,64}$/;
const IFSC_REGEX = /^[A-Z]{4}0[A-Z0-9]{6}$/;

async function encryptAccountNumber(plain: string, base64Key: string): Promise<string> {
  const keyBytes = Uint8Array.from(atob(base64Key), (c) => c.charCodeAt(0));
  const cryptoKey = await crypto.subtle.importKey('raw', keyBytes, 'AES-GCM', false, ['encrypt']);
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const cipher = await crypto.subtle.encrypt(
    { name: 'AES-GCM', iv },
    cryptoKey,
    new TextEncoder().encode(plain)
  );
  const packed = new Uint8Array(iv.length + cipher.byteLength);
  packed.set(iv, 0);
  packed.set(new Uint8Array(cipher), iv.length);
  return btoa(String.fromCharCode(...packed));
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }

  try {
    const authHeader = req.headers.get('Authorization');
    if (!authHeader) {
      return new Response(JSON.stringify({ error: 'Missing Authorization header' }), {
        status: 401,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    const supabaseUrl = Deno.env.get('SUPABASE_URL') ?? '';
    const supabaseAnonKey = Deno.env.get('SUPABASE_ANON_KEY') ?? '';
    const encryptionKey = Deno.env.get('BANK_ENCRYPTION_KEY') ?? '';
    if (!encryptionKey) {
      return new Response(JSON.stringify({ error: 'Server encryption key not configured' }), {
        status: 500,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    const supabase = createClient(supabaseUrl, supabaseAnonKey, {
      global: { headers: { Authorization: authHeader } },
    });

    const {
      data: { user },
      error: authErr,
    } = await supabase.auth.getUser();
    if (authErr || !user) {
      return new Response(JSON.stringify({ error: 'Unauthorized' }), {
        status: 401,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    const body = await req.json();
    const upiId = String(body.upi_id ?? '').trim();
    const bankName = String(body.bank_name ?? '').trim();
    const accountName = String(body.bank_account_name ?? '').trim();
    const accountNumber = String(body.bank_account_number ?? '').replace(/\s+/g, '');
    const ifsc = String(body.bank_ifsc ?? '').trim().toUpperCase();

    if (upiId && !UPI_REGEX.test(upiId)) {
      return new Response(JSON.stringify({ error: 'Invalid UPI ID format (e.g., shopname@okicici)' }), {
        status: 400,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }
    if (ifsc && !IFSC_REGEX.test(ifsc)) {
      return new Response(JSON.stringify({ error: 'Invalid 11-character IFSC code' }), {
        status: 400,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }
    if (accountNumber && !/^[0-9]{9,18}$/.test(accountNumber)) {
      return new Response(JSON.stringify({ error: 'Account number must be 9 to 18 digits' }), {
        status: 400,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    const encryptedAccount = accountNumber
      ? await encryptAccountNumber(accountNumber, encryptionKey)
      : null;
    const last4 = accountNumber ? accountNumber.slice(-4) : null;

    const { data, error } = await supabase
      .from('shops')
      .update({
        upi_id: upiId || null,
        bank_name: bankName || null,
        bank_account_name: accountName || null,
        bank_account_number: encryptedAccount,
        bank_account_last4: last4,
        bank_ifsc: ifsc || null,
      })
      .eq('owner_id', user.id)
      .select('id, upi_id, bank_name, bank_account_name, bank_account_last4, bank_ifsc')
      .single();

    if (error) throw error;

    return new Response(JSON.stringify({ shop: data }), {
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  } catch (err) {
    console.error('save-bank-details error:', err);
    return new Response(JSON.stringify({ error: 'Failed to save bank details' }), {
      status: 500,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  }
});
