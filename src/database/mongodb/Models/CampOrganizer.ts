import { Schema, model, models } from 'mongoose';

import type { TCampOrganizerDocument } from '@/types/models.interface';
import { CityDataSchema } from './Schema/CityData';

const contactInfoSchema = new Schema(
  {
    email: { type: String, required: true, trim: true },
    phone: { type: String, default: null, trim: true },
    website: { type: String, default: null, trim: true },
    socialMedia: {
      vk: { type: String, default: null, trim: true },
      telegram: { type: String, default: null, trim: true },
      telegramGroup: { type: String, default: null, trim: true },
    },
  },
  { _id: false }
);

const addressSchema = new Schema(
  {
    city: { type: String, required: true, trim: true },
    cityData: { type: CityDataSchema, default: null },
  },
  { _id: false }
);

/**
 * Схема Организатора сборов.
 */
const campOrganizerSchema = new Schema<TCampOrganizerDocument>(
  {
    creator: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    moderators: { type: [Schema.Types.ObjectId], ref: 'User', default: [] },
    urlSlug: { type: String, required: true, unique: true, trim: true },
    name: { type: String, required: true, unique: true, trim: true },
    description: { type: String, required: true, trim: true },
    contactInfo: { type: contactInfoSchema, required: true },
    address: { type: addressSchema, default: null },
    posterUrl: { type: String, default: null },
    logoUrl: { type: String, default: null },
  },
  { timestamps: true }
);

export const CampOrganizerModel =
  models.CampOrganizer ||
  model<TCampOrganizerDocument>('CampOrganizer', campOrganizerSchema);
