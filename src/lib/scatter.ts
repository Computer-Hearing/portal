import type { Model, ProjectId } from '@/data/portal';
import { getModelId } from '@/data/portal';

export interface ScatterDomain {
  xMax: number;
  yMin: number;
  yMax: number;
}

export interface ScatterPoint {
  model: Model;
  id: string;
  left: number;
  top: number;
  best: boolean;
}

export interface ScatterTick {
  position: number;
  label: string;
}

export interface ScatterData {
  points: ScatterPoint[];
  pareto: Array<{ left: number; top: number }>;
  xTicks: ScatterTick[];
  yTicks: ScatterTick[];
  domain: ScatterDomain | null;
}

/** Округляет вверх до «красивого» значения: 1, 2, 2.5 или 5 × 10^n. */
export function niceCeil(value: number): number {
  if (!Number.isFinite(value) || value <= 0) return 1;
  const exponent = 10 ** Math.floor(Math.log10(value));
  const fraction = value / exponent;
  const nice = fraction <= 1 ? 1 : fraction <= 2 ? 2 : fraction <= 2.5 ? 2.5 : fraction <= 5 ? 5 : 10;
  return nice * exponent;
}

export function xPercent(params: number, xMax: number): number {
  return xMax > 0 ? (params / xMax) * 100 : 0;
}

export function yPercent(accuracy: number, yMin: number, yMax: number): number {
  const span = yMax - yMin;
  return span > 0 ? (1 - (accuracy - yMin) / span) * 100 : 0;
}

function buildDomain(models: Model[]): ScatterDomain {
  const maxParams = Math.max(...models.map((model) => model.parameterCount ?? 0));
  const xMax = niceCeil(maxParams * 1.15);

  const accuracies = models.map((model) => model.accuracy ?? 0);
  const min = Math.min(...accuracies);
  const max = Math.max(...accuracies);
  const pad = Math.max(0.01, (max - min) * 0.15);

  let yMin = Math.max(0, Math.floor((min - pad) * 100) / 100);
  let yMax = Math.min(1, Math.ceil((max + pad) * 100) / 100);
  if (yMax - yMin < 0.02) {
    yMin = Math.max(0, yMin - 0.01);
    yMax = Math.min(1, yMax + 0.01);
  }

  return { xMax, yMin, yMax };
}

function formatAxisTick(value: number): string {
  if (value === 0) return '0';
  if (value >= 1_000_000) return `${Number((value / 1_000_000).toFixed(2))} M`;
  if (value >= 1_000) return `${Number((value / 1_000).toFixed(0))} K`;
  return String(value);
}

export function buildScatterData(models: Model[], projectId: ProjectId): ScatterData {
  const plottable = models.filter(
    (model) =>
      model.parameterCount != null
      && Number.isFinite(model.parameterCount)
      && model.parameterCount > 0
      && model.accuracy != null
      && Number.isFinite(model.accuracy),
  );

  if (plottable.length === 0) {
    return { points: [], pareto: [], xTicks: [], yTicks: [], domain: null };
  }

  const domain = buildDomain(plottable);
  const sortedByParams = [...plottable].sort(
    (a, b) => (a.parameterCount ?? 0) - (b.parameterCount ?? 0),
  );
  const bestModels = new Set<Model>();
  const pareto: Array<{ left: number; top: number }> = [];

  let bestAccuracy = -1;
  for (const model of sortedByParams) {
    const accuracy = model.accuracy ?? 0;
    if (accuracy > bestAccuracy) {
      bestAccuracy = accuracy;
      bestModels.add(model);
      pareto.push({
        left: xPercent(model.parameterCount ?? 0, domain.xMax),
        top: yPercent(accuracy, domain.yMin, domain.yMax),
      });
    }
  }

  return {
    points: sortedByParams.map((model) => ({
      model,
      id: getModelId(projectId, model),
      left: xPercent(model.parameterCount ?? 0, domain.xMax),
      top: yPercent(model.accuracy ?? 0, domain.yMin, domain.yMax),
      best: bestModels.has(model),
    })),
    pareto,
    xTicks: [0, 0.25, 0.5, 0.75, 1].map((share) => ({
      position: share * 100,
      label: formatAxisTick(share * domain.xMax),
    })),
    yTicks: [0, 0.25, 0.5, 0.75, 1].map((share) => {
      const value = domain.yMax - share * (domain.yMax - domain.yMin);
      return {
        position: share * 100,
        label: value.toFixed(3),
      };
    }),
    domain,
  };
}
