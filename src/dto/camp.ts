import type { TCamp, TCampProgramDay, TCampTrack } from '@/types/camp';
import type {
  TCampProgramDayForm,
  TCampTrackForm,
  TDtoCampForEdit,
  TDtoCampListItem,
} from '@/types/camp-form';

function dateToInput(date: Date | null): string {
  return date ? date.toISOString().slice(0, 10) : '';
}

/**
 * Преобразует день программы в данные для формы.
 */
export function dtoCampProgramDayForEdit(
  day: TCampProgramDay
): TCampProgramDayForm {
  return {
    originalDayNumber: day.dayNumber,
    date: dateToInput(day.date),
    title: day.title,
    description: day.description,
    distance: day.distance?.toString() ?? '',
    ascent: day.ascent?.toString() ?? '',
    tracks: (day.tracks ?? []).map(dtoCampTrackForEdit),
  };
}

/**
 * Преобразует трек дня в данные для формы.
 */
export function dtoCampTrackForEdit(track: TCampTrack): TCampTrackForm {
  return {
    originalTrackId: track._id.toString(),
    title: track.title,
    description: track.description,
    trackGPX: track.trackGPX ?? '',
    trackGPXTicket: '',
  };
}

/**
 * Преобразует сбор в данные для формы редактирования.
 */
export function dtoCampForEdit(camp: TCamp): TDtoCampForEdit {
  return {
    _id: camp._id.toString(),
    urlSlug: camp.urlSlug,
    name: camp.name,
    shortDescription: camp.shortDescription,
    description: camp.description,
    status: camp.status,
    startDate: dateToInput(camp.startDate),
    endDate: dateToInput(camp.endDate),
    registrationDeadline: dateToInput(camp.registrationDeadline),
    registrationEnabled: camp.registrationEnabled,
    requiresApproval: camp.requiresApproval,
    minParticipants: camp.minParticipants?.toString() ?? '',
    maxParticipants: camp.maxParticipants?.toString() ?? '',
    price: camp.price.toString(),
    prepayment: camp.prepayment.toString(),
    priceIncludes: camp.priceIncludes.join('\n'),
    priceExcludes: camp.priceExcludes.join('\n'),
    location: camp.location,
    meetingPlace: camp.meetingPlace ?? '',
    bikeType: camp.bikeType,
    difficultyLevel: camp.difficultyLevel,
    posterUrl: camp.posterUrl ?? '',
    gallery: camp.gallery.join('\n'),
    tags: camp.tags.join(', '),
    programDays: camp.program.length,
    program: camp.program.map(dtoCampProgramDayForEdit),
    publishedAt: camp.publishedAt ? dateToInput(camp.publishedAt) : null,
  };
}

/**
 * Преобразует сбор в краткую строку списка сборов организатора.
 */
export function dtoCampListItem(camp: TCamp): TDtoCampListItem {
  return {
    _id: camp._id.toString(),
    name: camp.name,
    urlSlug: camp.urlSlug,
    status: camp.status,
    startDate: dateToInput(camp.startDate),
    endDate: dateToInput(camp.endDate),
    price: camp.price,
    maxParticipants: camp.maxParticipants,
    programDays: camp.program.length,
    updatedAt: camp.updatedAt.toISOString(),
  };
}
