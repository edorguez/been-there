import { StyleSheet } from "react-native-unistyles";
import { LEVELPLAY_BANNER_HEIGHT } from "./adBannerConfig";

export const styles = StyleSheet.create((theme) => ({
  slot: {
    height: LEVELPLAY_BANNER_HEIGHT,
    width: "100%",
    borderRadius: theme.radius.sm,
    backgroundColor: theme.colors.background.subtle,
    borderWidth: 1,
    borderColor: theme.colors.border.subtle,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: theme.spacing.md,
  },
  label: {
    ...theme.typography.caption,
    color: theme.colors.text.muted,
    textTransform: "uppercase",
    letterSpacing: 0.6,
  },
  unitText: {
    ...theme.typography.caption,
    color: theme.colors.text.secondary,
  },
}));
