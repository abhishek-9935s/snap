// Supabase Edge Function: razorpay-payment-link
// Optional hook when a shop owner enables Razorpay Payment Links / Route
// for automated bank settlement and instant payment verification.
// Deploy: supabase functions deploy razorpay-payment-link

import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

function hexFromBytes(bytes: Uint8Array): string {
  return Array.from(bytes)
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

function timingSafeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) {
    diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  }
  return diff === 0;
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }

  const url = new URL(req.url);
  const supabaseUrl = Deno.env.get('SUPABASE_URL') ?? '';
  const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '';

  // 1. Webhook endpoint: verifies Razorpay HMAC-SHA256 signature and marks invoice PAID
  if (url.pathname.endsWith('/webhook')) {
    const webhookSecret = Deno.env.get('RAZORPAY_WEBHOOK_SECRET') ?? '';
    const signature = req.headers.get('x-razorpay-signature') ?? '';
    const rawBody = await req.text();

    if (!webhookSecret || !signature) {
      return new Response(JSON.stringify({ error: 'Missing webhook signature config' }), {
        status: 400,
        headers: { 'Content-Type': 'application/json' },
      });
    }

    const key = await crypto.subtle.importKey(
      'raw',
      new TextEncoder().encode(webhookSecret),
      { name: 'HMAC', hash: 'SHA-256' },
      false,
      ['sign']
    );
    const mac = await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(rawBody));
    const expected = hexFromBytes(new Uint8Array(mac));

    if (!timingSafeEqual(expected, signature)) {
      return new Response(JSON.stringify({ error: 'Invalid signature' }), {
        status: 401,
        headers: { 'Content-Type': 'application/json' },
      });
    }

    const event = JSON.parse(rawBody);
    if (event.event === 'payment_link.paid') {
      const linkEntity = event.payload?.payment_link?.entity;
      const invoiceId = linkEntity?.notes?.invoice_id;
      const paymentId = event.payload?.payment?.entity?.acquirer_data?.upi_transaction_id || event.payload?.payment?.entity?.id;

      if (invoiceId) {
        const admin = createClient(supabaseUrl, serviceKey);
        await admin
          .from('invoices')
          .update({
            payment_status: 'PAID',
            payment_mode: 'UPI',
            utr_reference: paymentId ?? null,
          })
          .eq('id', invoiceId);
      }
    }

    return new Response(JSON.stringify({ received: true }), {
      headers: { 'Content-Type': 'application/json' },
    });
  }

  // 2. Authenticated link creation endpoint
  try {
    const authHeader = req.headers.get('Authorization');
    const rzpKey = Deno.env.get('RAZORPAY_KEY_ID') ?? '';
    const rzpSecret = Deno.env.get('RAZORPAY_KEY_SECRET') ?? '';
    if (!authHeader) {
      return new Response(JSON.stringify({ error: 'Unauthorized' }), {
        status: 401,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }
    if (!rzpKey || !rzpSecret) {
      return new Response(
        JSON.stringify({ error: 'Razorpay credentials not configured. Direct UPI QR remains active.' }),
        { status: 501, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    const supabase = createClient(supabaseUrl, Deno.env.get('SUPABASE_ANON_KEY') ?? '', {
      global: { headers: { Authorization: authHeader } },
    });
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) {
      return new Response(JSON.stringify({ error: 'Unauthorized' }), {
        status: 401,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    const { invoice_id } = await req.json();
    const { data: invoice, error } = await supabase
      .from('invoices')
      .select('id, invoice_number, total_amount, customer_name, customer_phone')
      .eq('id', invoice_id)
      .single();

    if (error || !invoice) {
      return new Response(JSON.stringify({ error: 'Invoice not found' }), {
        status: 404,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    const authBasic = btoa(`${rzpKey}:${rzpSecret}`);
    const rzpRes = await fetch('https://api.razorpay.com/v1/payment_links', {
      method: 'POST',
      headers: {
        Authorization: `Basic ${authBasic}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        amount: Math.round(Number(invoice.total_amount) * 100),
        currency: 'INR',
        description: `SnapCatalog Invoice #${invoice.invoice_number}`,
        customer: {
          name: invoice.customer_name,
          ...(invoice.customer_phone ? { contact: invoice.customer_phone } : {}),
        },
        notify: { sms: Boolean(invoice.customer_phone), email: false },
        notes: { invoice_id: invoice.id },
      }),
    });

    const linkData = await rzpRes.json();
    if (!rzpRes.ok) {
      return new Response(JSON.stringify({ error: linkData?.error?.description || 'Razorpay error' }), {
        status: rzpRes.status,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    await supabase
      .from('invoices')
      .update({
        razorpay_link_id: linkData.id,
        razorpay_link_url: linkData.short_url,
      })
      .eq('id', invoice.id);

    return new Response(
      JSON.stringify({ payment_link_id: linkData.id, short_url: linkData.short_url }),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  } catch (err) {
    console.error('razorpay-payment-link error:', err);
    return new Response(JSON.stringify({ error: 'Failed to create payment link' }), {
      status: 500,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  }
});
