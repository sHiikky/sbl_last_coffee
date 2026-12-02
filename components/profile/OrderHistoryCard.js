// components/profile/OrderHistoryCard.js
// Карточка одного заказа в истории профиля.
// Фото берём из каталога по id, название — из снимка заказа.
import React, { useRef } from 'react';
import { View, Pressable, TouchableOpacity, Animated, StyleSheet } from 'react-native';
import Text from '../AppText';
import * as Haptics from 'expo-haptics';
import { Ionicons } from '@expo/vector-icons';
import ProductImage from '../ProductImage';
import OrderHistoryDetails from './OrderHistoryDetails';
import { formatPrice, getProductById } from '../../data/products';
import { orderAmount } from '../../lib/orderPresentation';
import { colors, spacing, radius, shadow } from '../../theme/tokens';


function formatDate(dateString) {
  if (!Number.isFinite(Date.parse(dateString))) return '';
  return new Date(dateString).toLocaleDateString('ru-RU', { day: 'numeric', month: 'long', timeZone: 'Asia/Tomsk' });
}

function pluralPositions(n) {
  return n === 1 ? 'позиция' : n < 5 ? 'позиции' : 'позиций';
}

export default function OrderHistoryCard({ order, products = [], onRepeat, expanded, onToggle }) {
  const scale = useRef(new Animated.Value(1)).current;

  const pressIn = () => Animated.timing(scale, { toValue: 0.96, duration: 110, useNativeDriver: true }).start();
  const pressOut = () => Animated.timing(scale, { toValue: 1, duration: 110, useNativeDriver: true }).start();

  const handleRepeat = () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    onRepeat?.(order);
  };

  const firstItem = order.items?.[0];
  const firstProduct = firstItem ? getProductById(products, firstItem.id) : null;
  const itemCount = order.itemCount ?? 0;
  const total = order.receipt ? order.receipt.cashDue : orderAmount(order.total);
  const statusLabels = { new: 'Ожидает подтверждения', accepted: 'Принят', preparing: 'Готовится', ready: 'Готов к выдаче', completed: 'Выдан', cancelled: 'Отменён' };

  return (
    <View style={styles.wrap}>
      <Pressable onPress={onToggle} accessible={false} style={styles.topRow}>
        <Text style={styles.orderNumber} numberOfLines={1}>{order.orderNumber}</Text>
        <Text style={styles.date}>{formatDate(order.createdAt)}</Text>
      </Pressable>

      <View style={styles.body}>
        <Pressable onPress={onToggle} accessible={false}>
          <ProductImage
            source={firstProduct?.image}
            category={firstProduct?.category}
            aspectRatio={1}
            borderRadius={17}
            contentFit="contain"
            style={styles.thumb}
          />
        </Pressable>

        <View style={{ flex: 1, marginLeft: spacing.md }}>
          <Pressable onPress={onToggle} accessible={false}>
            <Text style={styles.productLine} numberOfLines={1}>
              {firstItem?.name || firstProduct?.displayName || firstProduct?.name || 'Заказ SBL'}{itemCount ? ` · ${itemCount} ${pluralPositions(itemCount)}` : ''}
            </Text>
            {!!statusLabels[order.status] && <Text style={styles.status}>{statusLabels[order.status]}</Text>}
          </Pressable>

          <View style={styles.footerRow}>
            {total !== null && <Text style={styles.price}>{formatPrice(total)}</Text>}
            <Animated.View style={{ transform: [{ scale }] }}>
              <TouchableOpacity
                style={styles.repeatButton}
                onPressIn={pressIn}
                onPressOut={pressOut}
                onPress={handleRepeat}
                accessibilityRole="button"
                accessibilityLabel="Повторить заказ"
                hitSlop={6}
              >
                <Text style={styles.repeatButtonText}>Повторить</Text>
              </TouchableOpacity>
            </Animated.View>
          </View>
        </View>
      </View>

      <Pressable onPress={onToggle} style={styles.toggle}
        accessibilityRole="button" accessibilityState={{ expanded }}
        accessibilityLabel={`${expanded ? 'Свернуть' : 'Раскрыть'} заказ ${order.orderNumber || ''}`.trim()}>
        <Text style={styles.toggleText}>{expanded ? 'Свернуть' : 'Детали заказа'}</Text>
        <Ionicons name={expanded ? 'chevron-up' : 'chevron-down'} size={16} color={colors.textSecondary} />
      </Pressable>
      {expanded && <OrderHistoryDetails order={order} />}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    backgroundColor: colors.surfaceElevated,
    borderRadius: radius.large,
    borderWidth: 1,
    borderColor: 'rgba(12,12,12,0.07)',
    padding: spacing.lg,
    ...shadow.level1,
  },
  topRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: spacing.md },
  orderNumber: { fontSize: 13, fontWeight: '600', color: colors.textSecondary },
  date: { fontSize: 12.5, color: colors.textMuted },
  body: { flexDirection: 'row', alignItems: 'center' },
  thumb: { width: 108 },
  productLine: { fontSize: 16, fontWeight: '600', color: colors.textPrimary },
  status: { color: colors.textSecondary, fontSize: 12, marginTop: 5 },
  footerRow: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: spacing.sm, marginTop: spacing.md },
  price: { fontSize: 18, fontWeight: '600', fontVariant: ['tabular-nums'], color: colors.textPrimary },
  repeatButton: {
    minHeight: 42,
    paddingHorizontal: 18,
    borderRadius: radius.pill,
    backgroundColor: colors.accentSoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  repeatButtonText: { fontSize: 14, fontWeight: '600', color: colors.accent },
  toggle: { marginTop: spacing.sm, minHeight: 44, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: spacing.sm },
  toggleText: { fontSize: 13, fontWeight: '600', color: colors.textSecondary },
});
