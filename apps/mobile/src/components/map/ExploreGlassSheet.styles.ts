import { StyleSheet } from "react-native-unistyles";

export const styles = StyleSheet.create((theme) => ({
  container: {
    position: "absolute",
    left: theme.spacing.sm + 2,
    right: theme.spacing.sm + 2,
  },
  surface: {
    flex: 1,
    borderRadius: theme.radius.xl,
  },
  handleArea: {
    alignItems: "center",
    paddingTop: theme.spacing.sm + 2,
    paddingBottom: theme.spacing.sm,
    paddingHorizontal: theme.spacing.md,
    gap: theme.spacing.xs,
  },
  grabber: {
    width: 40,
    height: 4.5,
    borderRadius: theme.radius.pill,
    backgroundColor: theme.colors.border.strong,
  },
  headerRow: {
    width: "100%",
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  headerTitle: {
    ...theme.typography.subtitle,
    color: theme.colors.text.primary,
  },
  detentHint: {
    ...theme.typography.caption,
    color: theme.colors.text.muted,
  },
  listContent: {
    paddingHorizontal: theme.spacing.md,
    paddingBottom: theme.spacing.md,
    gap: theme.spacing.sm,
  },
  emptyState: {
    paddingHorizontal: theme.spacing.md,
    paddingVertical: theme.spacing.md,
    gap: theme.spacing.xs,
    alignItems: "center",
  },
  emptyTitle: {
    ...theme.typography.subtitle,
    color: theme.colors.text.primary,
    textAlign: "center",
  },
  emptyBody: {
    ...theme.typography.caption,
    color: theme.colors.text.secondary,
    textAlign: "center",
  },
}));
