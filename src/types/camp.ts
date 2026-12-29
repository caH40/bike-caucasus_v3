import type { Document, Types } from 'mongoose';

import type { TBikeType } from '@/constants/trail';
import type { TCityData } from './city';
import type { TTrailLocationData } from './trail-location';
import type { TTransferVehicle } from './transfer';

export type TCampPlacePrecision = 'country' | 'region' | 'city' | 'point';

export type TCampPlaceData = TTrailLocationData & {
  precision: TCampPlacePrecision;
};

export type TCampStatus = 'draft' | 'published' | 'cancelled';

export type TCampAttraction = {
  title: string;
  description: string;
  imageUrl: string | null;
  locationData: TTrailLocationData | null;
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

export type TCampTrack = {
  _id: Types.ObjectId;
  title: string;
  description: string;
  trackGPX: string | null;
  imageUrl: string | null;
  distance?: number | null;
  ascent?: number | null;
};

export type TCampProgramDay = {
  dayNumber: number;
  date: Date;
  title: string;
  description: string;
  culturalProgram: string;
  distance: number | null;
  ascent: number | null;
  distanceManual: boolean;
  ascentManual: boolean;
  trail: Types.ObjectId | null;
  /** Устаревшее поле одиночного заезда. Для новых данных используется tracks. */
  trackGPX: string | null;
  tracks: TCampTrack[];
  overnight: TCampOvernight | null;
  cityInfo: TCampCityInfo | null;
};

export type TCampManualTransfer = {
  _id: Types.ObjectId;
  name: string;
  phone: string;
  email: string | null;
  telegram: string | null;
  vk: string | null;
  website: string | null;
  logoUrl: string | null;
  vehicle: TTransferVehicle;
  canAccompany: boolean;
  description: string;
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
  trainers: Types.ObjectId[];
  transfers: Types.ObjectId[];
  manualTransfers: TCampManualTransfer[];
  status: TCampStatus;
  isCommercial: boolean;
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
  locationData: TCampPlaceData | null;
  meetingPlace: string | null;
  meetingPlaceData: TCampPlaceData | null;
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

/**
 * Варианты ночёвки хранятся в отдельной коллекции и подключаются к дню по ссылке.
 */
export type TCampOvernightRecord = TCampOvernight & { _id: Types.ObjectId };
export type TCampOvernightDocument = TCampOvernightRecord & Document;

export type TCampLegalDocumentDocument = TCampLegalDocument & Document;

/**
 * День программы в MongoDB: вместо встроенной ночёвки хранится ссылка на неё.
 */
export type TCampProgramDayRecord = Omit<TCampProgramDay, 'overnight'> & {
  overnight: Types.ObjectId | null;
};

/**
 * Документ сбора в MongoDB с ссылками на отдельные коллекции ночёвок и документов.
 */
export type TCampRecord = Omit<TCamp, 'program' | 'legalDocuments'> & {
  program: TCampProgramDayRecord[];
  legalDocuments: Types.ObjectId[];
};

export type TCampDocument = TCampRecord & Document;
