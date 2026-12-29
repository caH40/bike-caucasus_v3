import { Schema, model, models, Model } from 'mongoose';

import { CAMP_LEGAL_DOCUMENT_TYPES } from '@/constants/camps';
import type { TCampLegalDocumentDocument } from '@/types/camp';

const campLegalDocumentSchema = new Schema<TCampLegalDocumentDocument>(
  {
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
  },
  { timestamps: true }
);

/**
 * Правовой документ сбора. Может переиспользоваться разными сборами.
 */
export const CampLegalDocumentModel: Model<TCampLegalDocumentDocument> =
  models.CampLegalDocument ||
  model<TCampLegalDocumentDocument>('CampLegalDocument', campLegalDocumentSchema);
