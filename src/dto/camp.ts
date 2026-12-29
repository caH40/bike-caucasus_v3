import type {
  TCamp,
  TCampCityInfo,
  TCampLegalDocument,
  TCampOvernight,
  TCampProgramDay,
  TCampTrack,
} from '@/types/camp';
import type {
  TCampCityInfoForm,
  TCampLegalDocumentForm,
  TCampOvernightForm,
  TCampProgramDayForm,
  TCampTrackForm,
  TDtoCampForEdit,
  TDtoCampListItem,
} from '@/types/camp-form';
import { getCampDayCityInfo } from '@/libs/utils/camps';

function dateToInput(date: Date | null): string {
  return date ? date.toISOString().slice(0, 10) : '';
}

/**
 * Преобразует день программы в данные для формы.
 */
export function dtoCampProgramDayForEdit(
  day: TCampProgramDay
): TCampProgramDayForm {
  const cityInfo = getCampDayCityInfo(day.cityInfo);

  return {
    originalDayNumber: day.dayNumber,
    date: dateToInput(day.date),
    title: day.title,
    description: day.description,
    culturalProgram: day.culturalProgram ?? '',
    distance: day.distance?.toString() ?? '',
    ascent: day.ascent?.toString() ?? '',
    distanceManual: day.distanceManual ?? true,
    ascentManual: day.ascentManual ?? true,
    tracks: (day.tracks ?? []).map(dtoCampTrackForEdit),
    cityInfo: cityInfo ? dtoCampCityInfoForEdit(cityInfo) : null,
    overnight: day.overnight ? dtoCampOvernightForEdit(day.overnight) : null,
  };
}

/**
 * Преобразует город и достопримечательности в данные для формы.
 */
export function dtoCampCityInfoForEdit(city: TCampCityInfo): TCampCityInfoForm {
  return {
    name: city.name,
    cityData: city.cityData ?? null,
    description: city.description,
    photoUrl: city.photos[0] ?? '',
    photoTicket: '',
    attractions: city.attractions.map((attraction) => ({
      title: attraction.title,
      description: attraction.description,
      imageUrl: attraction.imageUrl ?? '',
      imageTicket: '',
      locationData: attraction.locationData ?? null,
    })),
  };
}

/**
 * Преобразует варианты ночёвки в данные для формы.
 */
export function dtoCampOvernightForEdit(overnight: TCampOvernight): TCampOvernightForm {
  return {
    description: overnight.description,
    options: overnight.options.map((option) => ({
      originalId: option._id.toString(),
      type: option.type,
      title: option.title,
      description: option.description,
      address: option.address,
      website: option.website ?? '',
      phone: option.phone ?? '',
      bookingUrl: option.bookingUrl ?? '',
      price: option.price?.toString() ?? '',
      photoUrl: option.photos[0] ?? '',
      photoTicket: '',
      locationData: option.locationData ?? null,
      amenities: option.amenities.join(', '),
      isRecommended: option.isRecommended,
    })),
  };
}

/**
 * Преобразует правовой документ в данные для формы.
 */
export function dtoCampLegalDocumentForEdit(
  document: TCampLegalDocument
): TCampLegalDocumentForm {
  return {
    originalId: document._id.toString(),
    type: document.type,
    title: document.title,
    url: document.url,
    description: document.description,
    version: document.version ?? '',
    isRequired: document.isRequired,
  };
}

/**
 * Преобразует заезд дня в данные для формы.
 */
export function dtoCampTrackForEdit(track: TCampTrack): TCampTrackForm {
  return {
    originalTrackId: track._id.toString(),
    title: track.title,
    description: track.description,
    imageUrl: track.imageUrl ?? '',
    imageTicket: '',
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
    isCommercial: camp.isCommercial ?? false,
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
    locationData: camp.locationData
      ? {
          city: camp.locationData.city ?? null,
          point: camp.locationData.point ?? null,
        }
      : null,
    locationPrecision: camp.locationData?.precision ?? 'city',
    meetingPlace: camp.meetingPlace ?? '',
    meetingPlaceData: camp.meetingPlaceData
      ? {
          city: camp.meetingPlaceData.city ?? null,
          point: camp.meetingPlaceData.point ?? null,
        }
      : null,
    meetingPlacePrecision: camp.meetingPlaceData?.precision ?? 'city',
    bikeType: camp.bikeType,
    difficultyLevel: camp.difficultyLevel,
    posterUrl: camp.posterUrl ?? '',
    posterTicket: '',
    gallery: camp.gallery.map((url, index) => ({
      id: `gallery-${index}`,
      url,
      ticket: '',
    })),
    tags: camp.tags.join(', '),
    programDays: camp.program.length,
    program: camp.program.map(dtoCampProgramDayForEdit),
    legalDocuments: camp.legalDocuments.map(dtoCampLegalDocumentForEdit),
    publishedAt: camp.publishedAt ? dateToInput(camp.publishedAt) : null,
  };
}

/**
 * Преобразует сбор в краткую строку списка сборов организатора.
 */
export function dtoCampListItem(
  camp: Pick<
    TCamp,
    | '_id'
    | 'name'
    | 'urlSlug'
    | 'status'
    | 'isCommercial'
    | 'startDate'
    | 'endDate'
    | 'price'
    | 'maxParticipants'
    | 'updatedAt'
  > & { program: unknown[] }
): TDtoCampListItem {
  return {
    _id: camp._id.toString(),
    name: camp.name,
    urlSlug: camp.urlSlug,
    status: camp.status,
    isCommercial: camp.isCommercial ?? false,
    startDate: dateToInput(camp.startDate),
    endDate: dateToInput(camp.endDate),
    price: camp.price,
    maxParticipants: camp.maxParticipants,
    programDays: camp.program.length,
    updatedAt: camp.updatedAt.toISOString(),
  };
}
