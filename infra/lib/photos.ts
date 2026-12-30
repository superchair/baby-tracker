import * as cdk from 'aws-cdk-lib/core';
import * as s3 from 'aws-cdk-lib/aws-s3';
import { Construct } from 'constructs';

/**
 * Private storage for milestone photos, reachable only through short-lived
 * links the API signs. Key shapes are in lambda/shared/photos.ts.
 *
 * Unversioned on purpose: clearing a milestone deletes its photos for good.
 */
export function createPhotoBucket(scope: Construct, corsOrigins: string[]): s3.Bucket {
  return new s3.Bucket(scope, 'PhotoBucket', {
    blockPublicAccess: s3.BlockPublicAccess.BLOCK_ALL,
    encryption: s3.BucketEncryption.S3_MANAGED,
    enforceSSL: true,
    // Family data: never delete with the stack.
    removalPolicy: cdk.RemovalPolicy.RETAIN,
    // Browsers upload straight to the bucket.
    cors: [{ allowedMethods: [s3.HttpMethods.POST], allowedOrigins: corsOrigins, allowedHeaders: ['*'] }],
    // Uploads that were never attached to a milestone.
    lifecycleRules: [{ prefix: 'pending/', expiration: cdk.Duration.days(1) }],
  });
}
