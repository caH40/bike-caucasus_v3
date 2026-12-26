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
