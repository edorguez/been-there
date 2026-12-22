import { StyleSheet } from "react-native-unistyles";
export const styles = StyleSheet.create((t) => ({
  row: {
    minHeight: 58,
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    paddingVertical: 12,
  },
  divider: { borderTopWidth: 1, borderColor: t.colors.border.subtle },
  pressed: { opacity: 0.6 },
  label: { ...t.typography.subtitle, flex: 1 },
  value: {
    ...t.typography.body,
    color: t.colors.text.secondary,
    maxWidth: "46%",
  },
}));
