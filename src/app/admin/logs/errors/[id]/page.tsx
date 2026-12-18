import { getTimerLocal } from '@/libs/utils/date-local';
import { getLogError } from '@/actions/logs';
import ShowServerError from '@/components/UI/ShowServerError/ShowServerError';
import { errorSeverityLabels } from '@/constants/logs';
import styles from './LogErrorDescription.module.css';
import JSONBlock from '@/components/JSONBlock/JSONBlock';

type Props = {
  params: Promise<{
    id: string;
  }>;
};
export const dynamic = 'force-dynamic';

/**
 * Страница подобной информации об запрашиваемой ошибке на сервере
 */
export default async function LogErrorDescription(props: Props) {
  const params = await props.params;
  const { data: log, ok, message } = await getLogError({ id: params.id });

  return (
    <>
      {log && (
        <section>
          <ShowServerError ok={ok} message={message} />
          <dl className={styles.list}>
            <dt>Дата и время</dt>
            <dd className={styles.group}>{getTimerLocal(log.createdAt, 'DDMMYYHms')}</dd>
            <dt>Раздел</dt>
            <dd className={styles.group}>
              {log.category === 'auth' ? 'Аутентификация' : 'Ошибка сайта'}
            </dd>
            <dt>Важность</dt>
            <dd className={styles.group}>
              {log.severity ? errorSeverityLabels[log.severity] : 'Не указана'}
            </dd>

            {log.type && (
              <>
                <dt>Тип</dt>
                <dd className={styles.group}>{log.type}</dd>
              </>
            )}

            {log.stage && (
              <>
                <dt>Этап</dt>
                <dd className={styles.group}>{log.stage}</dd>
              </>
            )}

            {log.provider && (
              <>
                <dt>Провайдер</dt>
                <dd className={styles.group}>{log.provider}</dd>
              </>
            )}

            {log.code && (
              <>
                <dt>Код ошибки</dt>
                <dd className={styles.group}>{log.code}</dd>
              </>
            )}

            {log.statusCode && (
              <>
                <dt>HTTP-статус</dt>
                <dd className={styles.group}>{log.statusCode}</dd>
              </>
            )}

            {log.email && (
              <>
                <dt>Email</dt>
                <dd className={styles.group}>{log.email}</dd>
              </>
            )}

            {log.username && (
              <>
                <dt>Логин</dt>
                <dd className={styles.group}>{log.username}</dd>
              </>
            )}

            {log.message && (
              <>
                <dt>Краткое описание</dt>
                <dd className={styles.group}>{log.message}</dd>
              </>
            )}

            {log.cause && (
              <>
                <dt>Причина</dt>
                <dd className={styles.group}>{log.cause}</dd>
              </>
            )}

            {log.debugMeta && (
              <>
                <dt>Метаданные запроса</dt>
                <dd className={styles.group}>
                  <JSONBlock json={log.debugMeta} />
                </dd>
              </>
            )}

            {log.meta && (
              <>
                <dt>Метаданные аутентификации</dt>
                <dd className={styles.group}>
                  <JSONBlock json={log.meta} />
                </dd>
              </>
            )}

            {log.stack && (
              <>
                <dt>Стэк</dt>
                <dd className={styles.group}>
                  <pre
                    dangerouslySetInnerHTML={{
                      __html: log.stack,
                    }}
                  />
                </dd>
              </>
            )}
          </dl>
        </section>
      )}
    </>
  );
}
