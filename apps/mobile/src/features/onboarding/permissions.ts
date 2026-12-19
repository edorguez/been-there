import * as Location from "expo-location";
import * as TrackingTransparency from "expo-tracking-transparency";
import { Platform } from "react-native";

export type PermissionResultStatus =
  | "granted"
  | "denied"
  | "undetermined"
  | "unavailable";

export async function requestLocationPermission(): Promise<PermissionResultStatus> {
  try {
    const response = await Location.requestForegroundPermissionsAsync();
    if (response.status === Location.PermissionStatus.GRANTED) {
      return "granted";
    }
    if (response.status === Location.PermissionStatus.DENIED) {
      return "denied";
    }
    return "undetermined";
  } catch {
    return "unavailable";
  }
}

export async function requestTrackingPermission(): Promise<PermissionResultStatus> {
  if (Platform.OS !== "ios") {
    return "unavailable";
  }
  try {
    const response =
      await TrackingTransparency.requestTrackingPermissionsAsync();
    if (response.status === TrackingTransparency.PermissionStatus.GRANTED) {
      return "granted";
    }
    if (response.status === TrackingTransparency.PermissionStatus.DENIED) {
      return "denied";
    }
    return "undetermined";
  } catch {
    return "unavailable";
  }
}
