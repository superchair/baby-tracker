import { randomUUID } from "node:crypto";
import type { APIGatewayProxyEventV2WithLambdaAuthorizer, APIGatewayProxyStructuredResultV2 } from "aws-lambda";
import { json, errorResponse, HttpError, getCaregiverName } from "../shared/http.js";
import { signPhotoUpload } from "../shared/photos.js";

type AuthCtx = { caregiverName: string };

/** Hands out links to upload one photo, which is then attached by saving a milestone with its id. */
export async function handler(
  event: APIGatewayProxyEventV2WithLambdaAuthorizer<AuthCtx>,
): Promise<APIGatewayProxyStructuredResultV2> {
  try {
    getCaregiverName(event);
    return json(201, await signPhotoUpload(randomUUID()));
  } catch (err) {
    if (err instanceof HttpError) {
      return errorResponse(err.statusCode, err.message);
    }
    console.error(err);
    return errorResponse(500, "internal error");
  }
}
