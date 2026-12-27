import type { Document, Types } from 'mongoose';

export type TTransferVehicle = {
  model: string;
  color: string;
  plateNumber: string;
};

export type TTransfer = {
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
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
};

export type TTransferDocument = TTransfer & Document;
