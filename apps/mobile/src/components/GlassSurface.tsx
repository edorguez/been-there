import React from "react";
import { View, type StyleProp, type ViewProps, type ViewStyle } from "react-native";
import { useUnistyles } from "react-native-unistyles";

import { Glass, type GlassVariant } from "@/components/ui/glass";
import { useReducedTransparency } from "@/theme/useReducedTransparency";
import { styles } from "./GlassSurface.styles";

export interface GlassSurfaceProps extends ViewProps {
  variant?: GlassVariant;
  radius?: number | "full";
  intensity?: number;
  interactive?: boolean;
  tint?: string;
  padded?: boolean;
  style?: StyleProp<ViewStyle>;
}

/**
 * Reusable Apple Liquid Glass surface bound to our Unistyles tokens.
 * Automatically degrades to a high-contrast opaque elevated View when
 * system Reduce Transparency (or the in-app preview toggle) is active.
 */
export function GlassSurface({
  variant = "regular",
  radius,
  intensity = 60,
  interactive = false,
  tint,
  padded = true,
  style,
  children,
  ...rest
}: GlassSurfaceProps) {
  const { theme } = useUnistyles();
  const { isReducedTransparency } = useReducedTransparency();
  const resolvedRadius = radius === "full" ? theme.radius.pill : (radius ?? theme.radius.lg);

  if (isReducedTransparency) {
    return (
      <View
        style={[
          styles.base,
          padded && styles.padded,
          styles.fallback,
          { borderRadius: resolvedRadius },
          style,
        ]}
        accessibilityHint={rest.accessibilityHint}
        {...rest}
      >
        {children}
      </View>
    );
  }

  return (
    <Glass
      variant={variant}
      radius={radius ?? theme.radius.lg}
      intensity={intensity}
      interactive={interactive}
      tint={tint}
      scheme={theme.mode}
      style={[styles.base, padded && styles.padded, style]}
      {...rest}
    >
      {children}
    </Glass>
  );
}
