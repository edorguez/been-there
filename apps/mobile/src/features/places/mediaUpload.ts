import type { createBeenThereClient } from "@been-there/api-client";

export type UploadContentType =
  | "image/jpeg"
  | "image/png"
  | "image/webp"
  | "image/heic"
  | "image/heif";

const ALLOWED_CONTENT_TYPES: readonly UploadContentType[] = [
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/heic",
  "image/heif",
];

export function resolveUploadContentType(
  mimeType?: string | null,
  uri?: string
): UploadContentType {
  if (mimeType) {
    const normalized = mimeType.toLowerCase().trim() as UploadContentType;
    if (ALLOWED_CONTENT_TYPES.includes(normalized)) {
      return normalized;
    }
  }

  const lowerUri = (uri ?? "").toLowerCase();
  if (lowerUri.endsWith(".png")) return "image/png";
  if (lowerUri.endsWith(".webp")) return "image/webp";
  if (lowerUri.endsWith(".heic")) return "image/heic";
  if (lowerUri.endsWith(".heif")) return "image/heif";
  return "image/jpeg";
}

export interface StagedPhoto {
  uri: string;
  mimeType?: string | null;
  fileSize?: number;
  kind: "place" | "menu";
}

export interface UploadPlacePhotoParams {
  client: ReturnType<typeof createBeenThereClient>;
  placeId: string;
  photo: StagedPhoto;
  fetchFn?: typeof fetch;
}

/**
 * Uploads a local image via the 3-step Phase 2 S3/R2/RustFS pipeline:
 * 1. POST /v1/media/presign -> upload_url + object_key + public_url
 * 2. PUT binary blob directly to upload_url
 * 3. POST /v1/places/{id}/photos to attach metadata to the place
 */
export async function uploadPlacePhoto({
  client,
  placeId,
  photo,
  fetchFn = fetch,
}: UploadPlacePhotoParams): Promise<void> {
  const contentType = resolveUploadContentType(photo.mimeType, photo.uri);

  const localRes = await fetchFn(photo.uri);
  const blob = await localRes.blob();
  const contentLength =
    photo.fileSize && photo.fileSize > 0 ? photo.fileSize : Math.max(1, blob.size);

  const { data: presigned, error: presignError } = await client.POST(
    "/v1/media/presign",
    {
      body: {
        kind: photo.kind,
        content_type: contentType,
        content_length: contentLength,
      },
    }
  );

  if (presignError || !presigned) {
    throw new Error("Failed to create upload URL");
  }

  const putRes = await fetchFn(presigned.upload_url, {
    method: "PUT",
    headers: {
      "Content-Type": contentType,
    },
    body: blob,
  });

  if (!putRes.ok) {
    throw new Error(`Upload failed with status ${putRes.status}`);
  }

  const { error: attachError } = await client.POST("/v1/places/{id}/photos", {
    params: { path: { id: placeId } },
    body: {
      kind: photo.kind,
      object_key: presigned.object_key,
      url: presigned.public_url,
    },
  });

  if (attachError) {
    throw new Error("Failed to attach uploaded photo");
  }
}
