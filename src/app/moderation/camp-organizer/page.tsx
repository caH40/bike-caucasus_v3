import IconOrganizers from '@/components/Icons/IconOrganizers';
import TitleAndLine from '@/components/TitleAndLine/TitleAndLine';
import styles from './layout.module.css';

/**
 * Главная страница управления Организатором сборов.
 */
export default function ModerationCampOrganizerPage() {
  return (
    <div className={styles.content}>
      <TitleAndLine
        hSize={1}
        title="Управление Организатором сборов"
        Icon={IconOrganizers}
      />
      <h2>Настройки Организатора сборов</h2>
      <p>
        Здесь можно создать Организатора сборов и изменить его контакты, изображения и
        описание.
      </p>
    </div>
  );
}
