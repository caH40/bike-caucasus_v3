import { Schema, model, models, Model } from 'mongoose';

import { CAMP_OVERNIGHT_OPTION_TYPES } from '@/constants/camps';
import type {
  TCampOvernightDocument,
  TCampOvernightOption,
} from '@/types/camp';
import { TrailLocationDataSchema } from './Schema/CityData';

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
  photoUrl: { type: String, default: null },
  amenities: { type: [String], default: [] },
  isRecommended: { type: Boolean, default: false },
});

const campOvernightSchema = new Schema<TCampOvernightDocument>(
  {
    description: { type: String, default: '' },
    options: { type: [campOvernightOptionSchema], default: [] },
  },
  { timestamps: true }
);

/**
 * Ночёвка с вариантами размещения. Может переиспользоваться днями разных сборов.
 */
export const CampOvernightModel: Model<TCampOvernightDocument> =
  models.CampOvernight ||
  model<TCampOvernightDocument>('CampOvernight', campOvernightSchema);
