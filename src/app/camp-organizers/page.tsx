import type { Metadata } from 'next';

import { getCampOrganizers } from '@/actions/camp-organizer';
import TableCampOrganizers from '@/components/Table/TableCampOrganizers/TableCampOrganizers';
import TitleAndLine from '@/components/TitleAndLine/TitleAndLine';

export const metadata: Metadata = {
  title: 'Организаторы велосипедных сборов на Кавказе',
  description: 'Организации и клубы, которые проводят многодневные велосипедные сборы.',
};

/**
 * Страница со списком Организаторов сборов.
 */
export default async function CampOrganizersPage() {
  const organizers = await getCampOrganizers();

  return (
    <>
      <TitleAndLine hSize={1} title="Организаторы сборов" />
      {organizers.data ? (
        <TableCampOrganizers organizers={organizers.data} />
      ) : (
        <h2>Организаторы сборов не найдены!</h2>
      )}
    </>
  );
}
