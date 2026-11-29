import { describe, expect, it } from 'vitest';
import { getModels } from '@/data/portal';
import { buildScatterData, niceCeil, xPercent, yPercent } from './scatter';

describe('scatter scale', () => {
  it('maps the axis boundaries to 0..100 percent', () => {
    expect(xPercent(0, 2_000_000)).toBe(0);
    expect(xPercent(2_000_000, 2_000_000)).toBe(100);
    expect(yPercent(0.7, 0.7, 0.9)).toBe(100);
    expect(yPercent(0.9, 0.7, 0.9)).toBe(0);
  });

  it('rounds axis maxima up to a readable value', () => {
    expect(niceCeil(1_946_881)).toBe(2_000_000);
    expect(niceCeil(951_000)).toBe(1_000_000);
  });
});

describe('buildScatterData', () => {
  const models = getModels('traffic');
  const data = buildScatterData(models, 'traffic');

  it('returns one point per model with metrics', () => {
    expect(data.points).toHaveLength(models.length);
    expect(data.domain).not.toBeNull();
  });

  it('keeps all points inside the chart', () => {
    for (const point of data.points) {
      expect(point.left).toBeGreaterThanOrEqual(0);
      expect(point.left).toBeLessThanOrEqual(100);
      expect(point.top).toBeGreaterThanOrEqual(0);
      expect(point.top).toBeLessThanOrEqual(100);
    }
  });

  it('marks the pareto front and keeps it monotonic', () => {
    const best = data.points.filter((point) => point.best);
    expect(best.length).toBeGreaterThan(0);

    for (let index = 1; index < best.length; index += 1) {
      expect(best[index].model.parameterCount ?? 0).toBeGreaterThan(
        best[index - 1].model.parameterCount ?? 0,
      );
      expect(best[index].model.accuracy ?? 0).toBeGreaterThan(
        best[index - 1].model.accuracy ?? 0,
      );
    }
  });

  it('generates axis ticks', () => {
    expect(data.xTicks).toHaveLength(5);
    expect(data.yTicks).toHaveLength(5);
    expect(data.xTicks.at(-1)?.label).toBe('2 M');
  });

  it('returns an empty chart for placeholder projects', () => {
    const empty = buildScatterData(getModels('siren'), 'siren');
    expect(empty.points).toHaveLength(0);
    expect(empty.domain).toBeNull();
    expect(empty.xTicks).toHaveLength(0);
  });
});
