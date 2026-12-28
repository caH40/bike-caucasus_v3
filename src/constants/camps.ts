import type {
  TCampLegalDocumentType,
  TCampOvernightOptionType,
  TCampPlacePrecision,
  TCampStatus,
} from '@/types/camp';
import type {
  TCampPaymentStatus,
  TCampRegistrationStatus,
} from '@/types/camp-registration';

export const CAMP_STATUS_VALUES = [
  'draft',
  'published',
  'cancelled',
] as const satisfies readonly TCampStatus[];

export const CAMP_STATUS_LABELS = {
  draft: 'Черновик',
  published: 'Опубликован',
  cancelled: 'Отменён',
} as const satisfies Record<TCampStatus, string>;

export const CAMP_OVERNIGHT_OPTION_TYPES = [
  'hotel',
  'camping',
  'point',
] as const satisfies readonly TCampOvernightOptionType[];

export const CAMP_LEGAL_DOCUMENT_TYPES = [
  'offer',
  'contract',
  'rules',
  'consent',
  'other',
] as const satisfies readonly TCampLegalDocumentType[];

export const CAMP_OVERNIGHT_OPTION_LABELS = {
  hotel: 'Отель',
  camping: 'Кемпинг',
  point: 'Место на карте',
} as const satisfies Record<TCampOvernightOptionType, string>;

export const CAMP_LEGAL_DOCUMENT_LABELS = {
  offer: 'Оферта',
  contract: 'Договор',
  rules: 'Правила',
  consent: 'Согласие',
  other: 'Документ',
} as const satisfies Record<TCampLegalDocumentType, string>;

export const CAMP_REGISTRATION_STATUS_LABELS = {
  registered: 'Зарегистрирован',
  pending: 'Ожидает подтверждения',
  canceled: 'Отменён',
  rejected: 'Отклонён',
} as const satisfies Record<TCampRegistrationStatus, string>;

export const CAMP_PAYMENT_STATUS_LABELS = {
  free: 'Бесплатно',
  pending: 'Ожидает оплаты',
  paid: 'Оплачено',
  refunded: 'Возврат',
} as const satisfies Record<TCampPaymentStatus, string>;

export const CAMP_COMMERCIAL_LABELS = {
  nonCommercial: 'Некоммерческий',
  commercial: 'Коммерческий',
} as const;

export const CAMP_PLACE_PRECISION_VALUES = [
  'country',
  'region',
  'city',
  'point',
] as const satisfies readonly TCampPlacePrecision[];

export const CAMP_PLACE_PRECISION_LABELS = {
  country: 'Страна',
  region: 'Область',
  city: 'Город',
  point: 'Точка на карте',
} as const satisfies Record<TCampPlacePrecision, string>;
