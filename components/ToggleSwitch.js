// components/ToggleSwitch.js
// Переключатель 52×32 в стиле приложения: серый трек → оранжевый акцент,
// белый бегунок 26×26. Свой, а не системный Switch, чтобы на iOS, Android и
// в вебе выглядел одинаково.
import React, { useEffect, useRef } from 'react';
import { Animated, Easing, Platform, Pressable, StyleSheet, View } from 'react-native';
import * as Haptics from 'expo-haptics';
import { colors } from '../theme/tokens';
import useMotionPreference from '../hooks/useMotionPreference';

export default function ToggleSwitch({ value, onValueChange, disabled = false, accessibilityLabel }) {
  const progress = useRef(new Animated.Value(value ? 1 : 0)).current;
  const { reduceMotion } = useMotionPreference();

  useEffect(() => {
    const toValue = value ? 1 : 0;
    if (reduceMotion) {
      progress.setValue(toValue);
      return;
    }
    const animation = Animated.timing(progress, {
      toValue, duration: 235, easing: Easing.inOut(Easing.cubic), useNativeDriver: Platform.OS !== 'web',
    });
    animation.start();
    return () => animation.stop();
  }, [value, progress, reduceMotion]);

  const thumbX = progress.interpolate({ inputRange: [0, 1], outputRange: [0, 20] });

  return (
    <Pressable
      onPress={() => {
        if (disabled) return;
        Haptics.selectionAsync();
        onValueChange?.(!value);
      }}
      disabled={disabled}
      hitSlop={{ top: 6, bottom: 6, left: 6, right: 6 }}
      accessibilityRole="switch"
      accessibilityState={{ checked: !!value, disabled }}
      accessibilityLabel={accessibilityLabel}
      style={disabled && styles.disabled}
    >
      <View style={styles.track}>
        <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, styles.activeTrack, { opacity: progress }]} />
        <Animated.View style={[styles.thumb, { transform: [{ translateX: thumbX }] }]} />
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  track: { width: 52, height: 32, borderRadius: 16, justifyContent: 'center', paddingHorizontal: 3, backgroundColor: colors.disabled },
  activeTrack: { borderRadius: 16, backgroundColor: colors.accent },
  thumb: {
    width: 26,
    height: 26,
    borderRadius: 13,
    backgroundColor: colors.surface2,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.25,
    shadowRadius: 3,
    elevation: 2,
  },
  disabled: { opacity: 0.5 },
});
