import { Schema, model, models, Model } from 'mongoose';

import type { TTransferDocument, TTransferVehicle } from '@/types/transfer';

export const TransferVehicleSchema = new Schema<TTransferVehicle>(
  {
    model: { type: String, required: true, trim: true },
    color: { type: String, required: true, trim: true },
    plateNumber: { type: String, required: true, trim: true },
  },
  { _id: false }
);

const transferSchema = new Schema<TTransferDocument>(
  {
    name: { type: String, required: true, trim: true },
    phone: { type: String, required: true, trim: true },
    email: { type: String, trim: true, default: null },
    telegram: { type: String, trim: true, default: null },
    vk: { type: String, trim: true, default: null },
    website: { type: String, trim: true, default: null },
    logoUrl: { type: String, default: null },
    vehicle: { type: TransferVehicleSchema, required: true },
    canAccompany: { type: Boolean, default: false },
    description: { type: String, default: '' },
    isActive: { type: Boolean, default: true },
  },
  { timestamps: true }
);

transferSchema.index({ isActive: 1, name: 1 });

/**
 * Трансфер: водитель с автомобилем.
 * В будущем используется отдельным сервисом трансферов.
 */
export const TransferModel: Model<TTransferDocument> =
  models.Transfer || model<TTransferDocument>('Transfer', transferSchema);
