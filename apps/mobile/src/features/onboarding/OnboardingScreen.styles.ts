import { StyleSheet } from "react-native-unistyles";

export const styles = StyleSheet.create((theme) => ({
  content: {
    flex: 1,
    paddingHorizontal: theme.spacing.md,

    paddingBottom: theme.spacing.xl,
    justifyContent: "space-between",
  },
  topBar: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  centerArea: {
    flexGrow: 1,
    paddingVertical: theme.spacing.md,
    justifyContent: "center",
    gap: theme.spacing.md,
  },
  card: {
    gap: theme.spacing.md,
  },
  title: {
    ...theme.typography.display,
    fontSize: 38,
    lineHeight: 43,
    letterSpacing: -1.2,
    color: theme.colors.text.primary,
  },
  body: {
    ...theme.typography.body,
    fontSize: 18,
    lineHeight: 26,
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
    height: 5,
    borderRadius: theme.radius.pill,
  },
  dotActive: {
    width: 28,
    backgroundColor: theme.colors.brand.primary,
  },
  dotInactive: {
    width: 20,
    backgroundColor: theme.colors.border.strong,
  },
}));
