export type DependencyState = 'up' | 'down';

export interface HealthResponseDto {
  status: 'ok' | 'degraded';
  service: string;
  dependencies: Record<string, DependencyState>;
  timestamp: string;
}
