import { StyleSheet } from "react-native-unistyles";

export const styles = StyleSheet.create((theme) => ({
  base: {
    borderRadius: theme.radius.lg,
    borderWidth: 1,
    borderColor: theme.colors.background.glassBorder,
    overflow: "hidden",
  },
  padded: {
    padding: theme.spacing.md,
  },
  fallback: {
    backgroundColor: theme.colors.background.elevated,
    borderColor: theme.colors.border.strong,
    shadowColor: theme.colors.text.primary,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.08,
    shadowRadius: 12,
    elevation: 2,
  },
}));
