import { z } from 'zod';

export const indianPhoneSchema = z
  .string()
  .trim()
  .regex(/^[6-9][0-9]{9}$/, 'Enter a valid 10-digit Indian mobile number');

export const otpSchema = z
  .string()
  .trim()
  .regex(/^[0-9]{6}$/, 'Enter the 6-digit OTP sent to your phone');

export const upiIdSchema = z
  .string()
  .trim()
  .regex(
    /^[a-zA-Z0-9._-]{2,256}@[a-zA-Z]{2,64}$/,
    'Enter a valid UPI ID (e.g., shopname@okicici)'
  );

export const ifscSchema = z
  .string()
  .trim()
  .toUpperCase()
  .regex(/^[A-Z]{4}0[A-Z0-9]{6}$/, 'IFSC must be 11 characters (e.g., SBIN0001234)');

export const gstSchema = z
  .string()
  .trim()
  .toUpperCase()
  .refine(
    (val) => val === '' || /^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z]{1}[1-9A-Z]{1}Z[0-9A-Z]{1}$/.test(val),
    'Enter a valid 15-character GSTIN or leave blank'
  );

export const shopRegistrationSchema = z.object({
  shop_name: z.string().trim().min(2, 'Shop name is required'),
  owner_name: z.string().trim().min(2, 'Owner name is required'),
  shop_category: z.string().trim().min(2, 'Select a shop category'),
  address: z.string().trim().min(4, 'Full shop address is required'),
  city: z.string().trim().min(2, 'City is required'),
  pincode: z.string().trim().regex(/^[1-9][0-9]{5}$/, 'Enter a valid 6-digit pincode'),
  gst_number: gstSchema.optional().default(''),
});

export const bankUpiSchema = z
  .object({
    upi_id: z.union([z.literal(''), upiIdSchema]),
    bank_name: z.string().trim().optional().default(''),
    bank_account_name: z.string().trim().optional().default(''),
    bank_account_number: z
      .string()
      .trim()
      .refine((v) => v === '' || /^[0-9]{9,18}$/.test(v), 'Account number must be 9-18 digits'),
    bank_account_confirm: z.string().trim().optional().default(''),
    bank_ifsc: z.union([z.literal(''), ifscSchema]),
  })
  .refine(
    (data) =>
      data.bank_account_number === '' ||
      data.bank_account_number === data.bank_account_confirm,
    {
      message: 'Account numbers do not match',
      path: ['bank_account_confirm'],
    }
  );

export const inventoryItemSchema = z.object({
  name: z.string().trim().min(1, 'Item name is required'),
  sku: z.string().trim().optional().default(''),
  category: z.string().trim().min(1, 'Category is required'),
  unit: z.enum(['pcs', 'kg', 'g', 'pkt', 'packet', 'litre', 'btl', 'bag', 'box', 'jar']),
  price: z.coerce.number().min(0, 'Price must be 0 or more'),
  cost_price: z.coerce.number().min(0).optional(),
  stock_qty: z.coerce.number().min(0, 'Stock cannot be negative'),
  low_stock_threshold: z.coerce.number().min(0).default(10),
});
