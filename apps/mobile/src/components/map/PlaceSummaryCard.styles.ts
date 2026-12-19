import { StyleSheet } from "react-native-unistyles";

export const styles = StyleSheet.create((theme) => ({
  card: {
    flexDirection: "row",
    alignItems: "center",
    gap: theme.spacing.sm + 4,
    padding: theme.spacing.sm + 2,
    borderRadius: theme.radius.lg,
    backgroundColor: theme.colors.background.elevated,
    borderWidth: 1.5,
    borderColor: theme.colors.border.subtle,
  },
  cardSelected: {
    borderColor: theme.colors.brand.primary,
    backgroundColor: theme.colors.brand.primarySoft,
  },
  thumbnail: {
    width: 68,
    height: 68,
    borderRadius: theme.radius.md,
    overflow: "hidden",
    backgroundColor: theme.colors.background.subtle,
    alignItems: "center",
    justifyContent: "center",
  },
  thumbnailImage: {
    width: "100%",
    height: "100%",
  },
  monogramText: {
    ...theme.typography.title,
    color: theme.colors.brand.primary,
  },
  body: {
    flex: 1,
    gap: 4,
  },
  titleRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: theme.spacing.xs,
  },
  name: {
    ...theme.typography.subtitle,
    color: theme.colors.text.primary,
    flex: 1,
  },
  priceText: {
    ...theme.typography.caption,
    color: theme.colors.text.secondary,
    fontWeight: "600",
  },
  location: {
    ...theme.typography.caption,
    color: theme.colors.text.secondary,
  },
  badgeRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    alignItems: "center",
    gap: theme.spacing.xs,
    marginTop: 2,
  },
}));
