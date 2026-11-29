import { useNavigate } from 'react-router-dom';
import type { Model, Project, Status } from '@/data/portal';
import {
  getDatasetLabel,
  getDatasetStats,
  getModelId,
  getModels,
  getModelsByAccuracy,
} from '@/data/portal';
import { formatAccuracy, formatParams } from '@/lib/format';
import { Button, LinkButton, Chip, IconButton, StatGrid } from '@/ui/ui';
import { Modal } from '@/ui/Modal';
import { CloseIcon } from '@/ui/icons';
import { ModelScatter } from '@/ui/ModelScatter';
import styles from './home.module.css';

interface ProjectModalProps {
  project: Project;
  onClose: () => void;
}

const STATUS_LABELS: Record<Status, string> = {
  ready: 'готова',
  draft: 'черновик',
  placeholder: 'заглушка',
};

export function ProjectModal({ project, onClose }: ProjectModalProps) {
  const navigate = useNavigate();
  const models = getModelsByAccuracy(getModels(project.id));
  const downloads = project.datasets.flatMap((dataset) =>
    dataset.downloads.map((download) => ({ ...download, dataset: dataset.name })),
  );

  return (
    <Modal onClose={onClose} labelledBy="project-modal-title">
      <div className={styles.header}>
        <div className={styles.headerText}>
          <span className={styles.eyebrow}>{project.code} · подпроект</span>
          <h2 id="project-modal-title" className={styles.modalTitle}>
            {project.name}
          </h2>
        </div>
        <IconButton label="Закрыть" onClick={onClose}>
          <CloseIcon />
        </IconButton>
      </div>

      <div className={styles.body}>
        <div className={styles.modalSummary}>
          <p className={styles.modalDescription}>{project.description}</p>

          {project.datasets.map((dataset) => (
            <div key={dataset.id} className={styles.datasetBlock}>
              <span className={styles.sectionLabel}>{getDatasetLabel(dataset)}</span>
              <StatGrid stats={getDatasetStats(project, dataset)} compact />
            </div>
          ))}

          <div className={styles.classesBlock}>
            <span className={styles.sectionLabel}>
              Классы
              {project.classesStatus === 'ready' ? '' : ' · черновик'}
            </span>
            <div className={styles.classes}>
              {project.classes.map((item) => (
                <Chip key={item}>{item}</Chip>
              ))}
            </div>
          </div>

          {downloads.length > 0 ? (
            <div className={styles.links}>
              {downloads.map((download) => (
                <LinkButton
                  key={`${download.dataset}-${download.label}-${download.url}`}
                  href={download.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  title={download.dataset}
                >
                  {download.label} · {download.format}
                </LinkButton>
              ))}
            </div>
          ) : null}
        </div>

        <div className={styles.chartColumn}>
          <span className={styles.sectionLabel}>Карта моделей: параметры × accuracy</span>
          <ModelScatter
            projectId={project.id}
            size="sm"
            framed
            showAxisTitles={false}
            onSelectModel={(model) => {
              navigate(`/models?project=${project.id}&model=${getModelId(project.id, model)}`);
            }}
          />
        </div>
      </div>

      <div className={styles.modelsSection}>
        <span className={styles.sectionLabel}>Модели подпроекта: {models.length}</span>
        <div className={styles.tableWrap}>
          <table className={styles.table}>
            <thead>
              <tr className={styles.tableHead}>
                <th>Модель</th>
                <th>Архитектура</th>
                <th>Accuracy</th>
                <th>Параметры</th>
                <th>Вход</th>
                <th>Выход</th>
              </tr>
            </thead>
            <tbody>
              {models.map((model: Model) => (
                <tr key={model.id} className={styles.tableRow}>
                  <td className={styles.modelName}>
                    {model.name}
                    <span className={styles.modelStatus}>{STATUS_LABELS[model.status]}</span>
                  </td>
                  <td className={styles.mutedCell}>{model.architecture ?? '—'}</td>
                  <td className={styles.accuracyCell}>{formatAccuracy(model.accuracy)}</td>
                  <td className={styles.monoCell}>{formatParams(model.parameterCount)}</td>
                  <td className={styles.monoCell}>
                    {model.input ? `${model.input.melBins} × ${model.input.frames}` : '—'}
                  </td>
                  <td className={styles.monoCell}>
                    {model.status === 'placeholder' ? '—' : `1 × ${project.classes.length}`}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div className={styles.actions}>
          <Button onClick={() => navigate(`/info?project=${project.id}`)}>
            Карта во вкладке «Информация»
          </Button>
          <Button variant="accent" onClick={() => navigate(`/models?project=${project.id}`)}>
            Скачать модели →
          </Button>
        </div>
      </div>
    </Modal>
  );
}
