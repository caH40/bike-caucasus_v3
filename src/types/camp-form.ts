import type { TBikeType } from '@/constants/trail';
import type { TCityData } from './city';
import type { TTrailLocationData } from './trail-location';
import type {
  TCampLegalDocumentType,
  TCampOvernightOptionType,
  TCampPlacePrecision,
  TCampStatus,
} from './camp';

/**
 * Значения полей формы сбора.
 */
export type TCampFormValues = {
  name: string;
  shortDescription: string;
  description: string;
  status: TCampStatus;
  isCommercial: boolean;
  startDate: string;
  endDate: string;
  registrationDeadline: string;
  registrationEnabled: boolean;
  requiresApproval: boolean;
  minParticipants: string;
  maxParticipants: string;
  price: string;
  prepayment: string;
  priceIncludes: string;
  priceExcludes: string;
  location: string;
  locationData: TTrailLocationData | null;
  locationPrecision: TCampPlacePrecision;
  meetingPlace: string;
  meetingPlaceData: TTrailLocationData | null;
  meetingPlacePrecision: TCampPlacePrecision;
  bikeType: TBikeType;
  difficultyLevel: string;
  posterUrl: string;
  posterTicket: string;
  gallery: TCampGalleryItemForm[];
  tags: string;
};

export type TCampGalleryItemForm = {
  id: string;
  url: string;
  ticket: string;
};

export type TCampTrackForm = {
  originalTrackId: string;
  title: string;
  description: string;
  imageUrl: string;
  imageTicket: string;
  trackGPX: string;
  trackGPXTicket: string;
};

export type TCampAttractionForm = {
  title: string;
  description: string;
  imageUrl: string;
  imageTicket: string;
  locationData: TTrailLocationData | null;
};

export type TCampCityInfoForm = {
  name: string;
  cityData: TCityData | null;
  description: string;
  photoUrl: string;
  photoTicket: string;
  attractions: TCampAttractionForm[];
};

export type TCampOvernightOptionForm = {
  originalId: string;
  type: TCampOvernightOptionType;
  title: string;
  description: string;
  address: string;
  website: string;
  phone: string;
  bookingUrl: string;
  price: string;
  photoUrl: string;
  photoTicket: string;
  locationData: TTrailLocationData | null;
  amenities: string;
  isRecommended: boolean;
};

export type TCampOvernightForm = {
  description: string;
  options: TCampOvernightOptionForm[];
};

export type TCampLegalDocumentForm = {
  originalId: string;
  type: TCampLegalDocumentType;
  title: string;
  url: string;
  description: string;
  version: string;
  isRequired: boolean;
};

export type TCampProgramDayForm = {
  originalDayNumber: number | null;
  date: string;
  title: string;
  description: string;
  culturalProgram: string;
  distance: string;
  ascent: string;
  distanceManual: boolean;
  ascentManual: boolean;
  tracks: TCampTrackForm[];
  cityInfo: TCampCityInfoForm | null;
  overnight: TCampOvernightForm | null;
};

export type TDtoCampForEdit = TCampFormValues & {
  _id: string;
  urlSlug: string;
  programDays: number;
  program: TCampProgramDayForm[];
  legalDocuments: TCampLegalDocumentForm[];
  publishedAt: string | null;
};

export type TDtoCampListItem = {
  _id: string;
  name: string;
  urlSlug: string;
  status: TCampStatus;
  startDate: string;
  endDate: string;
  price: number;
  isCommercial: boolean;
  maxParticipants: number | null;
  programDays: number;
  updatedAt: string;
};
