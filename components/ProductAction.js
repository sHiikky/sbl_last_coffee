import React, { useEffect, useRef } from 'react';
import { Animated, Platform, Pressable, StyleSheet } from 'react-native';

const AnimatedPressable = Animated.createAnimatedComponent(Pressable);
const useNativeDriver = Platform.OS !== 'web';

export default function ProductAction({ reduceMotion, selectionStyle, selected, children, style, ...props }) {
  const scale = useRef(new Animated.Value(1)).current;
  const selection = useRef(new Animated.Value(selected ? 1 : 0)).current;
  useEffect(() => {
    if (reduceMotion || !selectionStyle) {
      selection.setValue(selected ? 1 : 0);
      return;
    }
    const animation = Animated.timing(selection, { toValue: selected ? 1 : 0, duration: 180, useNativeDriver });
    animation.start();
    return () => animation.stop();
  }, [reduceMotion, selected, selection, selectionStyle]);

  const press = toValue => {
    if (reduceMotion) {
      scale.setValue(1);
      return;
    }
    Animated.timing(scale, { toValue, duration: toValue === 1 ? 135 : 80, useNativeDriver }).start();
  };

  return <AnimatedPressable
    {...props}
    style={[style, { transform: [{ scale }] }]}
    onPressIn={() => press(.965)}
    onPressOut={() => press(1)}
  >
    {!!selectionStyle && <Animated.View
      pointerEvents="none"
      style={[StyleSheet.absoluteFill, selectionStyle, { opacity: selection }]}
    />}
    {children}
  </AnimatedPressable>;
}
