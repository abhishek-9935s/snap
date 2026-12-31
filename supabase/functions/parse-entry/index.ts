// Supabase Edge Function: parse-entry
// Server-side AI proxy for handwritten kaccha parcha OCR and Hinglish voice parsing.
// Keeps GEMINI_API_KEY strictly in Supabase Edge Function secrets.
// Deploy: supabase functions deploy parse-entry

import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }

  try {
    const authHeader = req.headers.get('Authorization');
    if (!authHeader) {
      return new Response(JSON.stringify({ error: 'Unauthorized' }), {
        status: 401,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    const supabase = createClient(
      Deno.env.get('SUPABASE_URL') ?? '',
      Deno.env.get('SUPABASE_ANON_KEY') ?? '',
      { global: { headers: { Authorization: authHeader } } }
    );
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) {
      return new Response(JSON.stringify({ error: 'Unauthorized' }), {
        status: 401,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    const geminiKey = Deno.env.get('GEMINI_API_KEY') ?? '';
    if (!geminiKey) {
      return new Response(JSON.stringify({ error: 'GEMINI_API_KEY not configured in Edge Function secrets.' }), {
        status: 500,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    const { mode, transcript, imageBase64, mimeType, catalog } = await req.json();

    const inputParts: Record<string, unknown>[] = [];
    if (mode === 'parcha' && imageBase64) {
      inputParts.push({
        type: 'image',
        mime_type: mimeType || 'image/jpeg',
        data: imageBase64,
      });
      inputParts.push({
        type: 'text',
        text: `Read this Indian kirana kaccha parcha and return JSON { items: [{ name, qty, unit, rate }], total }. Existing catalog: ${JSON.stringify(catalog ?? [])}`,
      });
    } else if (transcript) {
      inputParts.push({
        type: 'text',
        text: `Parse this Hinglish shopkeeper command into JSON { stockUpdates: [{ name, qtyDelta, unit, rate }], billDraft: { customerName, items: [{ name, qty, unit, rate }] } | null }. Command: "${transcript}". Catalog: ${JSON.stringify(catalog ?? [])}`,
      });
    } else {
      return new Response(JSON.stringify({ error: 'Provide transcript or imageBase64' }), {
        status: 400,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    const aiRes = await fetch(
      'https://generativelanguage.googleapis.com/v1beta/interactions',
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-goog-api-key': geminiKey,
        },
        body: JSON.stringify({
          model: 'gemini-helium',
          input: inputParts,
          response_format: { type: 'text', mime_type: 'application/json' },
          store: false,
        }),
      }
    );

    const payload = await aiRes.json();
    if (!aiRes.ok) {
      return new Response(JSON.stringify({ error: payload?.error?.message || 'AI parsing error' }), {
        status: aiRes.status,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    return new Response(JSON.stringify({ result: JSON.parse(payload.output_text || '{}') }), {
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  } catch (err) {
    console.error('parse-entry error:', err);
    return new Response(JSON.stringify({ error: 'Unable to parse entry' }), {
      status: 500,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  }
});
