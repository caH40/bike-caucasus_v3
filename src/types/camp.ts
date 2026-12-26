import type { Document, Types } from 'mongoose';

import type { TBikeType } from '@/constants/trail';
import type { TCityData } from './city';
import type { TTrailLocationData } from './trail-location';

export type TCampStatus = 'draft' | 'published' | 'cancelled';

export type TCampAttraction = {
  title: string;
  description: string;
  imageUrl: string | null;
  url: string | null;
};

export type TCampCityInfo = {
  name: string;
  cityData: TCityData | null;
  description: string;
  attractions: TCampAttraction[];
  photos: string[];
};

export type TCampOvernightOptionType = 'hotel' | 'camping' | 'point';

export type TCampLegalDocumentType =
  | 'offer'
  | 'contract'
  | 'rules'
  | 'consent'
  | 'other';

export type TCampLegalDocument = {
  _id: Types.ObjectId;
  type: TCampLegalDocumentType;
  title: string;
  url: string;
  description: string;
  version: string | null;
  isRequired: boolean;
};

export type TCampOvernightOption = {
  _id: Types.ObjectId;
  type: TCampOvernightOptionType;
  title: string;
  description: string;
  address: string;
  locationData: TTrailLocationData | null;
  website: string | null;
  phone: string | null;
  bookingUrl: string | null;
  price: number | null;
  photos: string[];
  amenities: string[];
  isRecommended: boolean;
};

export type TCampOvernight = {
  description: string;
  options: TCampOvernightOption[];
};

export type TCampProgramDay = {
  dayNumber: number;
  date: Date;
  title: string;
  description: string;
  distance: number | null;
  ascent: number | null;
  trail: Types.ObjectId | null;
  trackGPX: string | null;
  overnight: TCampOvernight | null;
  cityInfo: TCampCityInfo | null;
};

export type TCamp = {
  _id: Types.ObjectId;
  name: string;
  urlSlug: string;
  shortDescription: string;
  description: string;
  legalDocuments: TCampLegalDocument[];
  organizer: Types.ObjectId;
  author: Types.ObjectId;
  status: TCampStatus;
  startDate: Date;
  endDate: Date;
  registrationDeadline: Date | null;
  registrationEnabled: boolean;
  requiresApproval: boolean;
  maxParticipants: number | null;
  minParticipants: number | null;
  price: number;
  prepayment: number;
  priceIncludes: string[];
  priceExcludes: string[];
  location: string;
  locationData: TTrailLocationData | null;
  meetingPlace: string | null;
  bikeType: TBikeType;
  difficultyLevel: string;
  posterUrl: string | null;
  gallery: string[];
  program: TCampProgramDay[];
  tags: string[];
  publishedAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
};

export type TCampDocument = TCamp & Document;
