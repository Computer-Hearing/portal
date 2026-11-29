import type { Project } from '@/data/portal';
import { getDatasetLabel, getDatasetStats } from '@/data/portal';
import { Chip, LinkButton, StatGrid, cn } from '@/ui/ui';
import styles from './info.module.css';

interface DatasetCardProps {
  project: Project;
  active?: boolean;
}

export function DatasetCard({ project, active = false }: DatasetCardProps) {
  return (
    <article className={cn(styles.card, active && styles.active)}>
      <div className={styles.head}>
        <span className={styles.code}>{project.code}</span>
        <h3 className={styles.name}>{project.name}</h3>
      </div>

      <p className={styles.description}>{project.description}</p>

      {project.datasets.length === 0 ? (
        <p className={styles.note}>Датасет пока не добавлен.</p>
      ) : null}

      {project.datasets.map((dataset) => (
        <section key={dataset.id} className={styles.dataset}>
          <span className={styles.datasetLabel}>{getDatasetLabel(dataset)}</span>
          <StatGrid stats={getDatasetStats(project, dataset)} />
          <p className={styles.note}>{dataset.description}</p>

          {dataset.variants.length > 0 ? (
            <div className={styles.variantList}>
              <span className={styles.variantLabel}>Варианты</span>
              {dataset.variants.map((variant) => (
                <div key={variant.id} className={styles.variant}>
                  <span className={styles.variantName}>
                    {variant.name}
                    {variant.status === 'ready'
                      ? ''
                      : ` · ${variant.status === 'draft' ? 'черновик' : 'заглушка'}`}
                  </span>
                  {variant.downloads.map((download) => (
                    <a
                      key={`${variant.id}-${download.url}`}
                      className={styles.variantLink}
                      href={download.url}
                      target="_blank"
                      rel="noopener noreferrer"
                    >
                      {download.format}
                    </a>
                  ))}
                </div>
              ))}
            </div>
          ) : null}

          {dataset.downloads.length > 0 ? (
            <div className={styles.actions}>
              {dataset.downloads.map((download) => (
                <LinkButton
                  key={`${dataset.id}-${download.url}`}
                  href={download.url}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  {download.label} · {download.format}
                </LinkButton>
              ))}
            </div>
          ) : (
            <p className={styles.empty}>Ссылок на датасет пока нет.</p>
          )}
        </section>
      ))}

      <span className={styles.classLabel}>
        Классы
        {project.classesStatus === 'ready' ? '' : ' · черновик'}
      </span>
      <div className={styles.chips}>
        {project.classes.map((item) => (
          <Chip key={item}>{item}</Chip>
        ))}
      </div>
    </article>
  );
}
