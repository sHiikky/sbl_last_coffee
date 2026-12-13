import React from 'react';
import { View, StyleSheet } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import Svg, { Defs, RadialGradient, Stop, Rect } from 'react-native-svg';

export default function ProductAtmosphere({ visual }) {
  return <View pointerEvents="none" style={StyleSheet.absoluteFill} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
    <LinearGradient colors={visual.base} start={{x:1,y:0}} end={{x:.15,y:1}} style={StyleSheet.absoluteFill} />
    <Svg width="100%" height="100%" style={StyleSheet.absoluteFill}>
      <Defs>
        <RadialGradient id="productAtmosphereGlow" cx="55%" cy="15%" rx="62%" ry="37%">
          <Stop offset="0" stopColor={visual.glow} stopOpacity=".42" />
          <Stop offset=".48" stopColor={visual.glow} stopOpacity=".18" />
          <Stop offset="1" stopColor={visual.glow} stopOpacity="0" />
        </RadialGradient>
      </Defs>
      <Rect width="100%" height="100%" fill="url(#productAtmosphereGlow)" />
    </Svg>
  </View>;
}
