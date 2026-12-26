import t from '@/locales/ru/offer.json';

import type { Metadata } from 'next';

import { RECOMMENDATION_TAGS } from '@/constants/recommendations';

import styles from '../Legal.module.css';

export const metadata: Metadata = {
  other: { yandex_recommendations_tag: RECOMMENDATION_TAGS.archive },
};
import DocumentFromJSON from '@/components/DocumentFromJSON/DocumentFromJSON';

/**
 * Страница Пользовательского соглашения на оказание коммерческих услуг.
 */
export default function Offer() {
  return (
    <div className={styles.wrapper}>
      <DocumentFromJSON dataJson={t.offer} />
    </div>
  );
}
