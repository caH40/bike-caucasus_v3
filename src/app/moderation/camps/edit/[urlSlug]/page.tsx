import { notFound } from 'next/navigation';

import CampEditorTabs from '@/components/CampEditorTabs/CampEditorTabs';
import IconEdit from '@/components/Icons/IconEdit';
import TitleAndLine from '@/components/TitleAndLine/TitleAndLine';
import { getCampForOrganizerEdit, getCampRegistrations } from '@/actions/camps';
import styles from '../../ModerationCamps.module.css';

export const dynamic = 'force-dynamic';

type Props = {
  params: Promise<{ urlSlug: string }>;
};

/**
 * Страница редактирования сбора организатора.
 */
export default async function CampEditPage({ params }: Props) {
  const { urlSlug } = await params;
  const campRes = await getCampForOrganizerEdit({ urlSlug });

  if (!campRes.ok) {
    return <h2>{campRes.message}</h2>;
  }

  if (!campRes.data) {
    notFound();
  }

  const registrationsRes = await getCampRegistrations({ urlSlug });

  return (
    <div className={styles.page}>
      <TitleAndLine
        hSize={1}
        title={`Редактирование сбора «${campRes.data.name}»`}
        Icon={IconEdit}
      />
      <p className={styles.lead}>
        Адрес сбора: <span>/{campRes.data.urlSlug}</span>. В программе дней:{' '}
        {campRes.data.programDays}.
      </p>
      <CampEditorTabs
        camp={campRes.data}
        registrations={registrationsRes.ok ? registrationsRes.data ?? [] : null}
        registrationsMessage={registrationsRes.ok ? null : registrationsRes.message}
      />
    </div>
  );
}
