import { Schema, model, models, Model } from 'mongoose';

import type { TCampRegistrationDocument } from '@/types/camp-registration';

const campRegistrationSchema = new Schema<TCampRegistrationDocument>(
  {
    camp: { type: Schema.Types.ObjectId, ref: 'Camp', required: true },
    user: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    status: {
      type: String,
      enum: ['registered', 'pending', 'canceled', 'rejected'],
      default: 'registered',
      required: true,
    },
    paymentStatus: {
      type: String,
      enum: ['free', 'pending', 'paid', 'refunded'],
      default: 'free',
      required: true,
    },
  },
  { timestamps: true }
);

campRegistrationSchema.index({ camp: 1, user: 1 }, { unique: true });
campRegistrationSchema.index({ camp: 1, status: 1 });

/**
 * Регистрация участника на велосипедный сбор.
 */
export const CampRegistrationModel: Model<TCampRegistrationDocument> =
  models.CampRegistration ||
  model<TCampRegistrationDocument>('CampRegistration', campRegistrationSchema);
