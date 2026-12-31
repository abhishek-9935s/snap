import 'dotenv/config';
import express from 'express';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { GoogleGenAI } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT || 3000);
const isProduction = process.env.NODE_ENV === 'production';

// Shared Gemini client for text, multimodal OCR, and structured extraction
const ai = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
  httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
});

// Dedicated v1beta client for audio transcription (gemini-3.5-transcribe)
const audioAi = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
  apiVersion: 'v1beta',
  httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
});

interface InventoryHint {
  id: string;
  name: string;
  hindiAlias?: string;
  unit: string;
  price: number;
  stock: number;
  category: string;
}

const PARCHA_SCHEMA = {
  type: 'object',
  properties: {
    supplierName: {
      type: 'string',
      description: 'Supplier, wholesaler, or shop name written at the top of the bill/parcha.',
    },
    dateText: {
      type: 'string',
      description: 'Date written on the slip, or empty string if absent.',
    },
    transcriptSummary: {
      type: 'string',
      description: 'A short natural summary of what was read from the slip.',
    },
    items: {
      type: 'array',
      description: 'List of line items parsed from the handwritten bill or invoice.',
      items: {
        type: 'object',
        properties: {
          matchedInventoryId: {
            type: 'string',
            description: 'Matching inventory item id from the provided catalog, or empty string if new.',
          },
          name: {
            type: 'string',
            description: 'Clean product name including pack size.',
          },
          quantity: {
            type: 'number',
            description: 'Numeric quantity purchased/listed.',
          },
          unit: {
            type: 'string',
            description: 'Unit such as pkt, bag, btl, kg, box, pcs.',
          },
          rate: {
            type: 'number',
            description: 'Per-unit price in INR.',
          },
          lineTotal: {
            type: 'number',
            description: 'Total amount for this line in INR.',
          },
          category: {
            type: 'string',
            description: 'One of: Staples, Oils & Dairy, Snacks & Drinks, Household.',
          },
        },
        required: ['name', 'quantity', 'unit', 'rate', 'lineTotal', 'category'],
      },
    },
    billTotal: {
      type: 'number',
      description: 'Grand total amount in INR written on the slip or sum of line items.',
    },
  },
  required: ['supplierName', 'transcriptSummary', 'items', 'billTotal'],
};

const VOICE_SCHEMA = {
  type: 'object',
  properties: {
    summary: {
      type: 'string',
      description: 'Short plain-language Hinglish/English summary of the parsed instruction.',
    },
    stockUpdates: {
      type: 'array',
      description: 'Items to add or update in store inventory stock.',
      items: {
        type: 'object',
        properties: {
          matchedInventoryId: {
            type: 'string',
            description: 'Matching inventory item id from the catalog, or empty string if new item.',
          },
          name: {
            type: 'string',
            description: 'Clean product name with pack size if mentioned.',
          },
          quantityDelta: {
            type: 'number',
            description: 'Positive number to add to stock, or negative number to deduct.',
          },
          unit: {
            type: 'string',
            description: 'Unit such as pkt, bag, btl, kg, box, pcs.',
          },
          rate: {
            type: 'number',
            description: 'Unit price in INR (use catalog price if not spoken).',
          },
          category: {
            type: 'string',
            description: 'One of: Staples, Oils & Dairy, Snacks & Drinks, Household.',
          },
        },
        required: ['name', 'quantityDelta', 'unit', 'rate', 'category'],
      },
    },
    billDraft: {
      type: 'object',
      description: 'Customer bill requested in the command, if any.',
      properties: {
        hasBill: {
          type: 'boolean',
          description: 'True only if the speaker asked to create/make a bill for a customer.',
        },
        customerName: {
          type: 'string',
          description: 'Customer name mentioned, or empty string if unspecified.',
        },
        items: {
          type: 'array',
          items: {
            type: 'object',
            properties: {
              matchedInventoryId: {
                type: 'string',
                description: 'Matching inventory item id or empty string.',
              },
              name: {
                type: 'string',
                description: 'Item name on the customer bill.',
              },
              quantity: {
                type: 'number',
                description: 'Quantity sold.',
              },
              unit: {
                type: 'string',
                description: 'Unit such as pkt, kg, btl, pcs.',
              },
              rate: {
                type: 'number',
                description: 'Unit price in INR.',
              },
            },
            required: ['name', 'quantity', 'unit', 'rate'],
          },
        },
        requestedTotal: {
          type: 'number',
          description: 'Total bill amount mentioned by speaker in INR, or 0 if not explicitly stated.',
        },
      },
      required: ['hasBill', 'customerName', 'items', 'requestedTotal'],
    },
  },
  required: ['summary', 'stockUpdates', 'billDraft'],
};

function formatCatalogContext(inventory: unknown): string {
  if (!Array.isArray(inventory) || inventory.length === 0) {
    return 'Catalog is currently empty.';
  }
  const safeList = (inventory as InventoryHint[]).slice(0, 60);
  return safeList
    .map(
      (item) =>
        `id="${String(item.id)}" | name="${String(item.name)}" | alias="${String(item.hindiAlias ?? '')}" | unit="${String(item.unit)}" | price=₹${Number(item.price) || 0} | stock=${Number(item.stock) || 0} | cat="${String(item.category)}"`
    )
    .join('\n');
}

function getFriendlyApiError(err: unknown): { status: number; message: string } {
  const raw = err instanceof Error ? err.message : String(err);
  const lower = raw.toLowerCase();

  if (lower.includes('api_key_invalid') || lower.includes('permission_denied') || lower.includes('403')) {
    return {
      status: 403,
      message: 'Please check your Gemini API key in Settings > Secrets and try again.',
    };
  }
  if (lower.includes('resource_exhausted') || lower.includes('429') || lower.includes('quota')) {
    return {
      status: 429,
      message: 'AI rate limit or quota reached. Please wait a moment or check your billing tier in Settings > Secrets.',
    };
  }
  if (!process.env.GEMINI_API_KEY) {
    return {
      status: 500,
      message: 'GEMINI_API_KEY is not configured on the server. Add it in Settings > Secrets.',
    };
  }
  return {
    status: 500,
    message: raw || 'Unable to process AI request right now. Please try again.',
  };
}

function stripDataUrlPrefix(input: string): { base64: string; detectedMime?: string } {
  const match = input.match(/^data:([^;]+);base64,(.+)$/s);
  if (match) {
    return { detectedMime: match[1], base64: match[2].trim() };
  }
  return { base64: input.trim() };
}

async function createServer() {
  const app = express();
  app.use(express.json({ limit: '15mb' }));

  app.get('/api/health', (_req, res) => {
    res.json({ status: 'ok', hasKey: Boolean(process.env.GEMINI_API_KEY) });
  });

  app.post('/api/ai/parse-parcha', async (req, res) => {
    try {
      const { imageBase64, mimeType, inventory } = req.body ?? {};
      if (!imageBase64 || typeof imageBase64 !== 'string') {
        res.status(400).json({ error: 'Please provide a bill or parcha image to scan.' });
        return;
      }

      const { base64, detectedMime } = stripDataUrlPrefix(imageBase64);
      const finalMime = (typeof mimeType === 'string' && mimeType) || detectedMime || 'image/jpeg';

      const catalogText = formatCatalogContext(inventory);

      const interaction = await ai.interactions.create({
        model: 'gemini-helium',
        system_instruction:
          'You are an accurate Indian kirana store OCR and inventory assistant. Read handwritten or printed kaccha parcha (wholesale/retail grocery bills in English, Hindi, or Hinglish). Match every item against the provided store catalog whenever it is the same product and pack size, returning its exact matchedInventoryId. If an item is not in the catalog, return matchedInventoryId as empty string. Ensure lineTotal = quantity * rate whenever clearly readable, and compute billTotal accurately. Never invent items not visible on the slip.',
        input: [
          {
            type: 'image',
            mime_type: finalMime,
            data: base64,
          },
          {
            type: 'text',
            text: `Extract all grocery items, supplier name, date, rates, and total from this kaccha parcha.\n\nExisting Store Catalog:\n${catalogText}`,
          },
        ],
        generation_config: {
          thinking_level: 'low',
        },
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema: PARCHA_SCHEMA,
        },
        store: false,
      });

      const rawText = interaction.output_text?.trim();
      if (!rawText) {
        res.status(502).json({ error: 'AI returned an empty response while reading the bill. Try a clearer photo.' });
        return;
      }

      const parsed = JSON.parse(rawText);
      res.json({ parsed });
    } catch (err) {
      const friendly = getFriendlyApiError(err);
      console.error('parse-parcha error:', err);
      res.status(friendly.status).json({ error: friendly.message });
    }
  });

  app.post('/api/ai/parse-voice', async (req, res) => {
    try {
      const { audioBase64, mimeType, transcriptText, inventory } = req.body ?? {};
      let transcript = typeof transcriptText === 'string' ? transcriptText.trim() : '';

      if (!transcript && audioBase64 && typeof audioBase64 === 'string') {
        const { base64, detectedMime } = stripDataUrlPrefix(audioBase64);
        const rawMime = (typeof mimeType === 'string' && mimeType) || detectedMime || 'audio/webm';
        // Normalize codec suffix like "audio/webm;codecs=opus" -> "audio/webm"
        const cleanMime = rawMime.split(';')[0].trim() || 'audio/webm';

        const transcribeInteraction = await audioAi.interactions.create({
          model: 'gemini-3.5-transcribe',
          input: [
            {
              type: 'audio',
              mime_type: cleanMime,
              data: base64,
            },
            {
              type: 'text',
              text: 'Transcribe this Indian shopkeeper voice command accurately in Hinglish (Roman Hindi/English) or Hindi, preserving product names, quantities, customer names, and rupee amounts.',
            },
          ],
          store: false,
        });

        transcript = transcribeInteraction.output_text?.trim() || '';
      }

      if (!transcript) {
        res.status(400).json({
          error: 'Could not detect any speech or command text. Please try speaking clearly or typing your entry.',
        });
        return;
      }

      const catalogText = formatCatalogContext(inventory);

      const interaction = await ai.interactions.create({
        model: 'gemini-helium',
        system_instruction:
          'You are a Hinglish and Hindi voice-entry parser for a local retail store. Parse the shopkeeper command into (1) stockUpdates (items to add/update in inventory; use positive quantityDelta for adding stock like "add kar de", "aaya", "stock mein daalo", and negative only if explicitly removing damaged/missing stock) and (2) billDraft (ONLY when the speaker asks to make a bill/parcha for a customer like "bill bana de", "ke naam likh do"). Understand Hindi numbers and aliases (namak = salt, cheeni = sugar, tel = oil, atta = flour, chawal = rice, doodh = milk, chai = tea). Match catalog items precisely by matchedInventoryId when possible. If the speaker asks for a bill with a lump-sum amount without naming every item, set requestedTotal to that amount so the store owner can review.',
        input: `Shopkeeper command:\n"${transcript}"\n\nExisting Store Catalog:\n${catalogText}`,
        generation_config: {
          thinking_level: 'low',
        },
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema: VOICE_SCHEMA,
        },
        store: false,
      });

      const rawText = interaction.output_text?.trim();
      if (!rawText) {
        res.status(502).json({ error: 'AI returned an empty response while parsing your voice command.' });
        return;
      }

      const parsed = JSON.parse(rawText);
      res.json({ transcript, parsed });
    } catch (err) {
      const friendly = getFriendlyApiError(err);
      console.error('parse-voice error:', err);
      res.status(friendly.status).json({ error: friendly.message });
    }
  });

  if (!isProduction) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      const indexFile = path.join(distPath, 'index.html');
      if (fs.existsSync(indexFile)) {
        res.sendFile(indexFile);
      } else {
        res.status(404).send('Build output not found. Run npm run build first.');
      }
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`SnapCatalog server listening on http://localhost:${PORT}`);
  });
}

createServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
