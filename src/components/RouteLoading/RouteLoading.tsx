import CircleSpinner from '@/components/CircleSpinner/CircleSpinner';
import styles from './RouteLoading.module.css';

/**
 * Оверлей с существующим спиннером проекта для переходов между страницами.
 */
export default function RouteLoading() {
  return (
    <div
      className={styles.overlay}
      role="status"
      aria-live="polite"
      aria-label="Загрузка страницы"
    >
      <CircleSpinner />
      <span className={styles.message}>Загрузка страницы…</span>
    </div>
  );
}
