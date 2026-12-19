import { StyleSheet } from "react-native-unistyles";

export const styles = StyleSheet.create((theme) => ({
  backdrop: {
    flex: 1,
    justifyContent: "center",
    paddingHorizontal: theme.spacing.md,
    backgroundColor: "rgba(6, 19, 38, 0.44)",
  },
  card: {
    gap: theme.spacing.md,
    alignItems: "center",
  },
  title: {
    ...theme.typography.title,
    color: theme.colors.text.primary,
    textAlign: "center",
  },
  spotlight: {
    width: "100%",
    padding: theme.spacing.lg,
    borderRadius: theme.radius.xl,
    backgroundColor: theme.colors.brand.primarySoft,
    borderWidth: 1.5,
    borderColor: theme.colors.brand.primary,
    alignItems: "center",
    gap: theme.spacing.xs,
  },
  spotName: {
    ...theme.typography.display,
    color: theme.colors.text.primary,
    textAlign: "center",
  },
  spotMeta: {
    ...theme.typography.body,
    color: theme.colors.text.secondary,
    textAlign: "center",
  },
  actions: {
    width: "100%",
    gap: theme.spacing.sm,
  },
}));
