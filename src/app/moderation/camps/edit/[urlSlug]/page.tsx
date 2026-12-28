import { notFound } from 'next/navigation';

import IconEdit from '@/components/Icons/IconEdit';
import CampRegistrationsPanel from '@/components/CampRegistrationsPanel/CampRegistrationsPanel';
import TitleAndLine from '@/components/TitleAndLine/TitleAndLine';
import FormCamp from '@/components/UI/Forms/FormCamp/FormCamp';
import FormCampProgram from '@/components/UI/Forms/FormCampProgram/FormCampProgram';
import FormCampLegalDocuments from '@/components/UI/Forms/FormCampLegalDocuments/FormCampLegalDocuments';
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
      {registrationsRes.ok ? (
        <CampRegistrationsPanel
          urlSlug={campRes.data.urlSlug}
          initialRegistrations={registrationsRes.data ?? []}
        />
      ) : (
        <p className={styles.lead}>{registrationsRes.message}</p>
      )}
      <FormCamp mode="edit" initialValues={campRes.data} />
      <FormCampProgram
        urlSlug={campRes.data.urlSlug}
        initialProgram={campRes.data.program}
      />
      <FormCampLegalDocuments
        urlSlug={campRes.data.urlSlug}
        initialDocuments={campRes.data.legalDocuments}
      />

      <section className={styles.stub}>
        <h2 className={styles.stubTitle}>Тренеры и трансферы</h2>
        <p className={styles.lead}>
          Выбор тренеров из пользователей и трансферов из будущего сервиса появится
          после запуска соответствующих сервисов.
        </p>
        <div className={styles.stubGrid}>
          <div className={styles.stubCard}>
            <h3>Тренеры</h3>
            <p>Сервис тренеров пока не подключён.</p>
          </div>
          <div className={styles.stubCard}>
            <h3>Трансферы</h3>
            <p>Сервис трансферов пока не подключён.</p>
          </div>
        </div>
      </section>
    </div>
  );
}
