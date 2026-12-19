import { StyleSheet } from "react-native-unistyles";

export const styles = StyleSheet.create((theme) => ({
  wrapper: {
    alignItems: "center",
    justifyContent: "center",
  },
  halo: {
    position: "absolute",
    width: 68,
    height: 68,
    borderRadius: theme.radius.lg + 4,
    backgroundColor: theme.colors.brand.halo,
  },
  card: {
    width: 52,
    height: 52,
    borderRadius: theme.radius.md,
    borderWidth: 2.5,
    borderColor: theme.colors.brand.pinBorder,
    backgroundColor: theme.colors.background.elevated,
    overflow: "hidden",
    alignItems: "center",
    justifyContent: "center",
    shadowColor: theme.colors.text.primary,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.22,
    shadowRadius: 8,
    elevation: 4,
  },
  cardBeenThere: {
    borderColor: theme.colors.status.beenThere,
  },
  cardWantToGo: {
    borderColor: theme.colors.status.wantToGo,
  },
  cardSelected: {
    borderColor: theme.colors.brand.primary,
    borderWidth: 3,
  },
  image: {
    width: "100%",
    height: "100%",
  },
  monogramWrap: {
    width: "100%",
    height: "100%",
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: theme.colors.brand.primarySoft,
  },
  monogramText: {
    ...theme.typography.subtitle,
    color: theme.colors.brand.primary,
  },
  verdictBadge: {
    position: "absolute",
    top: -6,
    right: -6,
    minWidth: 20,
    height: 20,
    borderRadius: theme.radius.pill,
    paddingHorizontal: 4,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: theme.colors.background.elevated,
    borderWidth: 1,
    borderColor: theme.colors.border.subtle,
  },
  verdictText: {
    fontSize: 10,
    lineHeight: 12,
  },
  favoriteDot: {
    position: "absolute",
    bottom: -3,
    left: -3,
    width: 12,
    height: 12,
    borderRadius: theme.radius.pill,
    backgroundColor: theme.colors.brand.accent,
    borderWidth: 1.5,
    borderColor: theme.colors.brand.pinBorder,
  },
  pointer: {
    width: 10,
    height: 10,
    marginTop: -5,
    transform: [{ rotate: "45deg" }],
    backgroundColor: theme.colors.brand.pinBorder,
  },
  pointerBeenThere: {
    backgroundColor: theme.colors.status.beenThere,
  },
  pointerWantToGo: {
    backgroundColor: theme.colors.status.wantToGo,
  },
  pointerSelected: {
    backgroundColor: theme.colors.brand.primary,
  },
}));
