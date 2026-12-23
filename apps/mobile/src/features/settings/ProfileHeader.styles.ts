import { StyleSheet } from "react-native-unistyles";
export const styles = StyleSheet.create((t) => ({
  profile: {
    alignItems: "center",
    gap: t.spacing.sm,
    paddingVertical: t.spacing.md,
  },
  name: {
    ...t.typography.title,
    color: t.colors.text.primary,
    textAlign: "center",
  },
  action: { ...t.typography.subtitle, color: t.colors.brand.primary },
}));
