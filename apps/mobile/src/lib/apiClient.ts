import { createBeenThereClient } from "@been-there/api-client";

const DEFAULT_API_URL = "http://localhost:8080";

export function getApiBaseUrl(): string {
  const configured = process.env.EXPO_PUBLIC_API_URL?.trim();
  return configured && configured.length > 0 ? configured : DEFAULT_API_URL;
}

export function createMobileApiClient(
  getAuthToken?: () => Promise<string | null> | string | null
) {
  return createBeenThereClient({
    baseUrl: getApiBaseUrl(),
    getAuthToken,
  });
}
