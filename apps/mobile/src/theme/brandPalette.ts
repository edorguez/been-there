export interface BrandColorScale {
  primary: string;
  primarySoft: string;
  onPrimary: string;
  accent: string;
  halo: string;
  pinBorder: string;
  cyan: string;
}

export const ACTIVE_BRAND_PRESET = {
  light: {
    primary: "#0B3D91",
    primarySoft: "#EEF6FF",
    onPrimary: "#FFFFFF",
    accent: "#FF5CAE",
    halo: "rgba(0, 163, 217, 0.28)",
    pinBorder: "#FFFFFF",
    cyan: "#00A3D9",
  },
  dark: {
    primary: "#29C1F2",
    primarySoft: "#173852",
    onPrimary: "#061326",
    accent: "#FF7AC0",
    halo: "rgba(41, 193, 242, 0.36)",
    pinBorder: "#0B1B33",
    cyan: "#29C1F2",
  },
  surfaces: {
    light: {
      canvas: "#F7F8FA",
      elevated: "#FFFFFF",
      subtle: "#EEF6FF",
      glassBorder: "rgba(11, 61, 145, 0.12)",
      textPrimary: "#081B36",
      textSecondary: "#2B4C7E",
      textMuted: "#53647A",
      borderSubtle: "#E3E8EF",
      borderStrong: "#A9CCF2",
    },
    dark: {
      canvas: "#0B1220",
      elevated: "#1D293B",
      subtle: "#142D54",
      glassBorder: "rgba(238, 246, 255, 0.14)",
      textPrimary: "#EEF6FF",
      textSecondary: "#B8D4F5",
      textMuted: "#A6B9D2",
      borderSubtle: "#324257",
      borderStrong: "#2A4E85",
    },
  },
};
