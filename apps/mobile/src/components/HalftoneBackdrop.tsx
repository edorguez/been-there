import React, { useId } from "react";
import { View } from "react-native";
import Svg, {
  Circle,
  Defs,
  LinearGradient,
  Pattern,
  RadialGradient,
  Rect,
  Stop,
} from "react-native-svg";
import { useUnistyles } from "react-native-unistyles";

import { styles } from "./HalftoneBackdrop.styles";

/**
 * Signature Halftone Cyan editorial backdrop driven purely by Unistyles theme tokens.
 * Changing ACTIVE_BRAND_PRESET automatically re-tints gradients and dot matrix density.
 */
export function HalftoneBackdrop() {
  const { theme } = useUnistyles();
  const uid = useId().replace(/[^a-zA-Z0-9]/g, "");
  const dotColor =
    theme.mode === "dark" ? theme.colors.brand.primary : theme.colors.brand.deep;
  const dotOpacity = theme.mode === "dark" ? 0.22 : 0.16;

  return (
    <View style={styles.container} pointerEvents="none" accessible={false}>
      <Svg
        width="100%"
        height="100%"
        viewBox="0 0 400 800"
        preserveAspectRatio="xMidYMid slice"
      >
        <Defs>
          <LinearGradient id={`${uid}-base`} x1="0%" y1="0%" x2="100%" y2="100%">
            <Stop
              offset="0%"
              stopColor={theme.colors.background.canvas}
              stopOpacity={1}
            />
            <Stop
              offset="55%"
              stopColor={theme.colors.brand.gradientStart}
              stopOpacity={theme.mode === "dark" ? 0.28 : 0.24}
            />
            <Stop
              offset="100%"
              stopColor={theme.colors.brand.gradientEnd}
              stopOpacity={theme.mode === "dark" ? 0.42 : 0.22}
            />
          </LinearGradient>

          <RadialGradient id={`${uid}-bloom`} cx="78%" cy="18%" rx="60%" ry="40%">
            <Stop
              offset="0%"
              stopColor={theme.colors.brand.accent}
              stopOpacity={theme.mode === "dark" ? 0.22 : 0.18}
            />
            <Stop
              offset="100%"
              stopColor={theme.colors.background.canvas}
              stopOpacity={0}
            />
          </RadialGradient>

          <RadialGradient id={`${uid}-sweep`} cx="22%" cy="62%" rx="55%" ry="35%">
            <Stop
              offset="0%"
              stopColor={theme.colors.brand.primary}
              stopOpacity={theme.mode === "dark" ? 0.34 : 0.28}
            />
            <Stop
              offset="100%"
              stopColor={theme.colors.background.canvas}
              stopOpacity={0}
            />
          </RadialGradient>

          <Pattern
            id={`${uid}-dots`}
            x="0"
            y="0"
            width="10"
            height="10"
            patternUnits="userSpaceOnUse"
          >
            <Circle cx="5" cy="5" r="1.45" fill={dotColor} opacity={dotOpacity} />
          </Pattern>
        </Defs>

        <Rect width="400" height="800" fill={`url(#${uid}-base)`} />
        <Rect width="400" height="800" fill={`url(#${uid}-bloom)`} />
        <Rect width="400" height="800" fill={`url(#${uid}-sweep)`} />
        <Rect width="400" height="800" fill={`url(#${uid}-dots)`} />
      </Svg>
    </View>
  );
}
