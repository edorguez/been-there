import createClient from "openapi-fetch";
import type { paths, components } from "./schema";

export type { paths, components };
export type HealthReport = components["schemas"]["Report"];
export type UserProfile = components["schemas"]["Profile"];
export type Tag = components["schemas"]["Tag"];
export type Place = components["schemas"]["Place"];
export type PlacePhoto = components["schemas"]["PlacePhoto"];
export type List = components["schemas"]["List"];
export type ListDetail = components["schemas"]["ListDetail"];
export type PresignedPutResult = components["schemas"]["PresignedPutResult"];

export interface ApiClientOptions {
  baseUrl: string;
  getAuthToken?: () => Promise<string | null> | string | null;
}

/**
 * Creates a fully typed API client backed by the OpenAPI 3.1 contract exported by the Go backend.
 * Shared across apps/mobile and future apps/web.
 */
export function createBeenThereClient(options: ApiClientOptions) {
  const client = createClient<paths>({
    baseUrl: options.baseUrl,
  });

  if (options.getAuthToken) {
    const getToken = options.getAuthToken;
    client.use({
      async onRequest({ request }) {
        const token = await getToken();
        if (token) {
          request.headers.set("Authorization", `Bearer ${token}`);
        }
        return request;
      },
    });
  }

  return client;
}
