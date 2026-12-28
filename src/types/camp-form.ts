import type { TBikeType } from '@/constants/trail';
import type { TTrailLocationData } from './trail-location';
import type {
  TCampLegalDocumentType,
  TCampOvernightOptionType,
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
  meetingPlace: string;
  bikeType: TBikeType;
  difficultyLevel: string;
  posterUrl: string;
  posterTicket: string;
  gallery: string;
  tags: string;
};

export type TCampTrackForm = {
  originalTrackId: string;
  title: string;
  description: string;
  trackGPX: string;
  trackGPXTicket: string;
};

export type TCampAttractionForm = {
  title: string;
  description: string;
  imageUrl: string;
  url: string;
};

export type TCampCityInfoForm = {
  name: string;
  description: string;
  photos: string;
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
  photos: string;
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
  distance: string;
  ascent: string;
  tracks: TCampTrackForm[];
  cityInfo: TCampCityInfoForm[];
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
