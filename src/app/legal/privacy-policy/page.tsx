import type { Metadata } from 'next';

import DocumentFromJSON from '@/components/DocumentFromJSON/DocumentFromJSON';
import tPP from '@/locales/ru/privacy-policy.json';
import tAP from '@/locales/ru/application-1.json';
import { RECOMMENDATION_TAGS } from '@/constants/recommendations';

import styles from '../Legal.module.css';

export const metadata: Metadata = {
  other: { yandex_recommendations_tag: RECOMMENDATION_TAGS.archive },
};

/**
 * Страница "Политика конфиденциальности".
 */
export default function PrivacyPolicy() {
  return (
    <div className={styles.wrapper}>
      <DocumentFromJSON dataJson={tPP.privacyPolicy} />
      <DocumentFromJSON dataJson={tAP.applicationPrivacyPolicy} />
    </div>
  );
}
