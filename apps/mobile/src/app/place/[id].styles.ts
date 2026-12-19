import { StyleSheet } from "react-native-unistyles";

export const styles = StyleSheet.create((theme) => ({
  root: {
    flex: 1,
    backgroundColor: theme.colors.background.canvas,
  },
  heroContainer: {
    height: 290,
    width: "100%",
    backgroundColor: theme.colors.background.subtle,
    overflow: "hidden",
  },
  heroSlide: {
    height: 290,
  },
  heroImage: {
    width: "100%",
    height: "100%",
  },
  heroFallback: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  heroMonogram: {
    fontSize: 64,
    fontWeight: "700",
    color: theme.colors.brand.primary,
  },
  floatingBack: {
    position: "absolute",
    left: theme.spacing.md,
  },
  floatingEdit: {
    position: "absolute",
    right: theme.spacing.md,
  },
  photoDots: {
    position: "absolute",
    bottom: theme.spacing.md,
    alignSelf: "center",
    flexDirection: "row",
    gap: 6,
  },
  photoDot: {
    width: 7,
    height: 7,
    borderRadius: theme.radius.pill,
    backgroundColor: theme.colors.background.elevated,
    opacity: 0.5,
  },
  photoDotActive: {
    width: 20,
    opacity: 1,
    backgroundColor: theme.colors.brand.primary,
  },
  scrollContent: {
    paddingHorizontal: theme.spacing.md,
    paddingTop: theme.spacing.md,
    paddingBottom: theme.spacing.xxl,
    gap: theme.spacing.md,
  },
  header: {
    gap: theme.spacing.xs,
  },
  title: {
    ...theme.typography.display,
    color: theme.colors.text.primary,
  },
  subtitle: {
    ...theme.typography.body,
    color: theme.colors.text.secondary,
  },
  badgeRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: theme.spacing.sm,
    marginTop: theme.spacing.xs,
  },
  section: {
    gap: theme.spacing.sm,
  },
  sectionTitle: {
    ...theme.typography.subtitle,
    color: theme.colors.text.primary,
  },
  sectionBody: {
    ...theme.typography.body,
    color: theme.colors.text.secondary,
  },
  metaRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    gap: theme.spacing.sm,
  },
  metaValue: {
    ...theme.typography.subtitle,
    color: theme.colors.text.primary,
  },
  hourRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    gap: theme.spacing.sm,
  },
  hourDay: {
    ...theme.typography.caption,
    color: theme.colors.text.muted,
    textTransform: "uppercase",
    minWidth: 42,
  },
  hourText: {
    ...theme.typography.caption,
    color: theme.colors.text.primary,
    flex: 1,
    textAlign: "right",
  },
  linksWrap: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: theme.spacing.sm,
  },
  menuPhotosRow: {
    gap: theme.spacing.sm,
    paddingVertical: theme.spacing.xs,
  },
  menuPhotoThumb: {
    width: 112,
    height: 148,
    borderRadius: theme.radius.md,
    backgroundColor: theme.colors.background.subtle,
  },
  loadingContent: {
    padding: theme.spacing.md,
    gap: theme.spacing.md,
  },
}));
