import type { TBikeType } from '@/constants/trail';
import type { TCampStatus } from './camp';

/**
 * Значения полей формы сбора.
 */
export type TCampFormValues = {
  name: string;
  shortDescription: string;
  description: string;
  status: TCampStatus;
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
  meetingPlace: string;
  bikeType: TBikeType;
  difficultyLevel: string;
  posterUrl: string;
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

export type TCampProgramDayForm = {
  originalDayNumber: number | null;
  date: string;
  title: string;
  description: string;
  distance: string;
  ascent: string;
  tracks: TCampTrackForm[];
};

export type TDtoCampForEdit = TCampFormValues & {
  _id: string;
  urlSlug: string;
  programDays: number;
  program: TCampProgramDayForm[];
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
  maxParticipants: number | null;
  programDays: number;
  updatedAt: string;
};
