export type FruitType = 'apple' | 'banana' | 'strawberry' | 'auto';
export type QualityLabel = 'fresh' | 'damaged' | 'rotten';
export type RipenessLabel = 'unripe' | 'ripe' | 'overripe';
export type SafetyLabel = 'safe' | 'moderate_risk' | 'unsafe';
export type Recommendation = 'eat_now' | 'process_soon' | 'discard' | 'retake_photo';

export interface PredictResponse {
  fruit_type: string;
  quality: { label: QualityLabel; confidence: number };
  ripeness: { label: RipenessLabel; confidence: number };
  safety: { label: SafetyLabel; confidence: number };
  recommendation: Recommendation;
  reasons: string[];
  warnings: string[];
  explainability: { gradcam_overlay_base64: string };
  timings_ms: { preprocess?: number; inference?: number; postprocess?: number; total?: number };
  is_fruit?: boolean;
  /** [fresh, damaged, rotten] probabilities */
  quality_scores?: number[];
  /** [unripe, ripe, overripe] probabilities */
  ripeness_scores?: number[];
  /** Human-readable summary of the scan result */
  description?: string;
}

export interface InsightsResponse {
  total_scans: number;
  by_quality: Record<string, number>;
  by_ripeness: Record<string, number>;
  by_safety: Record<string, number>;
  by_recommendation: Record<string, number>;
  by_fruit_type: Record<string, number>;
}

export interface HealthResponse {
  status: string;
  model_loaded: boolean;
}

export interface DemoImagesResponse {
  paths: string[];
}

export interface HistoryItem {
  id: string;
  timestamp: string;
  result: PredictResponse;
  thumbnail_base64?: string;
}

export interface HistoryResponse {
  items: HistoryItem[];
}
