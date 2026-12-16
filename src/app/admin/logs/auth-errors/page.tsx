import { buttonsMenuAdminPage } from '@/constants/menu';
import { getAuthErrorLogs } from '@/actions/logs';
import MenuOnPage from '@/components/UI/Menu/MenuOnPage/MenuOnPage';
import TitleAndLine from '@/components/TitleAndLine/TitleAndLine';
import IconLog from '@/components/Icons/IconLog';
import ContainerTableAuthErrors from '@/components/Table/Containers/AuthErrors/ContainerTableAuthErrors';

import styles from './LogsAuthErrorsPage.module.css';

export const dynamic = 'force-dynamic';

/**
 * Страница логов ошибок аутентификации (вход, OAuth, сброс пароля).
 */
export default async function LogsAuthErrorsPage(): Promise<JSX.Element> {
  const logsData = await getAuthErrorLogs();

  return (
    <div className={styles.wrapper}>
      <aside className={styles.aside__left}>
        <MenuOnPage buttons={buttonsMenuAdminPage} />
      </aside>
      <div className={styles.main}>
        <TitleAndLine Icon={IconLog} title="Логи ошибок аутентификации" hSize={1} />
        <ContainerTableAuthErrors logs={logsData.data} />
      </div>
    </div>
  );
}
