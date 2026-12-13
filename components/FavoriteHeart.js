// Сердечко избранного: при добавлении пружинит, закрашивается и «взрывается»
// кольцом с искрами, при удалении коротко сжимается.
import React, { useEffect, useRef } from 'react';
import { Animated, Easing, Platform, StyleSheet, View } from 'react-native';
import * as Haptics from 'expo-haptics';
import { Ionicons } from '@expo/vector-icons';

const useNativeDriver = Platform.OS !== 'web';
const SPARKS = [0, 60, 120, 180, 240, 300];
export const HEART_COLOR = '#FF5A6E';

export default function FavoriteHeart({ active, size = 21, color, reduceMotion }) {
  const scale = useRef(new Animated.Value(1)).current;
  const burst = useRef(new Animated.Value(1)).current;
  const fill = useRef(new Animated.Value(active ? 1 : 0)).current;
  const previous = useRef(active);

  useEffect(() => {
    const changed = previous.current !== active;
    previous.current = active;
    if (!changed) return;
    if (reduceMotion) { fill.setValue(active ? 1 : 0); return; }
    if (active) {
      void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
      scale.setValue(.55); burst.setValue(0);
      Animated.parallel([
        Animated.spring(scale, { toValue: 1, damping: 6, stiffness: 260, mass: .6, useNativeDriver }),
        Animated.timing(burst, { toValue: 1, duration: 520, easing: Easing.out(Easing.cubic), useNativeDriver }),
        Animated.timing(fill, { toValue: 1, duration: 160, useNativeDriver }),
      ]).start();
    } else {
      scale.setValue(.8);
      Animated.parallel([
        Animated.spring(scale, { toValue: 1, damping: 10, stiffness: 300, mass: .5, useNativeDriver }),
        Animated.timing(fill, { toValue: 0, duration: 140, useNativeDriver }),
      ]).start();
    }
  }, [active, reduceMotion, scale, burst, fill]);

  const ring = {
    opacity: burst.interpolate({ inputRange: [0, .15, 1], outputRange: [0, .9, 0] }),
    transform: [{ scale: burst.interpolate({ inputRange: [0, 1], outputRange: [.3, 1.9] }) }],
  };
  const sparkOpacity = burst.interpolate({ inputRange: [0, .2, .7, 1], outputRange: [0, 1, .8, 0] });
  const sparkDistance = burst.interpolate({ inputRange: [0, 1], outputRange: [size * .35, size * 1.15] });

  return <View style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }} pointerEvents="none">
    <Animated.View style={[styles.ring, { width: size * 1.3, height: size * 1.3, borderRadius: size, borderColor: HEART_COLOR }, ring]} />
    {SPARKS.map(angle => <Animated.View key={angle} style={[styles.spark, { opacity: sparkOpacity, transform: [
      { rotate: `${angle}deg` }, { translateY: Animated.multiply(sparkDistance, -1) },
    ] }]} />)}
    <Animated.View style={{ transform: [{ scale }] }}>
      <Ionicons name="heart-outline" size={size} color={color} />
      <Animated.View style={[StyleSheet.absoluteFill, { opacity: fill }]}>
        <Ionicons name="heart" size={size} color={HEART_COLOR} />
      </Animated.View>
    </Animated.View>
  </View>;
}

const styles = StyleSheet.create({
  ring: { position: 'absolute', borderWidth: 2 },
  spark: { position: 'absolute', width: 4, height: 4, borderRadius: 2, backgroundColor: HEART_COLOR },
});
