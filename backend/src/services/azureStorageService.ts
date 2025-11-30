import { BlobServiceClient, ContainerClient, BlobSASPermissions, generateBlobSASQueryParameters, StorageSharedKeyCredential } from '@azure/storage-blob';
import crypto from 'crypto';
import path from 'path';
import { withCorrelationId } from '../utils/logger';
import * as localStorageAdapter from './localStorageAdapter';

function isMockEnabled() {
  return String(process.env.USE_LOCAL_MOCKS || '').toLowerCase() === 'true';
}

function getContainerClient(): ContainerClient {
  const conn = process.env.AZURE_STORAGE_CONNECTION_STRING;
  const containerName = process.env.AZURE_STORAGE_CONTAINER_NAME || 'speech-audio';
  if (!conn) throw new Error('AZURE_STORAGE_CONNECTION_STRING not configured');
  const blobServiceClient = BlobServiceClient.fromConnectionString(conn);
  return blobServiceClient.getContainerClient(containerName);
}

export async function uploadAudio(file: Express.Multer.File, correlationId: string): Promise<{ blobName: string; url: string; uploadedAt: Date }>{
  const logger = withCorrelationId(correlationId);
  try {
    if (!process.env.AZURE_STORAGE_CONNECTION_STRING || isMockEnabled()) {
      logger.warn({}, 'Storage: using LOCAL mock adapter');
      return await localStorageAdapter.uploadAudio(file, correlationId);
    }
    const ext = path.extname(file.originalname) || '.webm';
    const blobName = `speech-${Date.now()}-${crypto.randomBytes(8).toString('hex')}${ext}`;
    const containerClient = getContainerClient();
    const blockBlobClient = containerClient.getBlockBlobClient(blobName);
    await blockBlobClient.uploadData(file.buffer, {
      blobHTTPHeaders: { blobContentType: file.mimetype },
    });
    const uploadedAt = new Date();
    logger.info({ blobName, fileSize: file.size }, 'Audio uploaded');
    return { blobName, url: blockBlobClient.url, uploadedAt };
  } catch (err: any) {
    logger.error({ err: err?.message }, 'Audio upload failed');
    throw err;
  }
}

export async function generateSasUrl(blobName: string, ttlSeconds = 600, correlationId: string): Promise<string> {
  const logger = withCorrelationId(correlationId);
  try {
    if (!process.env.AZURE_STORAGE_CONNECTION_STRING || isMockEnabled()) {
      logger.warn({}, 'Storage: using LOCAL mock URL');
      return localStorageAdapter.generateSasUrl(blobName, ttlSeconds, correlationId);
    }
    // Enforce TTL bounds (T146): min 300s, max 900 preferred, hard cap 3600
    if (typeof ttlSeconds !== 'number' || Number.isNaN(ttlSeconds)) ttlSeconds = 600;
    if (ttlSeconds < 300) ttlSeconds = 300;
    if (ttlSeconds > 3600) ttlSeconds = 3600;
    if (ttlSeconds > 900) ttlSeconds = 900; // preferred window
    const conn = process.env.AZURE_STORAGE_CONNECTION_STRING;
    const containerName = process.env.AZURE_STORAGE_CONTAINER_NAME || 'speech-audio';
    if (!conn) throw new Error('AZURE_STORAGE_CONNECTION_STRING not configured');

    const blobServiceClient = BlobServiceClient.fromConnectionString(conn);
    const containerClient = blobServiceClient.getContainerClient(containerName);
    const blobClient = containerClient.getBlobClient(blobName);

    // Extract account name and key from connection string if present
    const matchName = /AccountName=([^;]+)/.exec(conn);
    const matchKey = /AccountKey=([^;]+)/.exec(conn);
    if (!matchName || !matchKey) {
      throw new Error('AccountName or AccountKey not found in connection string');
    }
    const accountName = matchName[1];
    const accountKey = matchKey[1];

    const credential = new StorageSharedKeyCredential(accountName, accountKey);
    const expiresOn = new Date(Date.now() + ttlSeconds * 1000);
    const sasToken = generateBlobSASQueryParameters({
      containerName,
      blobName,
      permissions: BlobSASPermissions.parse('r'),
      expiresOn,
    }, credential).toString();

    const sasUrl = `${blobClient.url}?${sasToken}`;
    logger.info({ blobName, expiresOn: expiresOn.toISOString(), ttlSeconds }, 'SAS URL generated');
    return sasUrl;
  } catch (err: any) {
    logger.error({ err: err?.message }, 'SAS generation failed');
    throw err;
  }
}

export async function deleteAudio(blobName: string, correlationId: string): Promise<void> {
  const logger = withCorrelationId(correlationId);
  try {
    if (!process.env.AZURE_STORAGE_CONNECTION_STRING || isMockEnabled()) {
      logger.warn({}, 'Storage: using LOCAL mock delete');
      return await localStorageAdapter.deleteAudio(blobName, correlationId);
    }
    const containerClient = getContainerClient();
    const blobClient = containerClient.getBlobClient(blobName);
    await blobClient.deleteIfExists();
    logger.info({ blobName }, 'Audio blob deleted');
  } catch (err: any) {
    logger.error({ err: err?.message }, 'Audio delete failed');
    throw err;
  }
}
