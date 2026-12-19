import { StyleSheet } from "react-native-unistyles";

export const styles = StyleSheet.create((theme) => ({
  wrapper: {
    gap: theme.spacing.sm,
  },
  mapFrame: {
    height: 220,
    borderRadius: theme.radius.lg,
    overflow: "hidden",
    borderWidth: 1,
    borderColor: theme.colors.border.strong,
    backgroundColor: theme.colors.background.subtle,
  },
  map: {
    flex: 1,
  },
  footerRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: theme.spacing.sm,
  },
  coordText: {
    ...theme.typography.caption,
    color: theme.colors.text.muted,
    flex: 1,
  },
}));
