import IconOrganizers from '@/components/Icons/IconOrganizers';
import TitleAndLine from '@/components/TitleAndLine/TitleAndLine';
import {
  checkHasCampOrganizer,
  fetchCampOrganizerEdited,
  getCampOrganizerBySlug,
} from '@/actions/camp-organizer';
import FormCampOrganizer from '@/components/UI/Forms/FormCampOrganizer/FormCampOrganizer';
import styles from '../layout.module.css';

/**
 * Страница редактирования Организатора сборов.
 */
export default async function CampOrganizerEditPage() {
  const organizerChecked = await checkHasCampOrganizer();
  const urlSlug = organizerChecked.data?.urlSlug;

  if (!urlSlug) {
    return <h2 className={styles.error}>Организатор сборов не найден.</h2>;
  }

  const organizer = await getCampOrganizerBySlug({ urlSlug });

  return (
    <>
      <TitleAndLine
        title="Редактирование Организатора сборов"
        hSize={1}
        Icon={IconOrganizers}
      />
      {!organizer.ok && <h2 className={styles.error}>{organizer.message}</h2>}
      {organizer.data && (
        <FormCampOrganizer
          fetchOrganizerEdited={fetchCampOrganizerEdited}
          organizerForEdit={organizer.data}
        />
      )}
    </>
  );
}
