import { supabase } from './supabaseClient';
import { canonicalModifiers, optionCartKey } from './cartOptions';
import { orderAmount, orderCashDue } from './orderPresentation';

const BASIC_FIELDS = 'id, order_number, created_at, status, total, bonus_redeemed, bonus_earned';
const PICKUP_FIELDS = BASIC_FIELDS + ', pickup_at, pickup_point, customer_name, customer_phone, paid_at';
const FULL_FIELDS = PICKUP_FIELDS + ', subtotal, discount_total, promo_code, reward_applied, reward_discount, bonus_refunded, bonus_settled_at, bonus_cash_paid, bonus_reversed_at, bonus_earned_original';
const BASIC_ITEMS = 'order_items(id, product_id, product_name, quantity, price)';
const FULL_ITEMS = 'order_items(id, product_id, product_name, quantity, price, base_unit_price, modifiers, line_key, preparation_note)';

export function toCustomerOrder(row) {
  // A gift splits a SKU into free and paid lines. Repeat needs their total qty.
  const items = new Map();
  const receiptItems = [];
  for (const line of row.order_items || []) {
    const modifiers = canonicalModifiers(line.modifiers || []);
    const key = line.product_id ? optionCartKey(line.product_id, modifiers, line.preparation_note) : line.id;
    const previous = items.get(key);
    const qty = Number(line.quantity || 0);
    const unitPrice = orderAmount(line.price);
    receiptItems.push({
      key: line.id, name: line.product_name, qty, unitPrice,
      lineTotal: unitPrice === null || !Number.isInteger(qty) || qty < 1 ? null : orderAmount(unitPrice * qty),
      modifiers, preparationNote: line.preparation_note || '',
    });
    items.set(key, {
      key, id: line.product_id, name: line.product_name,
      qty: (previous?.qty || 0) + qty,
      unitPrice: Math.max(previous?.unitPrice || 0, Number(line.price || 0)),
      baseUnitPrice: Number(line.base_unit_price ?? line.price ?? 0), modifiers,
      preparationNote: line.preparation_note || '',
    });
  }
  const lines = [...items.values()];
  const cashDue = orderCashDue(row);
  const redeemed = orderAmount(row.bonus_redeemed);
  return {
    id: row.id, supabaseOrderId: row.id, orderNumber: `№${row.order_number}`,
    createdAt: row.created_at, status: row.status,
    total: Number(row.total || 0) - Number(row.bonus_redeemed || 0),
    earnedBonuses: Number(row.bonus_earned || 0),
    pickupAt: row.pickup_at, pickupPoint: row.pickup_point,
    customerName: row.customer_name, customerPhone: row.customer_phone,
    paidAt: row.paid_at,
    itemCount: lines.reduce((sum, item) => sum + item.qty, 0), items: lines,
    receipt: {
      items: receiptItems,
      subtotal: orderAmount(row.subtotal),
      discount: orderAmount(row.discount_total),
      promoCode: row.promo_code,
      rewardApplied: row.reward_applied === true,
      rewardDiscount: orderAmount(row.reward_discount),
      cashDue,
      paymentRecorded: !!row.paid_at,
      paid: row.paid_at ? (row.bonus_settled_at ? orderAmount(row.bonus_cash_paid) ?? cashDue : cashDue) : null,
      paymentKnown: Object.hasOwn(row, 'paid_at'),
      redeemed,
      refunded: row.bonus_refunded === true ? redeemed : null,
      earned: orderAmount(row.bonus_earned),
      reversed: row.bonus_reversed_at ? orderAmount(row.bonus_earned_original) : null,
    },
  };
}

export async function fetchCustomerOrders(customerId) {
  const read = select => supabase.from('orders').select(select)
    .eq('customer_id', customerId).order('created_at', { ascending: false }).limit(100);
  const missingColumn = error => ['42703', 'PGRST204'].includes(error?.code);
  let { data, error } = await read(FULL_FIELDS + ', ' + FULL_ITEMS);
  if (missingColumn(error)) ({ data, error } = await read(PICKUP_FIELDS + ', ' + FULL_ITEMS));
  if (missingColumn(error)) ({ data, error } = await read(BASIC_FIELDS + ', ' + BASIC_ITEMS));
  if (error) throw error;
  return (data || []).map(toCustomerOrder);
}
