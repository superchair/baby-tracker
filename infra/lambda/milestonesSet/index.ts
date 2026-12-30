import type { APIGatewayProxyEventV2WithLambdaAuthorizer, APIGatewayProxyStructuredResultV2 } from "aws-lambda";
import { GetCommand, PutCommand } from "@aws-sdk/lib-dynamodb";
import { getOrCreateConfig } from "../shared/config.js";
import { ddb, TABLE_NAME } from "../shared/ddb.js";
import { json, errorResponse, HttpError, getCaregiverName } from "../shared/http.js";
import { attachPhotos, deletePendingPhotos, deletePhotos, signPhotoViews } from "../shared/photos.js";
import {
  BABY_PK,
  MAX_PHOTOS_PER_MILESTONE,
  MilestoneRecord,
  SetMilestoneBodySchema,
  isMilestoneId,
  milestoneSK,
  toMilestoneResponse,
} from "../shared/types.js";

type AuthCtx = { caregiverName: string };

const FOURTEEN_HOURS_MS = 14 * 60 * 60 * 1000;

/** The furthest-ahead calendar date anywhere (UTC+14), since we don't know the caller's timezone. */
function latestDateOnEarth(): string {
  return new Date(Date.now() + FOURTEEN_HOURS_MS).toISOString().slice(0, 10);
}

/** Fails the write if the milestone's photos changed, or it was cleared or reached, since it was read. */
function unchangedSince(existing: MilestoneRecord | undefined) {
  if (!existing) return { ConditionExpression: "attribute_not_exists(PK)" };
  if (!existing.photoIds) {
    return { ConditionExpression: "attribute_exists(PK) AND attribute_not_exists(photoIds)" };
  }
  return {
    ConditionExpression: "photoIds = :photoIds",
    ExpressionAttributeValues: { ":photoIds": existing.photoIds },
  };
}

/**
 * Marks a milestone as reached, or replaces the date and description of one
 * that already is. Photos stay unless they are listed in removePhotoIds.
 */
export async function handler(
  event: APIGatewayProxyEventV2WithLambdaAuthorizer<AuthCtx>,
): Promise<APIGatewayProxyStructuredResultV2> {
  try {
    const caregiverName = getCaregiverName(event);

    const id = event.pathParameters?.id;
    if (!isMilestoneId(id)) {
      return errorResponse(404, "unknown milestone");
    }

    let body: unknown;
    try {
      body = event.body ? JSON.parse(event.body) : {};
    } catch {
      return errorResponse(400, "invalid JSON body");
    }

    const parsed = SetMilestoneBodySchema.safeParse(body);
    if (!parsed.success) {
      return errorResponse(400, "invalid request body");
    }
    const { date, description, addPhotoIds = [], removePhotoIds = [] } = parsed.data;

    if (date > latestDateOnEarth()) {
      return errorResponse(400, "date can't be in the future");
    }
    const { babyBirthDate } = await getOrCreateConfig();
    if (babyBirthDate && date < babyBirthDate) {
      return errorResponse(400, "date can't be before the birth date");
    }

    const key = { PK: BABY_PK, SK: milestoneSK(id) };
    const existing = (await ddb.send(new GetCommand({ TableName: TABLE_NAME, Key: key }))).Item as
      | MilestoneRecord
      | undefined;

    const currentPhotoIds = existing?.photoIds ?? [];
    // Skipping ones already attached makes it safe to retry a save.
    const newPhotoIds = [...new Set(addPhotoIds)].filter((photoId) => !currentPhotoIds.includes(photoId));
    const photoIds = [...currentPhotoIds, ...newPhotoIds].filter((photoId) => !removePhotoIds.includes(photoId));
    if (photoIds.length > MAX_PHOTOS_PER_MILESTONE) {
      return errorResponse(400, `a milestone can have up to ${MAX_PHOTOS_PER_MILESTONE} photos`);
    }
    await attachPhotos(id, newPhotoIds);

    const record: MilestoneRecord = {
      ...key,
      id,
      date,
      description: description || undefined,
      photoIds: photoIds.length > 0 ? photoIds : undefined,
      // An edit keeps the original attribution.
      createdBy: existing?.createdBy ?? caregiverName,
      createdAt: existing?.createdAt ?? new Date().toISOString(),
    };
    try {
      await ddb.send(new PutCommand({ TableName: TABLE_NAME, Item: record, ...unchangedSince(existing) }));
    } catch (err) {
      if (err instanceof Error && err.name === "ConditionalCheckFailedException") {
        return errorResponse(409, "Someone else just changed this milestone. Try again.");
      }
      throw err;
    }

    // Failing here is an error, so that the caller retries rather than
    // believing the files are gone. Leftover pending files expire by themselves.
    await deletePhotos(id, removePhotoIds);
    await deletePendingPhotos(newPhotoIds).catch((err) => console.error(err));

    return json(200, toMilestoneResponse(record, await signPhotoViews(id, photoIds)));
  } catch (err) {
    if (err instanceof HttpError) {
      return errorResponse(err.statusCode, err.message);
    }
    console.error(err);
    return errorResponse(500, "internal error");
  }
}
