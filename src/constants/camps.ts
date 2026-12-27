import type {
  TCampLegalDocumentType,
  TCampOvernightOptionType,
  TCampStatus,
} from '@/types/camp';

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
