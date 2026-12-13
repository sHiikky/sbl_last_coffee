// Нижняя панель для свайп-вкладок. Повторяет вид прежней панели.
import React from 'react';
import { View, Pressable, StyleSheet, useWindowDimensions } from 'react-native';
import Text from '../components/AppText';
import { colors } from '../theme/tokens';
import { fontFamilies } from '../theme/fontFaces';

export default function SwipeTabBar({ state, descriptors, navigation, jumpTo, height, bottomInset, fontsReady }) {
  const { width } = useWindowDimensions();
  const wide = width >= 768;

  return (
    <View accessibilityRole="tablist" style={[styles.bar, { height, paddingBottom: Math.max(bottomInset, 4) }]}>
      {state.routes.map((route, index) => {
        const { options } = descriptors[route.key];
        const focused = state.index === index;
        const color = focused ? colors.accent : colors.textSecondary;
        const onPress = () => {
          const event = navigation.emit({ type: 'tabPress', target: route.key, canPreventDefault: true });
          // jumpTo сразу запускает перелистывание, состояние обновляется следом.
          if (!focused && !event.defaultPrevented) jumpTo(route.key);
        };
        return (
          <Pressable
            key={route.key}
            onPress={onPress}
            accessibilityRole="tab"
            aria-selected={focused}
            accessibilityLabel={options.tabBarLabel}
            style={[styles.item, wide && styles.itemWide]}
          >
            {options.tabBarIcon?.({ focused, color })}
            <Text
              numberOfLines={1}
              maxFontSizeMultiplier={1.3}
              style={[
                styles.label,
                wide && styles.labelWide,
                { color, fontFamily: fontsReady ? fontFamilies[600] : undefined, fontWeight: fontsReady ? 'normal' : '600' },
              ]}
            >
              {options.tabBarLabel}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  bar: {
    flexDirection: 'row',
    paddingTop: 4,
    backgroundColor: 'rgba(255,255,255,0.96)',
    borderTopColor: colors.border,
    borderTopWidth: 1,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: -8 },
    shadowOpacity: 0.045,
    shadowRadius: 18,
    elevation: 8,
  },
  item: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  itemWide: { flexDirection: 'row' },
  label: { fontSize: 12, lineHeight: 16, marginTop: 4 },
  labelWide: { marginTop: 0, marginLeft: 12 },
});
