import MenuOnPage from '@/components/UI/Menu/MenuOnPage/MenuOnPage';
import { buttonsMenuModerationCampOrganizerPage } from '@/constants/menu';
import styles from './layout.module.css';

export const dynamic = 'force-dynamic';

/**
 * Лейаут управления Организатором сборов.
 */
export default function ModerationCampOrganizerLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <div className={styles.wrapper}>
      <aside className={styles.wrapper__aside}>
        <MenuOnPage
          buttons={buttonsMenuModerationCampOrganizerPage}
          buttonAdditional={{ name: 'Главное меню', path: '/moderation' }}
        />
      </aside>
      <div>{children}</div>
    </div>
  );
}
