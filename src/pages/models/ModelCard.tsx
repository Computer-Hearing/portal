import type { Artifact, Model, Project, Status } from '@/data/portal';
import { getModelDatasetNames, getModelId } from '@/data/portal';
import { formatAccuracy, formatParams } from '@/lib/format';
import { LinkButton, cn } from '@/ui/ui';
import { ChevronDown, DownloadIcon } from '@/ui/icons';
import styles from './models.module.css';

const STATUS_LABELS: Record<Status, string> = {
  ready: 'готова',
  draft: 'черновик',
  placeholder: 'заглушка',
};

function findArtifact(model: Model, formats: string[]): Artifact | undefined {
  return model.artifacts.find((artifact) =>
    formats.some((format) => artifact.format.toLowerCase().includes(format)),
  );
}

function isWeights(artifact: Artifact): boolean {
  const format = artifact.format.toLowerCase();
  return format === 'pth' || format === 'pt';
}

function isOnnx(artifact: Artifact): boolean {
  return artifact.format.toLowerCase() === 'onnx';
}

interface ModelCardProps {
  model: Model;
  project: Project;
  open: boolean;
  onToggle: () => void;
}

export function ModelCard({ model, project, open, onToggle }: ModelCardProps) {
  const id = getModelId(project.id, model);
  const detailsId = `${id}-details`;
  const datasetNames = getModelDatasetNames(project, model);
  const primaryDataset = project.datasets.find((dataset) =>
    model.trainingDatasets.some((ref) => ref.datasetId === dataset.id),
  ) ?? project.datasets[0];
  const datasetLabel = primaryDataset?.name ?? datasetNames[0] ?? '—';
  const notebook = findArtifact(model, ['ipynb']);
  const weights = model.artifacts.find(isWeights);
  const onnx = model.artifacts.find(isOnnx);
  const hasPrimaryDownload = Boolean(weights || onnx);
  const statusClass =
    model.status === 'ready'
      ? styles.statusReady
      : model.status === 'draft'
        ? styles.statusDraft
        : styles.statusPlaceholder;

  return (
    <article id={`model-${id}`} className={cn(styles.card, open && styles.cardOpen)}>
      <button
        type="button"
        className={styles.head}
        onClick={onToggle}
        aria-expanded={open}
        aria-controls={detailsId}
      >
        <span className={styles.headTop}>
          <span className={styles.headInfo}>
            <span className={styles.nameRow}>
              <span className={styles.name}>{model.name}</span>
              <span className={cn(styles.status, statusClass)}>{STATUS_LABELS[model.status]}</span>
            </span>
            <span className={styles.arch}>{model.architecture ?? 'Архитектура не указана'}</span>
          </span>
          <ChevronDown className={cn(styles.chevron, open && styles.chevronOpen)} />
        </span>

        <span className={styles.metrics}>
          <span className={styles.metric}>
            <span className={styles.metricLabel}>Accuracy</span>
            <span className={cn(styles.metricValue, styles.metricAccent)}>
              {formatAccuracy(model.accuracy)}
            </span>
          </span>
          <span className={styles.metric}>
            <span className={styles.metricLabel}>Параметры</span>
            <span className={styles.metricValue}>{formatParams(model.parameterCount)}</span>
          </span>
          <span className={styles.metric}>
            <span className={styles.metricLabel}>Датасет</span>
            <span
              className={cn(styles.metricValue, styles.metricDataset)}
              title={datasetNames[0] ?? undefined}
            >
              {datasetLabel}
            </span>
          </span>
        </span>
      </button>

      {open ? (
        <div id={detailsId} className={styles.details}>
          {model.description ? (
            <p className={styles.description}>{model.description}</p>
          ) : null}

          <div className={styles.row}>
            <span className={styles.rowLabel}>Ноутбук обучения</span>
            {notebook ? (
              <a
                className={styles.rowLink}
                href={notebook.url}
                target="_blank"
                rel="noopener noreferrer"
              >
                {notebook.format}
              </a>
            ) : (
              <span className={styles.rowValue}>—</span>
            )}
          </div>
          <div className={styles.row}>
            <span className={styles.rowLabel}>Датасет</span>
            <span className={styles.rowValue}>{datasetNames.join(' · ') || '—'}</span>
          </div>
          <div className={styles.row}>
            <span className={styles.rowLabel}>Вход (каналы × мел × кадры)</span>
            <span className={styles.rowValue}>
              {model.input
                ? `[1, ${model.input.channels}, ${model.input.melBins}, ${model.input.frames}]`
                : '—'}
            </span>
          </div>
          <div className={styles.row}>
            <span className={styles.rowLabel}>Выход (классы)</span>
            <span className={styles.rowValue}>
              {model.status === 'placeholder' ? '—' : `[1, ${project.classes.length}]`}
            </span>
          </div>
          <div className={styles.row}>
            <span className={styles.rowLabel}>ID для API</span>
            <span className={styles.rowValue}>{id}</span>
          </div>
          {model.artifacts.length > 0 ? (
            <div className={styles.row}>
              <span className={styles.rowLabel}>Артефакты</span>
              <span className={styles.artifactLinks}>
                {model.artifacts.map((artifact) => (
                  <a
                    key={`${artifact.format}-${artifact.url}`}
                    className={styles.artifactLink}
                    href={artifact.url}
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    {artifact.format}
                  </a>
                ))}
              </span>
            </div>
          ) : null}
        </div>
      ) : null}

      <div className={styles.actions}>
        {weights ? (
          <LinkButton
            className={styles.download}
            href={weights.url}
            target="_blank"
            rel="noopener noreferrer"
          >
            <DownloadIcon />
            Веса .pth
          </LinkButton>
        ) : null}
        {onnx ? (
          <LinkButton
            className={styles.download}
            variant="accent"
            href={onnx.url}
            target="_blank"
            rel="noopener noreferrer"
          >
            <DownloadIcon />
            ONNX
          </LinkButton>
        ) : null}
        {!hasPrimaryDownload && notebook ? (
          <LinkButton
            className={styles.download}
            href={notebook.url}
            target="_blank"
            rel="noopener noreferrer"
          >
            <DownloadIcon />
            Ноутбук
          </LinkButton>
        ) : null}
        {!hasPrimaryDownload && !notebook ? (
          <span className={styles.noArtifacts}>Артефактов пока нет</span>
        ) : null}
      </div>
    </article>
  );
}
