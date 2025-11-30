import apiClient from './client';

export type Speech = {
  id: string;
  userId: string;
  title: string;
  description?: string | null;
  recordDate: string;
  status: string;
  mode?: 'practice' | 'evaluation';
  audioMetadata?: {
    filePath: string;
    format: 'MP3' | 'WAV' | 'M4A' | 'OGG' | 'WEBM';
    fileSize: number;
    duration: number;
    sampleRate?: number | null;
    uploadedAt: string;
  } | null;
  transcript?: any | null;
  speechAnalysis?: any | null;
  aiFeedback?: {
    overallScore?: number;
    pacingScore?: number;
    toneScore?: number;
    clarityScore?: number;
    sentimentScore?: number;
    languageComplexity?: number;
    comments?: string;
    strengths?: string[];
    improvements?: string[];
    recommendations?: string[];
    modelVersion?: string;
    generatedAt?: string;
    error?: string | null;
  } | null;
  lastStageTimestamps?: Record<string, string>;
  createdAt: string;
  updatedAt: string;
  completedAt?: string | null;
};

export type StatusResponse = {
  correlationId: string;
  id: string;
  status: string;
  lastStageTimestamps?: Record<string, string>;
  updatedAt: string;
  progress?: { jobStatus: string; attempts: number };
  error?: string | null;
};

export type AudioUrlResponse = {
  correlationId: string;
  url: string;
  expiresAt: string;
  ttlSeconds: number;
};

export async function uploadSpeech(
  token: string,
  file: File,
  metadata: { title: string; description?: string; mode?: 'practice' | 'evaluation' },
  onProgress?: (percent: number) => void
): Promise<Speech> {
  const form = new FormData();
  form.append('file', file);
  form.append('title', metadata.title);
  if (metadata.description) form.append('description', metadata.description);
  if (metadata.mode) form.append('mode', metadata.mode);

  const res = await apiClient.post('/api/speeches/upload', form, {
    headers: { Authorization: `Bearer ${token}` },
    onUploadProgress: (evt) => {
      if (!evt.total) return;
      const pct = Math.round((evt.loaded * 100) / evt.total);
      onProgress?.(pct);
    },
  });
  return res.data.speech as Speech;
}

export async function getSpeech(token: string, id: string): Promise<Speech> {
  const res = await apiClient.get(`/api/speeches/${id}`, { headers: { Authorization: `Bearer ${token}` } });
  return res.data.speech as Speech;
}

export async function getSpeechStatus(token: string, id: string): Promise<StatusResponse> {
  const res = await apiClient.get(`/api/speeches/${id}/status`, { headers: { Authorization: `Bearer ${token}` } });
  return res.data as StatusResponse;
}

export async function getSpeechFeedback(token: string, id: string): Promise<{ feedback: Speech['aiFeedback'] | null }> {
  const res = await apiClient.get(`/api/speeches/${id}/feedback`, { headers: { Authorization: `Bearer ${token}` } });
  return res.data as { feedback: Speech['aiFeedback'] | null };
}

export async function getAudioUrl(token: string, id: string, ttlSeconds?: number): Promise<AudioUrlResponse> {
  const res = await apiClient.get(`/api/speeches/${id}/audio-url`, {
    headers: { Authorization: `Bearer ${token}` },
    params: ttlSeconds ? { ttlSeconds } : undefined,
  });
  return res.data as AudioUrlResponse;
}

export async function listSpeeches(
  token: string,
  params?: { page?: number; limit?: number; status?: string; mode?: 'practice' | 'evaluation'; includeDeleted?: boolean }
): Promise<{ speeches: Speech[]; pagination: { page: number; limit: number; totalCount: number; totalPages: number } }> {
  const res = await apiClient.get('/api/speeches', {
    headers: { Authorization: `Bearer ${token}` },
    params,
  });
  return res.data as any;
}

export async function updateSpeech(
  token: string,
  id: string,
  payload: { title?: string; description?: string | null }
): Promise<Speech> {
  const res = await apiClient.patch(`/api/speeches/${id}`, payload, {
    headers: { Authorization: `Bearer ${token}` },
  });
  return res.data.speech as Speech;
}

export async function deleteSpeech(
  token: string,
  id: string,
  opts?: { permanent?: boolean }
): Promise<{ message: string }> {
  const res = await apiClient.delete(`/api/speeches/${id}`, {
    headers: { Authorization: `Bearer ${token}` },
    params: { permanent: opts?.permanent ? 'true' : 'false' },
  });
  return res.data as any;
}

export async function restoreSpeech(token: string, id: string): Promise<{ speech: Speech; correlationId: string } | { message: string }> {
  const res = await apiClient.post(`/api/speeches/${id}/restore`, null, {
    headers: { Authorization: `Bearer ${token}` },
  });
  return res.data as any;
}
