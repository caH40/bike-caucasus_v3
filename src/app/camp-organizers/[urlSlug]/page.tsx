import type { Metadata } from 'next';
import { notFound } from 'next/navigation';

import { getCampOrganizerBySlug } from '@/actions/camp-organizer';
import { getPublishedCamps } from '@/actions/camps';
import BlockOrganizerContacts from '@/components/BlockOrganizerContacts/BlockOrganizerContacts';
import BlockOrganizerHeader from '@/components/BlockOrganizerHeader/BlockOrganizerHeader';
import CampCard from '@/components/CampCard/CampCard';
import styles from './CampOrganizerPage.module.css';

type Props = {
  params: Promise<{ urlSlug: string }>;
};

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { urlSlug } = await params;
  const organizer = (await getCampOrganizerBySlug({ urlSlug })).data;

  if (!organizer) {
    return { title: 'Организатор сборов не найден' };
  }

  return {
    title: `${organizer.name} — организатор велосипедных сборов`,
    description: organizer.description,
    openGraph: {
      title: organizer.name,
      description: organizer.description,
      images: [organizer.posterUrl ?? '/images/og/main.jpg'],
      type: 'website',
    },
  };
}

/**
 * Публичная страница Организатора сборов.
 */
export default async function CampOrganizerPage({ params }: Props) {
  const { urlSlug } = await params;
  const organizer = (await getCampOrganizerBySlug({ urlSlug })).data;

  if (!organizer) {
    notFound();
  }

  const campsRes = await getPublishedCamps();
  const camps = (campsRes.data ?? []).filter(
    (camp) => String(camp.organizer) === organizer._id
  );

  return (
    <div>
      <BlockOrganizerHeader organizer={organizer} />
      <div className={styles.wrapper__contacts}>
        <BlockOrganizerContacts organizer={organizer.contactInfo} />
      </div>
      <div className={styles.wrapper__cards}>
        {camps.length > 0 ? (
          camps.map((camp) => <CampCard camp={camp} key={camp._id.toString()} />)
        ) : (
          <p>Опубликованных сборов у этого организатора пока нет.</p>
        )}
      </div>
    </div>
  );
}
