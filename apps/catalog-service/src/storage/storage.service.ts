import {
  CreateBucketCommand,
  HeadBucketCommand,
  PutObjectCommand,
  S3Client,
} from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';
import { Injectable, OnModuleInit } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { randomUUID } from 'node:crypto';

export type UploadKind = 'IMAGE' | 'DIGITAL_ASSET';

@Injectable()
export class StorageService implements OnModuleInit {
  private readonly s3: S3Client;
  private readonly mediaBucket: string;
  private readonly digitalBucket: string;

  constructor(private readonly config: ConfigService) {
    this.mediaBucket = config.get<string>(
      'MINIO_MEDIA_BUCKET',
      'cartify-media',
    );
    this.digitalBucket = config.get<string>(
      'MINIO_DIGITAL_BUCKET',
      'cartify-digital',
    );

    this.s3 = new S3Client({
      endpoint: config.get<string>('MINIO_ENDPOINT', 'http://localhost:9000'),
      region: config.get<string>('MINIO_REGION', 'us-east-1'),
      forcePathStyle: true,
      credentials: {
        accessKeyId: config.get<string>('MINIO_ROOT_USER', 'minioadmin'),
        secretAccessKey: config.get<string>(
          'MINIO_ROOT_PASSWORD',
          'minioadmin',
        ),
      },
    });
  }

  async onModuleInit(): Promise<void> {
    await Promise.all([
      this.ensureBucket(this.mediaBucket),
      this.ensureBucket(this.digitalBucket),
    ]);
  }

  async createPresignedUploadUrl(
    vendorId: string,
    kind: UploadKind,
    fileName: string,
    contentType: string,
  ): Promise<{
    uploadUrl: string;
    bucket: string;
    key: string;
    expiresInSeconds: number;
  }> {
    const bucket = kind === 'IMAGE' ? this.mediaBucket : this.digitalBucket;
    const safeName = fileName.replace(/[^a-zA-Z0-9._-]/g, '_');
    const key = `vendors/${vendorId}/${randomUUID()}-${safeName}`;
    const expiresInSeconds = 300;

    const command = new PutObjectCommand({
      Bucket: bucket,
      Key: key,
      ContentType: contentType,
    });

    const uploadUrl = await getSignedUrl(this.s3, command, {
      expiresIn: expiresInSeconds,
    });

    return { uploadUrl, bucket, key, expiresInSeconds };
  }

  private async ensureBucket(bucket: string): Promise<void> {
    try {
      await this.s3.send(new HeadBucketCommand({ Bucket: bucket }));
    } catch {
      await this.s3.send(new CreateBucketCommand({ Bucket: bucket }));
    }
  }
}
