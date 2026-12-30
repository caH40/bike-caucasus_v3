import { getDateTime } from '@/libs/utils/calendar';
import type { TAuthor, TDtoCampOrganizer } from '@/types/dto.types';
import type { TAuthorFromUser, TCampOrganizer } from '@/types/models.interface';

/**
 * ДТО массива Организаторов сборов.
 */
export function dtoCampOrganizers(
  organizers: (Omit<TCampOrganizer, 'creator'> & { creator: TAuthorFromUser })[]
): TDtoCampOrganizer[] {
  return organizers.map((organizer) => dtoCampOrganizer(organizer));
}

/**
 * ДТО Организатора сборов.
 */
export function dtoCampOrganizer(
  organizer: Omit<TCampOrganizer, 'creator'> & { creator: TAuthorFromUser }
): TDtoCampOrganizer {
  const creator: TAuthor = { ...organizer.creator, _id: String(organizer.creator._id) };

  return {
    _id: String(organizer._id),
    creator,
    urlSlug: organizer.urlSlug,
    name: organizer.name,
    description: organizer.description,
    posterUrl: organizer.posterUrl,
    logoUrl: organizer.logoUrl,
    contactInfo: organizer.contactInfo,
    address: organizer.address,
    createdAt: getDateTime(organizer.createdAt).isoDate,
    updatedAt: getDateTime(organizer.updatedAt).isoDate,
  };
}
