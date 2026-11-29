import { describe, expect, it } from 'vitest';
import { getModelId, getModelStats, getModels } from '@/data/portal';
import {
  formatAccuracy,
  formatCount,
  formatHours,
  formatParams,
  formatSampleRate,
  slugify,
} from './format';

describe('formatters', () => {
  it('formats parameter counts', () => {
    expect(formatParams(146500)).toBe('147 K');
    expect(formatParams(1_462_000)).toBe('1.46 M');
    expect(formatParams(null)).toBe('—');
    expect(formatParams(undefined)).toBe('—');
  });

  it('formats accuracy with three decimals', () => {
    expect(formatAccuracy(0.889)).toBe('0.889');
    expect(formatAccuracy(null)).toBe('—');
  });

  it('formats dataset measurements', () => {
    expect(formatCount(6500)).toMatch(/6.500/);
    expect(formatHours(3.61)).toMatch(/3,6 ч/);
    expect(formatSampleRate(44100)).toMatch(/44,1 кГц/);
    expect(formatHours(null)).toBe('—');
  });

  it('slugifies model names', () => {
    expect(slugify('AST-Distill-XS')).toBe('ast-distill-xs');
    expect(slugify('CNN + GRU')).toBe('cnn-gru');
  });
});

describe('model selectors', () => {
  it('builds canonical API ids', () => {
    const model = getModels('traffic').find((item) => item.name === 'MobileNet 1.0');
    expect(model).toBeDefined();
    if (model) expect(getModelId('traffic', model)).toBe('traffic-model-placeholder');
  });

  it('summarises a project', () => {
    expect(getModelStats('traffic')).toEqual({
      count: 5,
      best: '0.909',
      min: '75 K',
    });
  });
});
