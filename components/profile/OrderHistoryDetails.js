import React from 'react';
import { View, StyleSheet } from 'react-native';
import Text from '../AppText';
import { formatPrice } from '../../data/products';
import { formatAdditions } from '../../lib/cartOptions';
import { orderAmount, orderPickupLabel } from '../../lib/orderPresentation';
import { colors, spacing } from '../../theme/tokens';

function DetailRow({ label, value, strong = false }) {
  return (
    <View style={styles.row}>
      <Text style={[styles.label, strong && styles.strong]}>{label}</Text>
      <Text style={[styles.value, strong && styles.strong]}>{value}</Text>
    </View>
  );
}

export default function OrderHistoryDetails({ order }) {
  const receipt = order.receipt;
  const items = receipt?.items ?? order.items ?? [];
  const cashDue = receipt ? receipt.cashDue : orderAmount(order.total);
  const paymentRecorded = receipt?.paymentRecorded ?? !!order.paidAt;
  const earned = receipt ? receipt.earned : orderAmount(order.earnedBonuses);
  const pickup = orderPickupLabel(null, order);
  const finalWithoutPayment = !paymentRecorded && ['completed', 'cancelled'].includes(order.status);

  return (
    <View style={styles.details}>
      <Text style={styles.heading}>Состав заказа</Text>
      {items.length ? items.map((item, index) => {
        const additions = formatAdditions(item.modifiers || []);
        const qty = item.qty > 0 ? `${item.qty} шт.` : null;
        const each = item.qty > 1 && item.unitPrice != null && item.lineTotal != null
          ? `${qty} × ${formatPrice(item.unitPrice)}` : qty;
        return (
          <View key={item.key || index} style={styles.row}>
            <View style={styles.item}>
              <Text style={styles.itemName}>{item.name || 'Позиция заказа'}</Text>
              {!!each && <Text style={styles.caption}>{each}</Text>}
              {!!additions && <Text style={styles.caption}>Добавки — {additions}</Text>}
              {!!item.preparationNote && <Text style={styles.caption}>Пожелание — {item.preparationNote}</Text>}
            </View>
            {item.lineTotal != null && <Text style={styles.value}>{formatPrice(item.lineTotal)}</Text>}
          </View>
        );
      }) : <Text style={styles.caption}>Состав заказа недоступен.</Text>}

      <View style={styles.section}>
        <Text style={styles.heading}>Оплата и бонусы</Text>
        {receipt?.subtotal != null && <DetailRow label="Сумма до скидок" value={formatPrice(receipt.subtotal)} />}
        {receipt?.promoCode ? <DetailRow label="Промокод" value={receipt.discount > 0
          ? `${receipt.promoCode} · −${formatPrice(receipt.discount)}` : receipt.promoCode} />
          : receipt?.discount > 0 && <DetailRow label="Скидка" value={`−${formatPrice(receipt.discount)}`} />}
        {receipt?.rewardApplied && <DetailRow label="Подарок за серию" value={receipt.rewardDiscount > 0
          ? `−${formatPrice(receipt.rewardDiscount)}` : 'Применён'} />}
        {receipt?.redeemed > 0 && <DetailRow label="Бонусы списаны" value={`−${receipt.redeemed}`} />}
        {receipt?.refunded > 0 && <DetailRow label="Бонусы возвращены" value={`+${receipt.refunded}`} />}
        {earned > 0 && (receipt || paymentRecorded) && <DetailRow label="Бонусы начислены" value={`+${earned}`} />}
        {receipt?.reversed > 0 && <DetailRow label="Начисление отменено" value={`−${receipt.reversed}`} />}
        {paymentRecorded ? <DetailRow strong label="Оплачено" value={receipt?.paid != null
          ? formatPrice(receipt.paid) : 'Сумма недоступна'} /> : finalWithoutPayment ? (
          <>
            {cashDue != null && <DetailRow label="Сумма заказа" value={formatPrice(cashDue)} />}
            <DetailRow strong label="Оплата" value={order.status === 'cancelled' && receipt?.paymentKnown ? 'Не оплачен' : 'Не подтверждена'} />
          </>
        ) : <DetailRow strong label="К оплате при получении" value={cashDue != null ? formatPrice(cashDue) : 'Сумма недоступна'} />}
      </View>

      {!!(order.pickupPoint || pickup) && <View style={styles.section}>
        <Text style={styles.heading}>Самовывоз</Text>
        {!!order.pickupPoint && <Text style={styles.caption}>{order.pickupPoint}</Text>}
        {!!pickup && <Text style={styles.caption}>{pickup}</Text>}
      </View>}
    </View>
  );
}

const styles = StyleSheet.create({
  details: { borderTopWidth: 1, borderTopColor: colors.border, paddingTop: spacing.md, gap: spacing.sm },
  section: { borderTopWidth: 1, borderTopColor: colors.border, marginTop: spacing.xs, paddingTop: spacing.md, gap: spacing.sm },
  heading: { color: colors.textPrimary, fontSize: 15, fontWeight: '700' },
  row: { flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between', gap: spacing.sm },
  item: { flex: 1, minWidth: 0, gap: 2 },
  itemName: { color: colors.textPrimary, fontSize: 14, fontWeight: '600' },
  label: { flex: 1, minWidth: 0, color: colors.textSecondary, fontSize: 13 },
  value: { flexShrink: 1, maxWidth: '52%', color: colors.textPrimary, fontSize: 13, textAlign: 'right', fontVariant: ['tabular-nums'] },
  strong: { color: colors.textPrimary, fontWeight: '700' },
  caption: { color: colors.textSecondary, fontSize: 12, lineHeight: 18 },
});
