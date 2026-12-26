import t from '@/locales/ru/terms-of-use.json';

import type { Metadata } from 'next';

import { RECOMMENDATION_TAGS } from '@/constants/recommendations';

import styles from '../Legal.module.css';

export const metadata: Metadata = {
  other: { yandex_recommendations_tag: RECOMMENDATION_TAGS.archive },
};
import DocumentFromJSON from '@/components/DocumentFromJSON/DocumentFromJSON';

/**
 * Страница Пользовательского соглашения.
 */
export default function TermsOfUse() {
  return (
    <div className={styles.wrapper}>
      <DocumentFromJSON dataJson={t.termsOfUse} />
    </div>
  );
}
