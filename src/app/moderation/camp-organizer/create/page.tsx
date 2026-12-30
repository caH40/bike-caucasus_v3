import Link from '@/components/RouteLoading/NavigationLink';
import IconOrganizers from '@/components/Icons/IconOrganizers';
import TitleAndLine from '@/components/TitleAndLine/TitleAndLine';
import { checkHasCampOrganizer, fetchCampOrganizerCreated } from '@/actions/camp-organizer';
import FormCampOrganizer from '@/components/UI/Forms/FormCampOrganizer/FormCampOrganizer';
import styles from '../layout.module.css';

/**
 * Страница создания Организатора сборов.
 */
export default async function CampOrganizerCreatePage() {
  const organizer = await checkHasCampOrganizer();
  const hasOrganizer = Boolean(organizer.data?.urlSlug);

  if (!organizer.ok) {
    return <h2 className={styles.error}>{organizer.message}</h2>;
  }

  return (
    <>
      <TitleAndLine
        title="Создание Организатора сборов"
        hSize={1}
        Icon={IconOrganizers}
      />
      {!hasOrganizer ? (
        <FormCampOrganizer fetchOrganizerCreated={fetchCampOrganizerCreated} />
      ) : (
        <p>
          У вас уже есть созданный Организатор сборов.{' '}
          <Link href="/moderation/camp-organizer/edit">Перейти к редактированию</Link>.
        </p>
      )}
    </>
  );
}
