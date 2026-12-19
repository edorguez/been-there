import { StyleSheet } from "react-native-unistyles";

export const styles = StyleSheet.create((theme) => ({
  root: {
    flex: 1,
    backgroundColor: theme.colors.background.canvas,
  },
  pickerOverlay: {
    position: "absolute",
    inset: 0,
    justifyContent: "center",
    paddingHorizontal: theme.spacing.md,
    backgroundColor: "rgba(6, 19, 38, 0.32)",
  },
  pickerCard: {
    gap: theme.spacing.md,
  },
  pickerTitle: {
    ...theme.typography.title,
    color: theme.colors.text.primary,
  },
}));
