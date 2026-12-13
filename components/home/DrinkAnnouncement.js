import React from 'react';
import { View, Pressable, ScrollView, Image, StyleSheet } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import Text from '../AppText';
import HoloLine from '../HoloLine';
import ProductAtmosphere from '../ProductAtmosphere';
import useProductVisual from '../../hooks/useProductVisual';
import { formatPrice } from '../../data/products';
import { colors, radius, spacing } from '../../theme/tokens';

const PHOTO_FRAME = { fit: 'contain' };

// Анонс новинок: тёмная карточка в цвет первого напитка, как шторка товара.
export default function DrinkAnnouncement({ item, products, onOpenProduct }) {
  const drinks = item.productIds.map(id => products.find(product => product.id === id)).filter(Boolean);
  const visual = useProductVisual(drinks[0] || {}, PHOTO_FRAME);
  if (!drinks.length) return null;
  const single = drinks.length === 1;

  return <View style={styles.card}>
    <ProductAtmosphere visual={visual} />
    <HoloLine height={3} marginHorizontal={0} />
    <View style={styles.copy}>
      <View style={styles.badgeRow}>
        <View style={styles.badge}>
          <Ionicons name="sparkles" size={12} color={colors.textOnDark} />
          <Text style={styles.badgeText}>НОВОЕ В SBL</Text>
        </View>
        {!single && <Text style={styles.count}>{drinks.length} новинки</Text>}
      </View>
      <Text style={styles.title}>{item.title}</Text>
      {!!item.body && <Text style={styles.body}>{item.body}</Text>}
    </View>
    {single
      ? <DrinkTile product={drinks[0]} wide onOpenProduct={onOpenProduct} />
      : <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.drinks}>
          {drinks.map(product => <DrinkTile key={product.id} product={product} onOpenProduct={onOpenProduct} />)}
        </ScrollView>}
  </View>;
}

function DrinkTile({ product, wide = false, onOpenProduct }) {
  const name = product.displayName || product.name;
  return <Pressable onPress={() => onOpenProduct?.(product)} accessibilityRole="button" accessibilityLabel={`Попробовать ${name}`}
    style={({ pressed }) => [styles.tile, wide && styles.tileWide, pressed && styles.pressed]}>
    <View style={[styles.photoWrap, wide && styles.photoWrapWide]}>
      {product.image && <Image source={product.image} style={styles.photo} resizeMode="contain" />}
    </View>
    <View style={[styles.info, wide && styles.infoWide]}>
      <Text style={styles.name} numberOfLines={2}>{name}</Text>
      <View style={styles.footer}>
        {Number.isFinite(product.price) && <Text style={styles.price}>{formatPrice(product.price)}</Text>}
        <View style={styles.go}><Ionicons name="arrow-forward" size={16} color={colors.textOnDark} /></View>
      </View>
    </View>
  </Pressable>;
}

const glass = 'rgba(255,255,255,0.09)';
const glassBorder = 'rgba(255,255,255,0.14)';

const styles = StyleSheet.create({
  card: { borderRadius: radius.xlarge, overflow: 'hidden', marginBottom: spacing.lg, backgroundColor: colors.darkSurface },
  copy: { padding: spacing.xl, paddingBottom: spacing.lg },
  badgeRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: spacing.md },
  badge: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 10, height: 26, borderRadius: radius.pill, backgroundColor: glass, borderWidth: 1, borderColor: glassBorder },
  badgeText: { fontSize: 11, fontWeight: '800', letterSpacing: 1.2, color: colors.textOnDark },
  count: { fontSize: 12, fontWeight: '600', color: colors.textOnDarkFaint },
  title: { fontSize: 28, lineHeight: 33, fontWeight: '800', color: colors.textOnDark, marginBottom: spacing.sm },
  body: { fontSize: 15, lineHeight: 22, color: colors.textOnDarkMuted },
  drinks: { paddingHorizontal: spacing.xl, paddingBottom: spacing.xl, gap: spacing.md },
  tile: { width: 156, borderRadius: radius.medium + 4, backgroundColor: glass, borderWidth: 1, borderColor: glassBorder, overflow: 'hidden' },
  tileWide: { width: 'auto', flexDirection: 'row', alignItems: 'center', marginHorizontal: spacing.xl, marginBottom: spacing.xl },
  pressed: { opacity: 0.8, transform: [{ scale: 0.98 }] },
  photoWrap: { height: 132, padding: spacing.sm, backgroundColor: 'rgba(255,255,255,0.06)' },
  photoWrapWide: { width: 120, height: 148, backgroundColor: 'transparent' },
  photo: { width: '100%', height: '100%' },
  info: { padding: spacing.md },
  infoWide: { flex: 1, paddingLeft: spacing.xs, paddingRight: spacing.lg },
  name: { fontSize: 15, lineHeight: 20, fontWeight: '700', color: colors.textOnDark, minHeight: 40 },
  footer: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: spacing.sm },
  price: { fontSize: 16, fontWeight: '700', color: colors.textOnDark, fontVariant: ['tabular-nums'] },
  go: { width: 34, height: 34, borderRadius: 17, backgroundColor: colors.accent, alignItems: 'center', justifyContent: 'center' },
});
