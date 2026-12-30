import type { TFormCampOrganizerCreate } from '@/types/index.interface';

type Params = {
  dataForm: TFormCampOrganizerCreate;
  organizerId: string | undefined;
};

/**
 * Сериализует данные формы Организатора сборов.
 */
export function serializationCampOrganizer({
  dataForm,
  organizerId,
}: Params): FormData {
  const formData = new FormData();

  formData.set('name', dataForm.name);
  formData.set('description', dataForm.description);
  formData.set('contactInfo', JSON.stringify(dataForm.contactInfo));
  formData.set('address', JSON.stringify(dataForm.address));

  if (organizerId) {
    formData.set('organizerId', organizerId);
  }
  if (dataForm.posterTicket) {
    formData.set('posterTicket', dataForm.posterTicket);
  }
  if (dataForm.logoTicket) {
    formData.set('logoTicket', dataForm.logoTicket);
  }

  return formData;
}
