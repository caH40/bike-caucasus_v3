import type { Metadata } from 'next';

import CampCard from '@/components/CampCard/CampCard';
import Link from '@/components/RouteLoading/NavigationLink';
import ServerErrorMessage from '@/components/ServerErrorMessage/ServerErrorMessage';
import TitleAndLine from '@/components/TitleAndLine/TitleAndLine';
import { checkHasCampOrganizer } from '@/actions/camp-organizer';
import { getPublishedCamps } from '@/actions/camps';
import { RECOMMENDATION_TAGS } from '@/constants/recommendations';
import { getServerSession } from '@/lib/auth-session';
import styles from './Camps.module.css';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Велосипедные сборы на Кавказе — многодневные выезды',
  description:
    'Многодневные велосипедные сборы по Кавказу: программы по дням, города и достопримечательности, варианты ночёвки, условия участия и стоимость.',
  other: {
    yandex_recommendations_tag: RECOMMENDATION_TAGS.evergreen,
  },
  openGraph: {
    title: 'Велосипедные сборы на Кавказе',
    description:
      'Многодневные велосипедные сборы по Кавказу: программы по дням, города и достопримечательности, варианты ночёвки.',
    url: './',
    images: ['/images/og/Hurzuk.JPG'],
    type: 'website',
  },
};

/**
 * Публичная страница со списком велосипедных сборов.
 */
export default async function CampsPage() {
  const [campsRes, session] = await Promise.all([
    getPublishedCamps(),
    getServerSession(),
  ]);

  if (!campsRes.ok) {
    return <ServerErrorMessage message={campsRes.message} />;
  }

  const camps = campsRes.data ?? [];
  const permissions = session?.user.role.permissions ?? [];
  const canCreateCampOrganizer = permissions.some((permission) =>
    ['moderation.organizer.create', 'all'].includes(permission)
  );
  const campOrganizerStatus =
    session?.user.idDB && canCreateCampOrganizer
      ? await checkHasCampOrganizer()
      : null;
  const needsCampOrganizer = Boolean(
    canCreateCampOrganizer &&
      campOrganizerStatus?.ok &&
      !campOrganizerStatus.data?.urlSlug
  );

  return (
    <div className={styles.page}>
      <TitleAndLine hSize={1} title="Велосипедные сборы на Кавказе" />

      <p className={styles.lead}>
        Несколько дней в седле, новые дороги и города, общая атмосфера группы и время без
        гонки. Выберите формат, который подходит именно вам.
      </p>

      <ul className={styles.features}>
        <li>Программа по дням</li>
        <li>Города и достопримечательности</li>
        <li>Варианты ночёвки</li>
        <li>Прозрачные условия участия</li>
      </ul>

      {needsCampOrganizer && (
        <div className={styles.organizerNotice}>
          <p>У вас ещё не создан Организатор сборов.</p>
          <Link
            href="/moderation/camp-organizer/create"
            className={styles.organizerLink}
          >
            Создать Организатора сборов
          </Link>
        </div>
      )}

      <div className={styles.heading}>
        <h2>Ближайшие сборы</h2>
        <span className={styles.count}>Доступно: {camps.length}</span>
      </div>

      {camps.length === 0 ? (
        <p className={styles.empty}>Сейчас нет опубликованных сборов.</p>
      ) : (
        <div className={styles.grid}>
          {camps.map((camp) => (
            <CampCard key={camp.urlSlug} camp={camp} />
          ))}
        </div>
      )}

    </div>
  );
}
