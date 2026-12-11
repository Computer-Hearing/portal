import { afterEach, describe, expect, it } from 'vitest';
import type { Model } from '@/data/portal';
import rawPortal from './portal.json';
import {
  applyPortalData,
  getDatasetHours,
  getDatasetStats,
  getModelId,
  getModelStats,
  getModels,
  getModelsByAccuracy,
  getPortalData,
  getProject,
  getProjects,
  isProjectId,
  parsePortalData,
  pickAccuracy,
  resetPortalData,
  subscribePortalData,
} from '@/data/portal';

function clone<T>(value: T): T {
  return JSON.parse(JSON.stringify(value)) as T;
}

afterEach(() => {
  resetPortalData();
});

const PROJECT_MODEL_COUNTS = {
  traffic: 5,
  road: 2,
  siren: 1,
  diag: 1,
} as const;

function isHttpUrl(value: string): boolean {
  return value.startsWith('https://') || value.startsWith('http://');
}

describe('portal golden data (schema v2)', () => {
  const projects = getProjects();

  it('contains four projects and nine models', () => {
    expect(projects).toHaveLength(4);
    expect(projects.reduce((total, project) => total + project.models.length, 0)).toBe(9);

    for (const project of projects) {
      expect(project.models).toHaveLength(PROJECT_MODEL_COUNTS[project.id]);
    }
  });

  it('has unique project, dataset and model ids', () => {
    const projectIds = projects.map((project) => project.id);
    const datasetIds = projects.flatMap((project) =>
      project.datasets.map((dataset) => `${project.id}/${dataset.id}`),
    );
    const modelIds = projects.flatMap((project) => project.models.map((model) => model.id));

    expect(new Set(projectIds).size).toBe(projectIds.length);
    expect(new Set(datasetIds).size).toBe(datasetIds.length);
    expect(new Set(modelIds).size).toBe(modelIds.length);
  });

  it('uses canonical model ids from portal.json', () => {
    for (const project of projects) {
      for (const model of project.models) {
        expect(model.id).toBeTruthy();
        expect(getModelId(project.id, model)).toBe(model.id);
      }
    }
  });

  it('resolves training and evaluation references', () => {
    for (const project of projects) {
      for (const model of project.models) {
        for (const ref of [...model.trainingDatasets, ...model.evaluations]) {
          const dataset = project.datasets.find((item) => item.id === ref.datasetId);
          expect(dataset, `${model.id} -> ${ref.datasetId}`).toBeDefined();
          if (ref.variantId) {
            expect(
              dataset?.variants.some((variant) => variant.id === ref.variantId),
              `${model.id} -> ${ref.variantId}`,
            ).toBe(true);
          }
        }
      }
    }
  });

  it('keeps dataset descriptions and downloads usable', () => {
    for (const project of projects) {
      expect(project.datasets.length).toBeGreaterThan(0);
      for (const dataset of project.datasets) {
        expect(dataset.name).toBeTruthy();
        expect(dataset.description).toBeTruthy();
        for (const download of dataset.downloads) {
          expect(isHttpUrl(download.url)).toBe(true);
        }
        for (const variant of dataset.variants) {
          for (const download of variant.downloads) {
            expect(isHttpUrl(download.url)).toBe(true);
          }
        }
      }
    }
  });

  it('derives dataset volume from clip length and count', () => {
    const traffic = getProject('traffic');
    const dataset = traffic.datasets[0];
    const hours = getDatasetHours(dataset);

    expect(hours).not.toBeNull();
    expect(hours).toBeCloseTo(3.61, 2);
    expect(getDatasetStats(traffic, dataset)).toHaveLength(6);
  });

  it('provides artifact links for ready and draft models', () => {
    const withArtifacts = getProjects()
      .flatMap((project) => project.models)
      .filter((model) => model.status !== 'placeholder');

    expect(withArtifacts.length).toBeGreaterThan(0);
    for (const model of withArtifacts) {
      expect(Array.isArray(model.artifacts)).toBe(true);
      for (const artifact of model.artifacts) {
        expect(artifact.format).toBeTruthy();
        expect(isHttpUrl(artifact.url)).toBe(true);
      }
    }
  });

  it('keeps placeholder models nullable', () => {
    const siren = getModels('siren')[0];
    expect(siren.status).toBe('placeholder');
    expect(siren.accuracy).toBeNull();
    expect(siren.parameterCount).toBeNull();
    expect(siren.input).toBeNull();
    expect(siren.artifacts).toHaveLength(0);
  });

  it('picks test accuracy from evaluations', () => {
    const traffic = getModels('traffic');
    const mobileNet = traffic.find((model) => model.name === 'MobileNet 1.0') as Model;
    const road = getModels('road')[0];

    expect(pickAccuracy(mobileNet)).toBeCloseTo(0.895, 3);
    expect(mobileNet.accuracy).toBeCloseTo(0.895, 3);
    expect(road.accuracy).toBeCloseTo(0.9897, 4);
  });

  it('sorts models with metrics first', () => {
    const sorted = getModelsByAccuracy(getModels('siren'));
    expect(sorted[0].accuracy).toBeNull();
  });

  it('summarises projects with and without metrics', () => {
    expect(getModelStats('traffic')).toEqual({
      count: 5,
      best: '0.909',
      min: '75 K',
    });
    expect(getModelStats('siren')).toEqual({
      count: 1,
      best: '—',
      min: '—',
    });
  });

  it('keeps project lookups working', () => {
    expect(getProject('traffic').id).toBe('traffic');
    expect(getProject('unknown').id).toBe('traffic');
    expect(getModels('traffic')).toHaveLength(5);
    expect(isProjectId('siren')).toBe(true);
    expect(isProjectId('unknown')).toBe(false);
    expect(isProjectId(null)).toBe(false);
  });
});

describe('portal data validation and updates', () => {
  it('accepts the golden payload as remote data and derives accuracy', () => {
    const parsed = parsePortalData(rawPortal);
    const traffic = parsed.projects.find((project) => project.id === 'traffic');
    const mobileNet = traffic?.models.find((model) => model.name === 'MobileNet 1.0');

    expect(parsed.projects).toHaveLength(4);
    expect(mobileNet?.accuracy).toBeCloseTo(0.895, 3);
  });

  it('rejects unsupported schema versions and unknown projects', () => {
    const badSchema = clone(rawPortal);
    badSchema.schemaVersion = 1;
    expect(() => parsePortalData(badSchema)).toThrow(/schema version/);

    const unknownProject = clone(rawPortal);
    unknownProject.projects[0].id = 'unknown';
    expect(() => parsePortalData(unknownProject)).toThrow(/unsupported project id/);

    expect(() => parsePortalData(null)).toThrow(/expected an object/);
    expect(() => parsePortalData([])).toThrow(/expected an object/);
  });

  it('rejects duplicate ids and broken references', () => {
    const duplicateProject = clone(rawPortal);
    duplicateProject.projects[1].id = duplicateProject.projects[0].id;
    expect(() => parsePortalData(duplicateProject)).toThrow(/duplicate project id/);

    const brokenRef = clone(rawPortal);
    brokenRef.projects[0].models[0].trainingDatasets[0].datasetId = 'missing';
    expect(() => parsePortalData(brokenRef)).toThrow(/unknown dataset/);
  });

  it('rejects non-HTTP download and artifact URLs', () => {
    const badDownload = clone(rawPortal);
    badDownload.projects[0].datasets[0].downloads[0].url = 'javascript:alert(1)';
    expect(() => parsePortalData(badDownload)).toThrow(/HTTP\(S\) URL/);

    const badArtifact = clone(rawPortal);
    badArtifact.projects[0].models[0].artifacts[0].url = 'data:text/plain,hello';
    expect(() => parsePortalData(badArtifact)).toThrow(/HTTP\(S\) URL/);
  });

  it('notifies subscribers only when applied data changes', () => {
    let calls = 0;
    const unsubscribe = subscribePortalData(() => {
      calls += 1;
    });

    try {
      applyPortalData(getPortalData());
      expect(calls).toBe(0);

      const changed = clone(rawPortal);
      changed.name = `${changed.name} (updated)`;
      applyPortalData(changed);
      expect(calls).toBe(1);
      expect(getPortalData().name).toBe(changed.name);

      applyPortalData(rawPortal);
      expect(calls).toBe(2);
    } finally {
      unsubscribe();
    }
  });
});
