// Плюсик/минус добавки с анимацией: плюсик крутится и пружинит, минус и счётчик
// выезжают, цифра подпрыгивает при каждом изменении, подсветка строки плавно гаснет.
import React, { useEffect, useRef, useState } from 'react';
import { Animated, Easing, Platform, StyleSheet, View } from 'react-native';
import * as Haptics from 'expo-haptics';
import { Ionicons } from '@expo/vector-icons';
import ProductAction from './ProductAction';
import Text from './AppText';

const useNativeDriver = Platform.OS !== 'web';

export function AdditionGlow({ active, reduceMotion, color }) {
  const glow = useRef(new Animated.Value(active ? 1 : 0)).current;
  useEffect(() => {
    if (reduceMotion) { glow.setValue(active ? 1 : 0); return undefined; }
    const animation = Animated.timing(glow, { toValue: active ? 1 : 0, duration: 260, easing: Easing.out(Easing.cubic), useNativeDriver });
    animation.start();
    return () => animation.stop();
  }, [active, reduceMotion, glow]);
  return <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, { backgroundColor: color, opacity: glow }]} />;
}

export default function AdditionStepper({ count, atLimit, reduceMotion, name, textColor, onAdd, onRemove, styles }) {
  const visible = count > 0;
  const [mounted, setMounted] = useState(visible);
  const reveal = useRef(new Animated.Value(visible ? 1 : 0)).current;
  const spin = useRef(new Animated.Value(0)).current;
  const pop = useRef(new Animated.Value(1)).current;
  const bump = useRef(new Animated.Value(1)).current;
  const spins = useRef(0);
  const previousCount = useRef(count);

  useEffect(() => {
    if (visible) setMounted(true);
    if (reduceMotion) { reveal.setValue(visible ? 1 : 0); if (!visible) setMounted(false); return undefined; }
    const animation = visible
      ? Animated.spring(reveal, { toValue: 1, damping: 16, stiffness: 220, mass: .8, useNativeDriver })
      : Animated.timing(reveal, { toValue: 0, duration: 180, easing: Easing.in(Easing.quad), useNativeDriver });
    animation.start(({ finished }) => { if (finished && !visible) setMounted(false); });
    return () => animation.stop();
  }, [visible, reduceMotion, reveal]);

  useEffect(() => {
    const before = previousCount.current;
    previousCount.current = count;
    if (reduceMotion || count === before || count === 0) return;
    bump.setValue(count > before ? 1.45 : .7);
    Animated.spring(bump, { toValue: 1, damping: 9, stiffness: 260, mass: .6, useNativeDriver }).start();
  }, [count, reduceMotion, bump]);

  const add = () => {
    if (!reduceMotion) {
      spins.current += 1;
      Animated.spring(spin, { toValue: spins.current, damping: 14, stiffness: 180, mass: .7, useNativeDriver }).start();
      pop.setValue(.72);
      Animated.spring(pop, { toValue: 1, damping: 7, stiffness: 300, mass: .5, useNativeDriver }).start();
      void Haptics.selectionAsync().catch(() => {});
    }
    onAdd();
  };

  const rotate = spin.interpolate({ inputRange: [0, 1], outputRange: ['0deg', '90deg'], extrapolate: 'extend' });
  const slide = {
    opacity: reveal.interpolate({ inputRange: [0, .6, 1], outputRange: [0, 1, 1], extrapolate: 'clamp' }),
    transform: [
      { translateX: reveal.interpolate({ inputRange: [0, 1], outputRange: [22, 0] }) },
      { scale: reveal.interpolate({ inputRange: [0, 1], outputRange: [.6, 1] }) },
    ],
  };

  return <View style={styles.additionControls}>
    {mounted && <Animated.View style={[styles.additionControls, slide]} pointerEvents={visible ? 'auto' : 'none'}>
      <ProductAction reduceMotion={reduceMotion} onPress={onRemove} style={styles.countButton} accessibilityRole="button" accessibilityLabel={`Убрать добавку ${name}`}>
        <Ionicons name="remove" size={18} color={textColor} />
      </ProductAction>
      <Animated.View style={{ transform: [{ scale: bump }] }}><Text style={styles.additionCount}>{count || 1}</Text></Animated.View>
    </Animated.View>}
    <ProductAction
      reduceMotion={reduceMotion}
      disabled={atLimit}
      onPress={add}
      style={[styles.countButton, atLimit && styles.dimmed]}
      accessibilityRole="button"
      accessibilityLabel={`Добавить добавку ${name}`}
      accessibilityState={{ disabled: atLimit }}
    >
      <Animated.View style={[styles.additionPlus, visible && styles.additionPlusActive, { transform: [{ scale: pop }, { rotate }] }]}>
        <Ionicons name="add" size={18} color={textColor} />
      </Animated.View>
    </ProductAction>
  </View>;
}
