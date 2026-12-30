import type { APIGatewayProxyEventV2WithLambdaAuthorizer, APIGatewayProxyStructuredResultV2 } from "aws-lambda";
import { GetCommand, PutCommand } from "@aws-sdk/lib-dynamodb";
import { getOrCreateConfig } from "../shared/config.js";
import { ddb, TABLE_NAME } from "../shared/ddb.js";
import { json, errorResponse, HttpError, getCaregiverName } from "../shared/http.js";
import {
  BABY_PK,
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

/** Marks a milestone as reached, or replaces the date and description of one that already is. */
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
    const { date, description } = parsed.data;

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

    const record: MilestoneRecord = {
      ...key,
      id,
      date,
      description: description || undefined,
      // An edit keeps the original attribution.
      createdBy: existing?.createdBy ?? caregiverName,
      createdAt: existing?.createdAt ?? new Date().toISOString(),
    };
    await ddb.send(new PutCommand({ TableName: TABLE_NAME, Item: record }));

    return json(200, toMilestoneResponse(record));
  } catch (err) {
    if (err instanceof HttpError) {
      return errorResponse(err.statusCode, err.message);
    }
    console.error(err);
    return errorResponse(500, "internal error");
  }
}
