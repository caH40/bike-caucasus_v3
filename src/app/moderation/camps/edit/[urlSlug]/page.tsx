import { notFound } from 'next/navigation';

import IconEdit from '@/components/Icons/IconEdit';
import TitleAndLine from '@/components/TitleAndLine/TitleAndLine';
import FormCamp from '@/components/UI/Forms/FormCamp/FormCamp';
import FormCampProgram from '@/components/UI/Forms/FormCampProgram/FormCampProgram';
import { getCampForOrganizerEdit } from '@/actions/camps';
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
      <FormCamp mode="edit" initialValues={campRes.data} />
      <FormCampProgram
        urlSlug={campRes.data.urlSlug}
        initialProgram={campRes.data.program}
      />
    </div>
  );
}
