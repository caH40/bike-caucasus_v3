import type { Metadata } from 'next';

import CampCard from '@/components/CampCard/CampCard';
import ServerErrorMessage from '@/components/ServerErrorMessage/ServerErrorMessage';
import TitleAndLine from '@/components/TitleAndLine/TitleAndLine';
import { getPublishedCamps } from '@/actions/camps';
import { RECOMMENDATION_TAGS } from '@/constants/recommendations';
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
  const campsRes = await getPublishedCamps();

  if (!campsRes.ok) {
    return <ServerErrorMessage message={campsRes.message} />;
  }

  const camps = campsRes.data ?? [];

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

      <p className={styles.bottom}>
        Онлайн-запись на сборы появится позже. А пока можно изучить программу, города,
        варианты проживания и условия участия.
      </p>
    </div>
  );
}
