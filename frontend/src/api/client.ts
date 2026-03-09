import type { PredictResponse, HealthResponse, DemoImagesResponse, HistoryResponse, InsightsResponse } from './types';

const BASE = '/api';

async function handleRes<T>(res: Response): Promise<T> {
  if (!res.ok) {
    const text = await res.text();
    throw new Error(text || `HTTP ${res.status}`);
  }
  return res.json() as Promise<T>;
}

export async function health(): Promise<HealthResponse> {
  const res = await fetch(`${BASE}/health`);
  return handleRes<HealthResponse>(res);
}

export async function getDemoImages(): Promise<DemoImagesResponse> {
  const res = await fetch(`${BASE}/demo-images`);
  return handleRes<DemoImagesResponse>(res);
}

export function getDemoImageUrl(filename: string): string {
  return `${BASE}/demo-images/${encodeURIComponent(filename)}`;
}

export async function predict(image: File, fruitType: 'apple' | 'banana' | 'strawberry' | 'auto' = 'auto'): Promise<PredictResponse> {
  const form = new FormData();
  form.append('image', image);
  form.append('fruit_type', fruitType);
  const res = await fetch(`${BASE}/predict`, {
    method: 'POST',
    body: form,
  });
  return handleRes<PredictResponse>(res);
}

export async function getHistory(): Promise<HistoryResponse> {
  const res = await fetch(`${BASE}/history`);
  return handleRes<HistoryResponse>(res);
}

export async function clearHistory(): Promise<void> {
  const res = await fetch(`${BASE}/history/clear`, { method: 'POST' });
  if (!res.ok) throw new Error('Failed to clear history');
}

export async function getInsights(): Promise<InsightsResponse> {
  const res = await fetch(`${BASE}/insights`);
  return handleRes<InsightsResponse>(res);
}
