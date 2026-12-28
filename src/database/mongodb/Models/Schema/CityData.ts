import { Schema } from 'mongoose';

import type { TCityData } from '@/types/city';
import type { TGeoPoint, TTrailLocationData } from '@/types/trail-location';

export const CityDataSchema = new Schema<TCityData>(
  {
    provider: { type: String, enum: ['yandex'], required: true },
    uri: { type: String, required: true },
    country: { type: String, required: true },
    countryCode: { type: String },
    region: { type: String, required: true },
    locality: { type: String, required: true },
    lat: { type: Number, required: true },
    lon: { type: Number, required: true },
    street: { type: String },
    house: { type: String },
    apartment: { type: String },
    postalCode: { type: String },
  },
  { _id: false }
);

export const GeoPointSchema = new Schema<TGeoPoint>(
  {
    lat: { type: Number, required: true },
    lon: { type: Number, required: true },
  },
  { _id: false }
);

export const TrailLocationDataSchema = new Schema<TTrailLocationData>(
  {
    city: { type: CityDataSchema, default: null },
    point: { type: GeoPointSchema, default: null },
  },
  { _id: false }
);
