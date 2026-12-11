// Данные портала: типы, доступ к golden-файлу portal.json и выборки по нему.
// portal.json имеет схему v2: у проекта несколько датасетов и вариантов,
// у моделей — статусы, evaluations и artifacts вместо старых weights.
import raw from './portal.json';
import {
  formatCount,
  formatHours,
  formatParams,
  formatSampleRate,
  slugify,
} from '@/lib/format';

// ---------------------------------------------------------------------------
// Типы
// ---------------------------------------------------------------------------

export type ProjectId = 'traffic' | 'road' | 'siren' | 'diag';

export type Status = 'ready' | 'draft' | 'placeholder';

export interface DownloadLink {
  label: string;
  format: string;
  url: string;
}

export interface DatasetVariant {
  id: string;
  name: string;
  status: Status;
  representation: string;
  preprocessing: string | null;
  clipCount: number | null;
  split: string | null;
  downloads: DownloadLink[];
}

export interface Dataset {
  id: string;
  name: string;
  status: Status;
  description: string;
  license: string | null;
  /** Длительность одного клипа в секундах. */
  durationSeconds: number | null;
  clipCount: number | null;
  sampleRateHz: number | null;
  channels: number | null;
  split: string | null;
  downloads: DownloadLink[];
  variants: DatasetVariant[];
}

export interface Stat {
  label: string;
  value: string;
}

export interface ModelInput {
  representation: string;
  melBins: number;
  frames: number;
  channels: number;
}

export interface TrainingRef {
  datasetId: string;
  variantId: string | null;
}

export interface Evaluation {
  datasetId: string;
  variantId: string | null;
  split: string;
  metrics: Record<string, number>;
}

export interface Artifact {
  format: string;
  url: string;
}

export interface Model {
  id: string;
  name: string;
  status: Status;
  description: string;
  architecture: string | null;
  parameterCount: number | null;
  /** Единая accuracy для карточек и графика: test-метрика из evaluations. */
  accuracy: number | null;
  input: ModelInput | null;
  trainingDatasets: TrainingRef[];
  evaluations: Evaluation[];
  artifacts: Artifact[];
}

export interface Project {
  id: ProjectId;
  code: string;
  name: string;
  shortName: string;
  subtitle: string;
  description: string;
  classes: string[];
  classesStatus: Status;
  datasets: Dataset[];
  models: Model[];
}

export interface ModelStats {
  count: number;
  best: string;
  min: string;
}

export interface PortalData {
  schemaVersion: number;
  updatedAt: string;
  name: string;
  description: string;
  projects: Project[];
}

type RawModel = Omit<Model, 'accuracy'>;
type RawProject = Omit<Project, 'models'> & { models: RawModel[] };
type RawPortalData = Omit<PortalData, 'projects'> & { projects: RawProject[] };

// ---------------------------------------------------------------------------
// Нормализация и проверка
// ---------------------------------------------------------------------------

function normalizeMetricKey(value: string): string {
  return value.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
}

/**
 * В evaluations лежат разные наборы метрик. Для карточки нужен один
 * показатель: у traffic это combined accuracy (multitask), у road — accuracy.
 */
export function pickAccuracy(model: Pick<Model, 'evaluations'>): number | null {
  const evaluation = model.evaluations.find((item) => item.split === 'test')
    ?? model.evaluations[0];
  if (!evaluation) return null;

  const metrics = new Map<string, number>();
  for (const [key, value] of Object.entries(evaluation.metrics)) {
    metrics.set(normalizeMetricKey(key), value);
  }

  for (const key of ['combined accuracy', 'accuracy', 'category accuracy', 'target accuracy']) {
    const value = metrics.get(key);
    if (value != null && Number.isFinite(value)) return value;
  }

  return null;
}

const KNOWN_PROJECT_IDS = new Set<string>(['traffic', 'road', 'siren', 'diag']);

function assertHttpUrl(value: unknown, where: string): void {
  if (typeof value !== 'string') {
    throw new Error(`portal.json: ${where} must be an HTTP(S) URL`);
  }
  try {
    const url = new URL(value);
    if (url.protocol !== 'http:' && url.protocol !== 'https:') throw new Error('bad protocol');
  } catch {
    throw new Error(`portal.json: ${where} must be an HTTP(S) URL`);
  }
}

function validatePortalData(portal: RawPortalData) {
  if (!portal || typeof portal !== 'object' || Array.isArray(portal)) {
    throw new Error('portal.json: expected an object');
  }
  if (portal.schemaVersion !== 2) {
    throw new Error(`portal.json: unsupported schema version ${portal.schemaVersion}`);
  }
  if (!Array.isArray(portal.projects) || portal.projects.length === 0) {
    throw new Error('portal.json: projects must not be empty');
  }

  const projectIds = new Set<string>();
  const modelIds = new Set<string>();
  const datasetKeys = new Set<string>();
  const statuses = new Set<Status>(['ready', 'draft', 'placeholder']);

  const assertStatus = (status: Status, where: string) => {
    if (!statuses.has(status)) {
      throw new Error(`portal.json: ${where} has unsupported status "${status}"`);
    }
  };

  for (const project of portal.projects) {
    if (!KNOWN_PROJECT_IDS.has(project.id)) {
      throw new Error(`portal.json: unsupported project id "${project.id}"`);
    }
    if (projectIds.has(project.id)) {
      throw new Error(`portal.json: duplicate project id "${project.id}"`);
    }
    projectIds.add(project.id);
    assertStatus(project.classesStatus, `project "${project.id}" classes`);
    if (
      !Array.isArray(project.classes)
      || !project.classes.every((item) => typeof item === 'string')
    ) {
      throw new Error(`portal.json: project "${project.id}" classes must be a string array`);
    }

    if (!Array.isArray(project.datasets) || project.datasets.length === 0) {
      throw new Error(`portal.json: project "${project.id}" has no datasets`);
    }
    if (!Array.isArray(project.models)) {
      throw new Error(`portal.json: project "${project.id}" has no models array`);
    }

    const datasets = new Map<string, Dataset>();
    for (const dataset of project.datasets) {
      const key = `${project.id}/${dataset.id}`;
      if (datasetKeys.has(key)) {
        throw new Error(`portal.json: duplicate dataset id "${dataset.id}" in "${project.id}"`);
      }
      datasetKeys.add(key);
      datasets.set(dataset.id, dataset);
      assertStatus(dataset.status, `dataset "${dataset.id}"`);

      if (!Array.isArray(dataset.variants)) {
        throw new Error(`portal.json: dataset "${dataset.id}" has no variants array`);
      }
      if (!Array.isArray(dataset.downloads)) {
        throw new Error(`portal.json: dataset "${dataset.id}" has no downloads array`);
      }
      for (const [index, download] of dataset.downloads.entries()) {
        assertHttpUrl(download.url, `dataset "${dataset.id}" download ${index + 1}`);
      }

      const variantIds = new Set<string>();
      for (const variant of dataset.variants) {
        if (variantIds.has(variant.id)) {
          throw new Error(
            `portal.json: duplicate variant id "${variant.id}" in dataset "${dataset.id}"`,
          );
        }
        variantIds.add(variant.id);
        assertStatus(variant.status, `variant "${variant.id}"`);
        if (!Array.isArray(variant.downloads)) {
          throw new Error(`portal.json: variant "${variant.id}" has no downloads array`);
        }
        for (const [index, download] of variant.downloads.entries()) {
          assertHttpUrl(download.url, `variant "${variant.id}" download ${index + 1}`);
        }
      }
    }

    for (const model of project.models) {
      if (!model.id) {
        throw new Error(`portal.json: model "${model.name}" has no id`);
      }
      if (modelIds.has(model.id)) {
        throw new Error(`portal.json: duplicate model id "${model.id}"`);
      }
      modelIds.add(model.id);
      assertStatus(model.status, `model "${model.id}"`);

      if (!Array.isArray(model.trainingDatasets)) {
        throw new Error(`portal.json: model "${model.id}" has no trainingDatasets array`);
      }
      if (!Array.isArray(model.evaluations)) {
        throw new Error(`portal.json: model "${model.id}" has no evaluations array`);
      }
      if (!Array.isArray(model.artifacts)) {
        throw new Error(`portal.json: model "${model.id}" has no artifacts array`);
      }

      for (const evaluation of model.evaluations) {
        if (
          !evaluation.metrics
          || typeof evaluation.metrics !== 'object'
          || Array.isArray(evaluation.metrics)
        ) {
          throw new Error(`portal.json: model "${model.id}" evaluation metrics must be an object`);
        }
      }
      for (const [index, artifact] of model.artifacts.entries()) {
        assertHttpUrl(artifact.url, `model "${model.id}" artifact ${index + 1}`);
      }

      const refs = [
        ...model.trainingDatasets.map((ref) => ({ ref, where: 'trainingDatasets' })),
        ...model.evaluations.map((ref) => ({ ref, where: 'evaluations' })),
      ];
      for (const { ref, where } of refs) {
        const dataset = datasets.get(ref.datasetId);
        if (!dataset) {
          throw new Error(
            `portal.json: model "${model.id}" ${where} references unknown dataset "${ref.datasetId}"`,
          );
        }
        if (ref.variantId && !dataset.variants.some((variant) => variant.id === ref.variantId)) {
          throw new Error(
            `portal.json: model "${model.id}" ${where} references unknown variant "${ref.variantId}"`,
          );
        }
      }
    }
  }
}

function buildPortalData(rawData: RawPortalData): PortalData {
  return {
    ...rawData,
    projects: rawData.projects.map((project) => ({
      ...project,
      models: project.models.map((model) => ({
        ...model,
        accuracy: pickAccuracy(model),
      })),
    })),
  };
}

/**
 * Проверяет и нормализует данные портала. Используется и для встроенного
 * portal.json, и для данных, загруженных из S3.
 */
export function parsePortalData(value: unknown): PortalData {
  if (!value || typeof value !== 'object' || Array.isArray(value)) {
    throw new Error('portal.json: expected an object');
  }
  const rawData = value as RawPortalData;
  validatePortalData(rawData);
  return buildPortalData(rawData);
}

const bundledData = parsePortalData(raw as unknown);
let data = bundledData;

type PortalDataListener = () => void;
const portalDataListeners = new Set<PortalDataListener>();

export function subscribePortalData(listener: PortalDataListener): () => void {
  portalDataListeners.add(listener);
  return () => {
    portalDataListeners.delete(listener);
  };
}

function notifyPortalData(): void {
  for (const listener of portalDataListeners) listener();
}

function samePortalData(left: PortalData, right: PortalData): boolean {
  return left === right || JSON.stringify(left) === JSON.stringify(right);
}

/**
 * Применяет новые данные. Если данные совпадают с текущими, подписчики
 * не уведомляются. При ошибке валидации текущие данные остаются нетронутыми.
 */
export function applyPortalData(value: unknown): PortalData {
  const next = parsePortalData(value);
  if (!samePortalData(data, next)) {
    data = next;
    notifyPortalData();
  }
  return data;
}

/** Возвращает встроенные данные. Используется в тестах. */
export function resetPortalData(): void {
  if (data !== bundledData) {
    data = bundledData;
    notifyPortalData();
  }
}

// ---------------------------------------------------------------------------
// Доступ к данным
// ---------------------------------------------------------------------------

export function getPortalData(): PortalData {
  return data;
}

// ---------------------------------------------------------------------------
// Проекты
// ---------------------------------------------------------------------------

export function getProjects(): Project[] {
  return data.projects;
}

export function getProject(id: string | null | undefined): Project {
  const project = data.projects.find((item) => item.id === id) ?? data.projects[0];
  if (!project) throw new Error('portal.json: projects must not be empty');
  return project;
}

export function isProjectId(value: string | null | undefined): value is ProjectId {
  return data.projects.some((project) => project.id === value);
}

export function getDatasetHours(dataset: Dataset): number | null {
  if (dataset.clipCount == null || dataset.durationSeconds == null) return null;
  return (dataset.clipCount * dataset.durationSeconds) / 3600;
}

export function getDatasetLabel(dataset: Dataset): string {
  if (dataset.status === 'ready') return `Датасет · ${dataset.name}`;
  const suffix = dataset.status === 'draft' ? 'черновик' : 'заглушка';
  return dataset.name.toLowerCase().includes(suffix)
    ? dataset.name
    : `${dataset.name} · ${suffix}`;
}

export function getDatasetStats(project: Project, dataset: Dataset): Stat[] {
  return [
    { label: 'Объём', value: formatHours(getDatasetHours(dataset)) },
    { label: 'Клипов', value: formatCount(dataset.clipCount) },
    { label: 'Классов', value: String(project.classes.length) },
    { label: 'Частота', value: formatSampleRate(dataset.sampleRateHz) },
    { label: 'Каналы', value: dataset.channels == null ? '—' : String(dataset.channels) },
    { label: 'Лицензия', value: dataset.license ?? '—' },
  ];
}

/** Статистика по основному (первому) датасету проекта. */
export function getProjectStats(project: Project): Stat[] {
  const dataset = project.datasets[0];
  if (!dataset) {
    return [
      { label: 'Объём', value: '—' },
      { label: 'Клипов', value: '—' },
      { label: 'Классов', value: String(project.classes.length) },
      { label: 'Частота', value: '—' },
      { label: 'Каналы', value: '—' },
      { label: 'Лицензия', value: '—' },
    ];
  }
  return getDatasetStats(project, dataset);
}

export function getModelDatasetNames(project: Project, model: Model): string[] {
  return model.trainingDatasets.map((ref) => {
    const dataset = project.datasets.find((item) => item.id === ref.datasetId);
    if (!dataset) return ref.datasetId;
    const variant = ref.variantId
      ? dataset.variants.find((item) => item.id === ref.variantId)
      : null;
    return variant ? `${dataset.name} · ${variant.name}` : dataset.name;
  });
}

// ---------------------------------------------------------------------------
// Модели
// ---------------------------------------------------------------------------

export function getModels(projectId: ProjectId): Model[] {
  return getProject(projectId).models;
}

export function getModelId(projectId: ProjectId, model: Model): string {
  return model.id || `${projectId}-${slugify(model.name)}`;
}

export function getBestAccuracy(models: Model[]): number | null {
  let best: number | null = null;
  for (const model of models) {
    if (model.accuracy == null) continue;
    if (best == null || model.accuracy > best) best = model.accuracy;
  }
  return best;
}

export function getMinParams(models: Model[]): number | null {
  let min: number | null = null;
  for (const model of models) {
    if (model.parameterCount == null) continue;
    if (min == null || model.parameterCount < min) min = model.parameterCount;
  }
  return min;
}

export function getModelsByAccuracy(models: Model[]): Model[] {
  return [...models].sort((a, b) => {
    if (a.accuracy == null && b.accuracy == null) {
      return (a.parameterCount ?? 0) - (b.parameterCount ?? 0) || a.name.localeCompare(b.name);
    }
    if (a.accuracy == null) return 1;
    if (b.accuracy == null) return -1;
    return (
      b.accuracy - a.accuracy
      || (a.parameterCount ?? 0) - (b.parameterCount ?? 0)
      || a.name.localeCompare(b.name)
    );
  });
}

export function getModelStats(projectId: ProjectId): ModelStats {
  const models = getModels(projectId);
  const best = getBestAccuracy(models);
  const min = getMinParams(models);
  return {
    count: models.length,
    best: best == null ? '—' : best.toFixed(3),
    min: min == null ? '—' : formatParams(min),
  };
}
