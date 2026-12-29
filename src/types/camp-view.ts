import type {
  TCamp,
  TCampCityInfo,
  TCampOvernight,
  TCampOvernightOption,
} from './camp';
import type { TTransferVehicle } from './transfer';

export type TCampOvernightOptionView = Omit<TCampOvernightOption, '_id'> & {
  _id: string;
};

export type TCampOvernightView = Omit<TCampOvernight, 'options'> & {
  options: TCampOvernightOptionView[];
};

export type TCampContactView = {
  name: string;
  phone: string | null;
  email: string | null;
  telegram: string | null;
  vk: string | null;
  website: string | null;
  image: string | null;
};

export type TCampTrainerView = TCampContactView & {
  _id: string;
  id: number;
};

export type TCampTransferView = TCampContactView & {
  _id: string;
  vehicle: TTransferVehicle;
  canAccompany: boolean;
  description: string;
};

export type TCampProgramDaySummary = {
  dayNumber: number;
  dateISO: string;
  dateLabel: string;
  title: string;
  cityName: string | null;
  image: string | null;
  distance: number | null;
  ascent: number | null;
  distanceManual: boolean;
  ascentManual: boolean;
  tracks: Array<{
    title: string;
    distance: number | null;
    ascent: number | null;
  }>;
};

export type TCampTrackView = {
  _id: string;
  title: string;
  description: string;
  trackGPX: string | null;
};

export type TCampProgramDayView = {
  dayNumber: number;
  dateLabel: string;
  title: string;
  description: string;
  culturalProgram: string;
  distance: number | null;
  ascent: number | null;
  tracks: TCampTrackView[];
  cityInfo: TCampCityInfo | null;
  overnight: TCampOvernightView | null;
};

export type TCampPublic = TCamp & {
  organizerName: string;
  organizerUrlSlug: string;
  organizerContact: TCampContactView;
  trainerContacts: TCampTrainerView[];
  transferContacts: TCampTransferView[];
  moderatorIds: string[];
};
