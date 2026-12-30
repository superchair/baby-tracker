import type { APIGatewayProxyEventV2WithLambdaAuthorizer, APIGatewayProxyStructuredResultV2 } from "aws-lambda";
import { DeleteCommand } from "@aws-sdk/lib-dynamodb";
import { ddb, TABLE_NAME } from "../shared/ddb.js";
import { noContent, errorResponse, HttpError, getCaregiverName } from "../shared/http.js";
import { deleteAllPhotos } from "../shared/photos.js";
import { BABY_PK, isMilestoneId, milestoneSK } from "../shared/types.js";

type AuthCtx = { caregiverName: string };

export async function handler(
  event: APIGatewayProxyEventV2WithLambdaAuthorizer<AuthCtx>,
): Promise<APIGatewayProxyStructuredResultV2> {
  try {
    getCaregiverName(event);

    const id = event.pathParameters?.id;
    if (!isMilestoneId(id)) {
      return errorResponse(404, "unknown milestone");
    }

    // Photos first: if this fails, the milestone is still there to clear again.
    await deleteAllPhotos(id);
    await ddb.send(
      new DeleteCommand({
        TableName: TABLE_NAME,
        Key: { PK: BABY_PK, SK: milestoneSK(id) },
      }),
    );

    return noContent();
  } catch (err) {
    if (err instanceof HttpError) {
      return errorResponse(err.statusCode, err.message);
    }
    console.error(err);
    return errorResponse(500, "internal error");
  }
}
