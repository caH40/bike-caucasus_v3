import type { Document, Types } from 'mongoose';

export type TCampRegistrationStatus =
  | 'registered'
  | 'pending'
  | 'canceled'
  | 'rejected';

export type TCampPaymentStatus = 'free' | 'pending' | 'paid' | 'refunded';

export type TCampRegistration = {
  _id: Types.ObjectId;
  camp: Types.ObjectId;
  user: Types.ObjectId;
  status: TCampRegistrationStatus;
  paymentStatus: TCampPaymentStatus;
  createdAt: Date;
  updatedAt: Date;
};

export type TCampRegistrationDocument = TCampRegistration & Document;

export type TCampRegistrationBlockReason =
  | 'disabled'
  | 'deadline'
  | 'paid'
  | 'full'
  | null;

export type TDtoCampRegistration = {
  _id: string;
  userId: string;
  name: string;
  email: string;
  phone: string | null;
  status: TCampRegistrationStatus;
  paymentStatus: TCampPaymentStatus;
  createdAt: string;
};

export type TDtoCampParticipant = {
  _id: string;
  name: string;
  image: string;
  profileId: number | null;
};

export type TDtoCampRegistrationState = {
  isAuthenticated: boolean;
  registrationStatus: TCampRegistrationStatus | null;
  participantsCount: number;
  registrationOpen: boolean;
  blockReason: TCampRegistrationBlockReason;
};

export type TCampRegistrationActionResult = {
  status: TCampRegistrationStatus;
  paymentStatus: TCampPaymentStatus;
  participantsCount: number;
};
