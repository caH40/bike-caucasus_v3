import Link from '@/components/RouteLoading/NavigationLink';
import IconCalendar from '@/components/Icons/IconCalendar';
import ServerErrorMessage from '@/components/ServerErrorMessage/ServerErrorMessage';
import TitleAndLine from '@/components/TitleAndLine/TitleAndLine';
import { getCampOrganizer, getCampsForOrganizer } from '@/actions/camps';
import { CAMP_COMMERCIAL_LABELS, CAMP_STATUS_LABELS } from '@/constants/camps';
import { formatDateInterval } from '@/libs/utils/calendar';
import CampDeleteButton from './CampDeleteButton';
import styles from './ModerationCamps.module.css';

export const dynamic = 'force-dynamic';

/**
 * Список сборов текущего организатора.
 */
export default async function ModerationCampsPage() {
  const organizerRes = await getCampOrganizer();

  if (!organizerRes.ok || !organizerRes.data) {
    return (
      <div className={styles.page}>
        <TitleAndLine hSize={1} title="Мои сборы" Icon={IconCalendar} />
        <p className={styles.missing}>
          Для управления сборами сначала создайте организатора в{' '}
          <Link href="/moderation/organizer/create">настройках организатора</Link>.
        </p>
      </div>
    );
  }

  const campsRes = await getCampsForOrganizer();

  if (!campsRes.ok) {
    return <ServerErrorMessage message={campsRes.message} />;
  }

  const camps = campsRes.data ?? [];

  return (
    <div className={styles.page}>
      <TitleAndLine
        hSize={1}
        title={`Сборы организатора «${organizerRes.data.name}»`}
        Icon={IconCalendar}
      />
      <p className={styles.lead}>
        Здесь собраны ваши велосипедные сборы. Черновик можно редактировать и
        публиковать в любое время.
      </p>

      <div className={styles.topLine}>
        <span>Всего сборов: {camps.length}</span>
        <Link href="/moderation/camps/create" className={styles.createLink}>
          Создать сбор
        </Link>
      </div>

      {camps.length === 0 ? (
        <p className={styles.empty}>У вас пока нет созданных сборов.</p>
      ) : (
        <ul className={styles.list}>
          {camps.map((camp) => (
            <li key={camp._id} className={styles.item}>
              <div className={styles.itemMain}>
                <h2 className={styles.name}>{camp.name}</h2>
                <div className={styles.meta}>
                  <span
                    className={`${styles.status} ${
                      camp.status === 'published'
                        ? styles.statusPublished
                        : camp.status === 'cancelled'
                          ? styles.statusCancelled
                          : styles.statusDraft
                    }`}
                  >
                    {CAMP_STATUS_LABELS[camp.status]}
                  </span>
                  <span>
                    {formatDateInterval({
                      startDate: new Date(camp.startDate),
                      endDate: new Date(camp.endDate),
                    })}
                  </span>
                  <span>Дней в программе: {camp.programDays}</span>
                  <span>
                    {camp.isCommercial
                      ? CAMP_COMMERCIAL_LABELS.commercial
                      : CAMP_COMMERCIAL_LABELS.nonCommercial}
                  </span>
                  <span>{camp.price.toLocaleString('ru-RU')} ₽</span>
                  <span>/{camp.urlSlug}</span>
                </div>
              </div>

              <div className={styles.actions}>
                <Link
                  href={`/moderation/camps/edit/${camp.urlSlug}`}
                  className={styles.editLink}
                >
                  Редактировать
                </Link>
                <CampDeleteButton urlSlug={camp.urlSlug} name={camp.name} />
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
