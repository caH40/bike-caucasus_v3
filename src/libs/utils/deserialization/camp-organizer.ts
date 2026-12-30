import type { TFormCampOrganizerCreate } from '@/types/index.interface';

/**
 * Десериализует данные формы Организатора сборов.
 */
export function deserializeCampOrganizer(serializedFormData: FormData) {
  const organizer = {} as TFormCampOrganizerCreate & {
    organizerId?: string;
  };

  for (const [name, value] of serializedFormData.entries()) {
    switch (name) {
      case 'contactInfo':
        if (typeof value === 'string') {
          organizer.contactInfo = JSON.parse(value);
        }
        break;

      case 'address':
        if (typeof value === 'string') {
          organizer.address = JSON.parse(value);
        }
        break;

      default:
        if (name === 'organizerId') {
          organizer.organizerId = typeof value === 'string' ? value : undefined;
        } else {
          (organizer as unknown as Record<string, unknown>)[name] =
            value === '' ? null : value;
        }
    }
  }

  return organizer;
}
