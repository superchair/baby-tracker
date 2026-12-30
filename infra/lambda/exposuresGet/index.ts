import type { APIGatewayProxyEventV2WithLambdaAuthorizer, APIGatewayProxyStructuredResultV2 } from "aws-lambda";
import { QueryCommand } from "@aws-sdk/lib-dynamodb";
import { ddb, TABLE_NAME } from "../shared/ddb.js";
import { json, errorResponse, HttpError, getCaregiverName } from "../shared/http.js";
import {
  ALLERGENS,
  AllergenExposure,
  EventRecord,
  ExposuresResponse,
  SolidsDetails,
  gsi1pkForType,
} from "../shared/types.js";

type AuthCtx = { caregiverName: string };
type SolidsItem = Pick<EventRecord, "startTime"> & { details: SolidsDetails };

/** Every solids event ever logged. Unlike GET /events, deliberately not date-limited. */
async function getAllSolids(): Promise<SolidsItem[]> {
  const items: SolidsItem[] = [];
  let ExclusiveStartKey: Record<string, unknown> | undefined;
  do {
    const result = await ddb.send(
      new QueryCommand({
        TableName: TABLE_NAME,
        IndexName: "GSI1",
        KeyConditionExpression: "GSI1PK = :pk",
        ExpressionAttributeValues: { ":pk": gsi1pkForType("SOLIDS") },
        ExclusiveStartKey,
      }),
    );
    items.push(...((result.Items as SolidsItem[]) ?? []));
    ExclusiveStartKey = result.LastEvaluatedKey;
  } while (ExclusiveStartKey);
  return items;
}

/** One entry per known allergen, including those with no exposures yet. */
export function summarizeExposures(items: SolidsItem[]): AllergenExposure[] {
  return ALLERGENS.map((allergen) => {
    const times = items
      .filter((item) => item.details.allergens.includes(allergen))
      .map((item) => item.startTime)
      .sort();
    return {
      allergen,
      count: times.length,
      firstAt: times[0] ?? null,
      lastAt: times[times.length - 1] ?? null,
    };
  });
}

export async function handler(
  event: APIGatewayProxyEventV2WithLambdaAuthorizer<AuthCtx>,
): Promise<APIGatewayProxyStructuredResultV2> {
  try {
    getCaregiverName(event);
    const response: ExposuresResponse = { exposures: summarizeExposures(await getAllSolids()) };
    return json(200, response);
  } catch (err) {
    if (err instanceof HttpError) {
      return errorResponse(err.statusCode, err.message);
    }
    console.error(err);
    return errorResponse(500, "internal error");
  }
}
