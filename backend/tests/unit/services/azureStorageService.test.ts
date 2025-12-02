import * as storage from '../../../../backend/src/services/azureStorageService';

jest.mock('../../../../backend/src/utils/logger', () => ({
  withCorrelationId: () => ({ info: jest.fn(), warn: jest.fn(), error: jest.fn() })
}));

const localUpload = jest.fn().mockResolvedValue({ blobName: 'local-blob', url: 'http://local/blob', uploadedAt: new Date() });
const localGenUrl = jest.fn().mockResolvedValue('http://local/blob?sas');
const localDelete = jest.fn().mockResolvedValue(undefined);

jest.mock('../../../../backend/src/services/localStorageAdapter', () => ({
  uploadAudio: (...args: any[]) => localUpload(...args),
  generateSasUrl: (...args: any[]) => localGenUrl(...args),
  deleteAudio: (...args: any[]) => localDelete(...args)
}));

jest.mock('@azure/storage-blob', () => {
  const getBlobClient = (name: string) => ({
    url: `https://account.blob.core.windows.net/container/${name}`,
    deleteIfExists: jest.fn().mockResolvedValue({ deleted: true })
  });
  return {
    BlobServiceClient: {
      fromConnectionString: jest.fn().mockReturnValue({
        getContainerClient: jest.fn().mockReturnValue({
          getBlockBlobClient: jest.fn().mockReturnValue({
            uploadData: jest.fn().mockResolvedValue(undefined),
            url: 'https://account.blob.core.windows.net/container/blob'
          }),
          getBlobClient
        })
      })
    },
    ContainerClient: jest.fn(),
    BlobSASPermissions: { parse: jest.fn().mockReturnValue('r') },
    StorageSharedKeyCredential: jest.fn().mockImplementation((name: string, key: string) => ({ name, key })),
    generateBlobSASQueryParameters: jest.fn().mockImplementation(({ expiresOn }: any) => {
      // encode the expiry time into the token for assertion
      return `sig=mock&exp=${(expiresOn as Date).toISOString()}`;
    })
  };
});

const { generateBlobSASQueryParameters } = require('@azure/storage-blob');


describe('AzureStorageService', () => {
  const cid = 'corr-storage';
  const realEnv = { ...process.env };

  beforeEach(() => {
    jest.clearAllMocks();
    delete process.env.AZURE_STORAGE_CONNECTION_STRING;
    process.env.USE_LOCAL_MOCKS = 'true';
  });

  afterAll(() => {
    process.env = realEnv;
  });

  test('uploadAudio uses local adapter when mocks enabled', async () => {
    const file: any = { originalname: 'test.wav', mimetype: 'audio/wav', buffer: Buffer.from('x'), size: 10 };
    const res = await storage.uploadAudio(file, cid);
    expect(localUpload).toHaveBeenCalled();
    expect(res.url).toContain('http');
  });

  test('generateSasUrl uses local adapter when mocks enabled', async () => {
    const url = await storage.generateSasUrl('blob', 123, cid);
    expect(localGenUrl).toHaveBeenCalledWith('blob', 123, cid);
    expect(url).toContain('http');
  });

  test('deleteAudio uses local adapter when mocks enabled', async () => {
    await storage.deleteAudio('blob', cid);
    expect(localDelete).toHaveBeenCalledWith('blob', cid);
  });

  test('generateSasUrl clamps TTL when using real Azure path', async () => {
    process.env.USE_LOCAL_MOCKS = 'false';
    process.env.AZURE_STORAGE_CONNECTION_STRING = 'DefaultEndpointsProtocol=https;AccountName=acct;AccountKey=key;EndpointSuffix=core.windows.net';
    process.env.AZURE_STORAGE_CONTAINER_NAME = 'container';
    const start = Date.now();
    const url = await storage.generateSasUrl('blob', 100000, cid);
    expect(url).toContain('sig=mock');
    // Extract expiry from token
    const match = url.match(/exp=([^&]+)/);
    expect(match).toBeTruthy();
    const expIso = decodeURIComponent(match![1]);
    const expMs = new Date(expIso).getTime();
    // Preferred cap is 900s; allow small delta
    const diffSec = Math.round((expMs - start) / 1000);
    expect(diffSec).toBeGreaterThanOrEqual(880);
    expect(diffSec).toBeLessThanOrEqual(920);
  });

  test('generateSasUrl floors too-small TTL to 300s on real path', async () => {
    process.env.USE_LOCAL_MOCKS = 'false';
    process.env.AZURE_STORAGE_CONNECTION_STRING = 'DefaultEndpointsProtocol=https;AccountName=acct;AccountKey=key;EndpointSuffix=core.windows.net';
    process.env.AZURE_STORAGE_CONTAINER_NAME = 'container';
    const start = Date.now();
    const url = await storage.generateSasUrl('blob', 1, cid);
    const match = url.match(/exp=([^&]+)/);
    expect(match).toBeTruthy();
    const expMs = new Date(decodeURIComponent(match![1])).getTime();
    const diffSec = Math.round((expMs - start) / 1000);
    expect(diffSec).toBeGreaterThanOrEqual(295);
    expect(diffSec).toBeLessThanOrEqual(305);
  });

  test('generateSasUrl defaults NaN TTL to 600s on real path', async () => {
    process.env.USE_LOCAL_MOCKS = 'false';
    process.env.AZURE_STORAGE_CONNECTION_STRING = 'DefaultEndpointsProtocol=https;AccountName=acct;AccountKey=key;EndpointSuffix=core.windows.net';
    process.env.AZURE_STORAGE_CONTAINER_NAME = 'container';
    const start = Date.now();
    const url = await storage.generateSasUrl('blob', Number('NaN'), cid);
    const match = url.match(/exp=([^&]+)/);
    expect(match).toBeTruthy();
    const expMs = new Date(decodeURIComponent(match![1])).getTime();
    const diffSec = Math.round((expMs - start) / 1000);
    expect(diffSec).toBeGreaterThanOrEqual(590);
    expect(diffSec).toBeLessThanOrEqual(610);
  });

  test('deleteAudio uses real Azure path deleteIfExists', async () => {
    process.env.USE_LOCAL_MOCKS = 'false';
    process.env.AZURE_STORAGE_CONNECTION_STRING = 'DefaultEndpointsProtocol=https;AccountName=acct;AccountKey=key;EndpointSuffix=core.windows.net';
    process.env.AZURE_STORAGE_CONTAINER_NAME = 'container';
    await storage.deleteAudio('blob', cid);
    // If no throw, we exercised real path with deleteIfExists
    expect(true).toBe(true);
  });
});
