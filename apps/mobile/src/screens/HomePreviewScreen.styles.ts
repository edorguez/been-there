import { StyleSheet } from "react-native-unistyles";

export const styles = StyleSheet.create((theme, rt) => ({
  scroll: {
    flex: 1,
    backgroundColor: theme.colors.background.canvas,
  },
  screen: {
    flexGrow: 1,
    paddingTop: rt.insets.top + theme.spacing.lg,
    paddingBottom: rt.insets.bottom + theme.spacing.xl,
    paddingHorizontal: theme.spacing.lg,
    justifyContent: "space-between",
    gap: theme.spacing.xl,
  },
  header: {
    gap: theme.spacing.sm,
  },
  badgeRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  badge: {
    backgroundColor: theme.colors.brand.primarySoft,
    paddingHorizontal: theme.spacing.md,
    paddingVertical: theme.spacing.xs + 2,
    borderRadius: theme.radius.pill,
  },
  badgeText: {
    ...theme.typography.caption,
    color: theme.colors.brand.primary,
    fontWeight: "600",
  },
  cityText: {
    ...theme.typography.caption,
    color: theme.colors.text.muted,
  },
  title: {
    ...theme.typography.display,
    color: theme.colors.text.primary,
  },
  tagline: {
    ...theme.typography.body,
    color: theme.colors.text.secondary,
  },
  glassCard: {
    backgroundColor: theme.colors.background.glass,
    borderColor: theme.colors.background.glassBorder,
    borderWidth: 1,
    borderRadius: theme.radius.lg,
    padding: theme.spacing.lg,
    gap: theme.spacing.md,
  },
  cardTitle: {
    ...theme.typography.title,
    color: theme.colors.text.primary,
  },
  cardBody: {
    ...theme.typography.body,
    color: theme.colors.text.secondary,
  },
  pillRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: theme.spacing.sm,
  },
  statusBeenThere: {
    backgroundColor: theme.colors.brand.primary,
    paddingHorizontal: theme.spacing.md,
    paddingVertical: theme.spacing.sm,
    borderRadius: theme.radius.pill,
  },
  statusBeenThereText: {
    ...theme.typography.caption,
    color: theme.colors.brand.onPrimary,
    fontWeight: "700",
  },
  statusWantToGo: {
    backgroundColor: theme.colors.brand.accentSoft,
    borderColor: theme.colors.brand.accent,
    borderWidth: 1,
    paddingHorizontal: theme.spacing.md,
    paddingVertical: theme.spacing.sm,
    borderRadius: theme.radius.pill,
  },
  statusWantToGoText: {
    ...theme.typography.caption,
    color: theme.colors.text.primary,
    fontWeight: "600",
  },
  controlsSection: {
    gap: theme.spacing.md,
  },
  sectionLabel: {
    ...theme.typography.caption,
    color: theme.colors.text.muted,
    textTransform: "uppercase",
    letterSpacing: 0.8,
  },
  chip: {
    paddingHorizontal: theme.spacing.md,
    paddingVertical: theme.spacing.sm,
    borderRadius: theme.radius.pill,
    backgroundColor: theme.colors.background.elevated,
    borderWidth: 1,
    borderColor: theme.colors.border.subtle,
  },
  chipActive: {
    backgroundColor: theme.colors.brand.primary,
    borderColor: theme.colors.brand.primary,
  },
  chipText: {
    ...theme.typography.caption,
    color: theme.colors.text.primary,
    fontWeight: "600",
  },
  chipTextActive: {
    color: theme.colors.brand.onPrimary,
  },
}));
