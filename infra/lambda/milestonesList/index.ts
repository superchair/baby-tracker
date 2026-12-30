import type { APIGatewayProxyEventV2WithLambdaAuthorizer, APIGatewayProxyStructuredResultV2 } from "aws-lambda";
import { QueryCommand } from "@aws-sdk/lib-dynamodb";
import { ddb, TABLE_NAME } from "../shared/ddb.js";
import { json, errorResponse, HttpError, getCaregiverName } from "../shared/http.js";
import { signPhotoViews } from "../shared/photos.js";
import {
  BABY_PK,
  MILESTONE_SK_PREFIX,
  MilestoneRecord,
  MilestonesResponse,
  toMilestoneResponse,
} from "../shared/types.js";

type AuthCtx = { caregiverName: string };

export async function handler(
  event: APIGatewayProxyEventV2WithLambdaAuthorizer<AuthCtx>,
): Promise<APIGatewayProxyStructuredResultV2> {
  try {
    getCaregiverName(event);

    // One small item per milestone, so this always fits in a single page.
    const result = await ddb.send(
      new QueryCommand({
        TableName: TABLE_NAME,
        KeyConditionExpression: "PK = :pk AND begins_with(SK, :prefix)",
        ExpressionAttributeValues: { ":pk": BABY_PK, ":prefix": MILESTONE_SK_PREFIX },
      }),
    );
    const items = (result.Items as MilestoneRecord[] | undefined) ?? [];

    const response: MilestonesResponse = {
      milestones: await Promise.all(
        items.map(async (item) => toMilestoneResponse(item, await signPhotoViews(item.id, item.photoIds))),
      ),
    };
    return json(200, response);
  } catch (err) {
    if (err instanceof HttpError) {
      return errorResponse(err.statusCode, err.message);
    }
    console.error(err);
    return errorResponse(500, "internal error");
  }
}
