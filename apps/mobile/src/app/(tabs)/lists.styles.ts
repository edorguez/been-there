import { StyleSheet } from "react-native-unistyles";

export const styles = StyleSheet.create((theme) => ({
  root: {
    flex: 1,
    backgroundColor: theme.colors.background.canvas,
  },
  scrollContent: {
    paddingHorizontal: theme.spacing.md,
    paddingTop: theme.spacing.xxl + theme.spacing.md,
    paddingBottom: theme.spacing.xxl * 2 + theme.spacing.lg,
    gap: theme.spacing.md,
  },
  header: {
    gap: theme.spacing.xs,
  },
  headerRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: theme.spacing.sm,
  },
  title: {
    ...theme.typography.display,
    color: theme.colors.text.primary,
  },
  subtitle: {
    ...theme.typography.body,
    color: theme.colors.text.secondary,
  },
  listCard: {
    gap: theme.spacing.xs,
  },
  listTopRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: theme.spacing.sm,
  },
  listTitleRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: theme.spacing.sm,
    flex: 1,
  },
  listEmoji: {
    fontSize: 24,
  },
  listName: {
    ...theme.typography.subtitle,
    color: theme.colors.text.primary,
    flex: 1,
  },
  listDesc: {
    ...theme.typography.caption,
    color: theme.colors.text.secondary,
  },
  modalBackdrop: {
    flex: 1,
    justifyContent: "center",
    paddingHorizontal: theme.spacing.md,
    backgroundColor: "rgba(6, 19, 38, 0.38)",
  },
  modalCard: {
    gap: theme.spacing.md,
  },
  modalTitle: {
    ...theme.typography.title,
    color: theme.colors.text.primary,
  },
  input: {
    borderRadius: theme.radius.md,
    borderWidth: 1,
    borderColor: theme.colors.border.strong,
    backgroundColor: theme.colors.background.elevated,
    color: theme.colors.text.primary,
    paddingHorizontal: theme.spacing.md,
    paddingVertical: 12,
    fontSize: theme.typography.body.fontSize,
  },
  cardTitle: {
    ...theme.typography.subtitle,
    color: theme.colors.text.primary,
  },
  cardBody: {
    ...theme.typography.body,
    color: theme.colors.text.secondary,
  },
}));
