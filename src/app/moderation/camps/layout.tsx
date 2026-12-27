import MenuOnPage from '@/components/UI/Menu/MenuOnPage/MenuOnPage';
import { buttonsMenuModerationCampsPage } from '@/constants/menu';
import styles from './layout.module.css';

export const dynamic = 'force-dynamic';

/**
 * Страницы управления сборами организатора.
 */
export default function ModerationCampsLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <div className={styles.wrapper}>
      <aside className={styles.aside}>
        <MenuOnPage
          buttons={buttonsMenuModerationCampsPage}
          buttonAdditional={{
            name: 'Главное меню',
            path: '/moderation',
          }}
        />
      </aside>

      <div className={styles.main}>{children}</div>
    </div>
  );
}
