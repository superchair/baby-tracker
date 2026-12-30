import {
  CopyObjectCommand,
  DeleteObjectsCommand,
  GetObjectCommand,
  ListObjectsV2Command,
  S3Client,
} from "@aws-sdk/client-s3";
import { createPresignedPost } from "@aws-sdk/s3-presigned-post";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";
import { HttpError } from "./http.js";
import type { MilestoneId, PhotoResponse, PhotoUploadResponse } from "./types.js";

// Browsers upload to pending/, which a lifecycle rule empties after a day.
// Saving a milestone copies its new photos to milestones/<milestoneId>/.
// Every photo is two files: the photo itself and its thumbnail.

export const s3 = new S3Client({});

const BUCKET = process.env.PHOTO_BUCKET as string;
const UPLOAD_EXPIRY_S = 5 * 60;
// The frontend refreshes its links before this runs out (pages/Milestones.tsx).
const VIEW_EXPIRY_S = 60 * 60;
const MAX_PHOTO_BYTES = 5 * 1024 * 1024;
const MAX_THUMBNAIL_BYTES = 500 * 1024;

const FILES = ["photo.jpg", "thumbnail.jpg"] as const;
type PhotoFile = (typeof FILES)[number];

const pendingKey = (photoId: string, file: PhotoFile) => `pending/${photoId}/${file}`;
const milestonePrefix = (id: MilestoneId) => `milestones/${id}/`;
const photoKey = (id: MilestoneId, photoId: string, file: PhotoFile) => `${milestonePrefix(id)}${photoId}/${file}`;

function signUpload(key: string, maxBytes: number) {
  return createPresignedPost(s3, {
    Bucket: BUCKET,
    Key: key,
    Fields: { "Content-Type": "image/jpeg" },
    Conditions: [["content-length-range", 1, maxBytes]],
    Expires: UPLOAD_EXPIRY_S,
  });
}

export async function signPhotoUpload(photoId: string): Promise<PhotoUploadResponse> {
  const [photo, thumbnail] = await Promise.all([
    signUpload(pendingKey(photoId, "photo.jpg"), MAX_PHOTO_BYTES),
    signUpload(pendingKey(photoId, "thumbnail.jpg"), MAX_THUMBNAIL_BYTES),
  ]);
  return { id: photoId, photo, thumbnail };
}

function signView(key: string): Promise<string> {
  const command = new GetObjectCommand({
    Bucket: BUCKET,
    Key: key,
    ResponseCacheControl: `private, max-age=${VIEW_EXPIRY_S}`,
  });
  return getSignedUrl(s3, command, { expiresIn: VIEW_EXPIRY_S });
}

export function signPhotoViews(id: MilestoneId, photoIds: string[] = []): Promise<PhotoResponse[]> {
  return Promise.all(
    photoIds.map(async (photoId) => {
      const [url, thumbnailUrl] = await Promise.all([
        signView(photoKey(id, photoId, "photo.jpg")),
        signView(photoKey(id, photoId, "thumbnail.jpg")),
      ]);
      return { id: photoId, url, thumbnailUrl };
    }),
  );
}

/** Copies uploaded photos to the milestone. The pending files stay, so a failed save can be retried. */
export async function attachPhotos(id: MilestoneId, photoIds: string[]): Promise<void> {
  try {
    await Promise.all(
      photoIds.flatMap((photoId) =>
        FILES.map((file) =>
          s3.send(
            new CopyObjectCommand({
              Bucket: BUCKET,
              CopySource: `${BUCKET}/${pendingKey(photoId, file)}`,
              Key: photoKey(id, photoId, file),
            }),
          ),
        ),
      ),
    );
  } catch (err) {
    if (err instanceof Error && err.name === "NoSuchKey") {
      throw new HttpError(400, "A photo's upload has expired. Remove it and add it again.");
    }
    throw err;
  }
}

async function deleteKeys(keys: string[]): Promise<void> {
  if (keys.length === 0) return;
  const result = await s3.send(
    new DeleteObjectsCommand({
      Bucket: BUCKET,
      Delete: { Objects: keys.map((Key) => ({ Key })), Quiet: true },
    }),
  );
  // S3 reports files it couldn't delete in a successful response.
  if (result.Errors?.length) {
    throw new Error(`could not delete ${result.Errors.length} photo files: ${result.Errors[0].Code}`);
  }
}

export function deletePendingPhotos(photoIds: string[]): Promise<void> {
  return deleteKeys(photoIds.flatMap((photoId) => FILES.map((file) => pendingKey(photoId, file))));
}

export function deletePhotos(id: MilestoneId, photoIds: string[]): Promise<void> {
  return deleteKeys(photoIds.flatMap((photoId) => FILES.map((file) => photoKey(id, photoId, file))));
}

/** Goes by what is in the bucket, so it also catches files left behind by a failed save. */
export async function deleteAllPhotos(id: MilestoneId): Promise<void> {
  let token: string | undefined;
  do {
    const page = await s3.send(
      new ListObjectsV2Command({ Bucket: BUCKET, Prefix: milestonePrefix(id), ContinuationToken: token }),
    );
    await deleteKeys((page.Contents ?? []).map(({ Key }) => Key as string));
    token = page.NextContinuationToken;
  } while (token);
}
