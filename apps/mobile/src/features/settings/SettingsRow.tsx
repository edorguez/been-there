import React from "react";
import { Pressable, Text } from "react-native";
import Svg, { Path } from "react-native-svg";
import { useUnistyles } from "react-native-unistyles";
import { styles } from "./SettingsRow.styles";

const icons = {
  appearance: "M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18 M12 3v18 M15 7v10 M18 9v6",
  language:
    "M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18 M3 12h18 M12 3Q4 12 12 21Q20 12 12 3",
  logout: "M10 4H4v16h6 M9 12h12 M16 7l5 5-5 5",
  delete: "M3 6h18 M9 6V3h6v3 M6 6l1 15h10l1-15 M10 10v7 M14 10v7",
};
export function SettingsRow({
  icon,
  title,
  value,
  onPress,
  divider = false,
}: {
  icon: keyof typeof icons;
  title: string;
  value?: string;
  onPress: () => void;
  divider?: boolean;
}) {
  const {
    theme: { colors },
  } = useUnistyles();
  const color = icon === "delete" ? colors.status.danger : colors.text.primary;
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      style={({ pressed }) => [
        styles.row,
        divider && styles.divider,
        pressed && styles.pressed,
      ]}
    >
      <Svg width={22} height={22} viewBox="0 0 24 24">
        <Path
          d={icons[icon]}
          stroke={color}
          fill="none"
          strokeWidth={1.8}
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </Svg>
      <Text style={[styles.label, { color }]}>{title}</Text>
      {value && (
        <>
          <Text style={styles.value}>{value}</Text>
          <Svg width={12} height={18}>
            <Path
              d="M3 3l6 6-6 6"
              fill="none"
              stroke={colors.text.muted}
              strokeWidth={2}
            />
          </Svg>
        </>
      )}
    </Pressable>
  );
}
