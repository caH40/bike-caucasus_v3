import { Schema, model, models, Model } from 'mongoose';

import {
  CAMP_LEGAL_DOCUMENT_TYPES,
  CAMP_OVERNIGHT_OPTION_TYPES,
  CAMP_STATUS_VALUES,
} from '@/constants/camps';
import { bikeTypes } from '@/constants/trail';
import type {
  TCampAttraction,
  TCampCityInfo,
  TCampDocument,
  TCampLegalDocument,
  TCampOvernight,
  TCampOvernightOption,
  TCampProgramDay,
} from '@/types/camp';
import { CityDataSchema, TrailLocationDataSchema } from './Schema/CityData';

const campAttractionSchema = new Schema<TCampAttraction>(
  {
    title: { type: String, required: true, trim: true },
    description: { type: String, default: '' },
    imageUrl: { type: String, default: null },
    url: { type: String, default: null },
  },
  { _id: false }
);

/**
 * Описание города и его достопримечательностей для одного дня программы.
 */
const campCityInfoSchema = new Schema<TCampCityInfo>(
  {
    name: { type: String, required: true, trim: true },
    cityData: { type: CityDataSchema, default: null },
    description: { type: String, default: '' },
    attractions: { type: [campAttractionSchema], default: [] },
    photos: { type: [String], default: [] },
  },
  { _id: false }
);

/**
 * Вариант ночёвки: отель, кемпинг или просто точка на карте.
 * У каждого варианта свой _id, чтобы на него можно было ссылаться при выборе.
 */
const campOvernightOptionSchema = new Schema<TCampOvernightOption>({
  type: {
    type: String,
    enum: [...CAMP_OVERNIGHT_OPTION_TYPES],
    required: true,
  },
  title: { type: String, required: true, trim: true },
  description: { type: String, default: '' },
  address: { type: String, trim: true, default: '' },
  locationData: { type: TrailLocationDataSchema, default: null },
  website: { type: String, trim: true, default: null },
  phone: { type: String, trim: true, default: null },
  bookingUrl: { type: String, trim: true, default: null },
  price: { type: Number, min: 0, default: null },
  photos: { type: [String], default: [] },
  amenities: { type: [String], default: [] },
  isRecommended: { type: Boolean, default: false },
});

const campOvernightSchema = new Schema<TCampOvernight>(
  {
    description: { type: String, default: '' },
    options: { type: [campOvernightOptionSchema], default: [] },
  },
  { _id: false }
);

/**
 * Правовой документ или ссылка на него для общего описания сбора.
 */
const campLegalDocumentSchema = new Schema<TCampLegalDocument>({
  type: {
    type: String,
    enum: [...CAMP_LEGAL_DOCUMENT_TYPES],
    required: true,
  },
  title: { type: String, required: true, trim: true },
  url: { type: String, required: true, trim: true },
  description: { type: String, default: '' },
  version: { type: String, trim: true, default: null },
  isRequired: { type: Boolean, default: true },
});

/**
 * Один день программы велосипедного сбора.
 */
const campProgramDaySchema = new Schema<TCampProgramDay>(
  {
    dayNumber: { type: Number, required: true, min: 1 },
    date: { type: Date, required: true },
    title: { type: String, required: true, trim: true },
    description: { type: String, default: '' },
    distance: { type: Number, min: 0, default: null }, // Дистанция дня, км.
    ascent: { type: Number, min: 0, default: null }, // Набор высоты, м.
    trail: { type: Schema.Types.ObjectId, ref: 'Trail', default: null },
    trackGPX: { type: String, default: null }, // URL GPX-трека в облаке.
    overnight: { type: campOvernightSchema, default: null },
    cityInfo: { type: campCityInfoSchema, default: null },
  },
  { _id: false }
);

/**
 * Многодневный велосипедный сбор.
 */
const campSchema = new Schema<TCampDocument>(
  {
    name: { type: String, required: true, trim: true },
    urlSlug: { type: String, required: true, unique: true, trim: true },
    shortDescription: { type: String, required: true, trim: true },
    description: { type: String, required: true },
    legalDocuments: { type: [campLegalDocumentSchema], default: [] },

    organizer: { type: Schema.Types.ObjectId, ref: 'Organizer', required: true },
    author: { type: Schema.Types.ObjectId, ref: 'User', required: true },

    status: {
      type: String,
      enum: [...CAMP_STATUS_VALUES],
      default: 'draft',
      required: true,
    },
    publishedAt: { type: Date, default: null },

    startDate: { type: Date, required: true },
    endDate: { type: Date, required: true },
    registrationDeadline: { type: Date, default: null },
    registrationEnabled: { type: Boolean, default: true },
    requiresApproval: { type: Boolean, default: false },
    maxParticipants: { type: Number, min: 1, default: null },
    minParticipants: { type: Number, min: 1, default: null },

    price: { type: Number, min: 0, default: 0 },
    prepayment: { type: Number, min: 0, default: 0 },
    priceIncludes: { type: [String], default: [] },
    priceExcludes: { type: [String], default: [] },

    location: { type: String, trim: true, default: '' },
    locationData: { type: TrailLocationDataSchema, default: null },
    meetingPlace: { type: String, trim: true, default: null },
    bikeType: {
      type: String,
      enum: bikeTypes.map(({ name }) => name),
      default: 'road',
      required: true,
    },
    difficultyLevel: { type: String, trim: true, default: 'Лёгкий' },

    posterUrl: { type: String, default: null },
    gallery: { type: [String], default: [] },
    program: { type: [campProgramDaySchema], default: [] },
    tags: { type: [String], default: [] },
  },
  { timestamps: true }
);

campSchema.index({ startDate: 1, status: 1 });
campSchema.index({ organizer: 1 });

export const CampModel: Model<TCampDocument> =
  models.Camp || model<TCampDocument>('Camp', campSchema);
