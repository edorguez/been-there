import { StyleSheet } from "react-native-unistyles";

export const styles = StyleSheet.create((theme) => ({
  root: {
    flex: 1,
    backgroundColor: theme.colors.background.canvas,
  },
  content: {
    flex: 1,
    paddingHorizontal: theme.spacing.md,
    paddingTop: theme.spacing.xxl + theme.spacing.sm,
    paddingBottom: theme.spacing.xl,
    justifyContent: "space-between",
  },
  topBar: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  centerArea: {
    flex: 1,
    justifyContent: "center",
    gap: theme.spacing.md,
  },
  card: {
    gap: theme.spacing.md,
  },
  visualOrbit: {
    width: 72,
    height: 72,
    borderRadius: theme.radius.xl,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: theme.colors.brand.primarySoft,
    borderWidth: 1,
    borderColor: theme.colors.background.glassBorder,
  },
  title: {
    ...theme.typography.display,
    color: theme.colors.text.primary,
  },
  body: {
    ...theme.typography.body,
    color: theme.colors.text.secondary,
  },
  permissionCard: {
    gap: theme.spacing.sm,
  },
  permissionHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: theme.spacing.sm,
  },
  permissionTitle: {
    ...theme.typography.subtitle,
    color: theme.colors.text.primary,
    flex: 1,
  },
  permissionBody: {
    ...theme.typography.caption,
    color: theme.colors.text.secondary,
  },
  footer: {
    gap: theme.spacing.md,
  },
  dotsRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: theme.spacing.sm,
  },
  dot: {
    height: 8,
    borderRadius: theme.radius.pill,
  },
  dotActive: {
    width: 28,
    backgroundColor: theme.colors.brand.primary,
  },
  dotInactive: {
    width: 8,
    backgroundColor: theme.colors.border.strong,
  },
}));
