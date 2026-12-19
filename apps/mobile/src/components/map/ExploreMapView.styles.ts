import { StyleSheet } from "react-native-unistyles";

export const styles = StyleSheet.create((theme) => ({
  root: {
    flex: 1,
    backgroundColor: theme.colors.background.canvas,
  },
  map: {
    flex: 1,
  },
  overlayTop: {
    position: "absolute",
    left: theme.spacing.md,
    right: theme.spacing.md,
    gap: theme.spacing.sm,
  },
  headerBar: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: theme.spacing.sm,
    paddingVertical: theme.spacing.sm,
    paddingHorizontal: theme.spacing.md,
  },
  cityButton: {
    flex: 1,
    gap: 2,
  },
  cityEyebrow: {
    ...theme.typography.caption,
    color: theme.colors.text.muted,
    textTransform: "uppercase",
    letterSpacing: 0.6,
  },
  cityName: {
    ...theme.typography.subtitle,
    color: theme.colors.text.primary,
  },
  noticePill: {
    alignSelf: "flex-start",
    paddingVertical: theme.spacing.xs + 2,
    paddingHorizontal: theme.spacing.md,
  },
  noticeText: {
    ...theme.typography.caption,
    color: theme.colors.text.primary,
  },
}));
