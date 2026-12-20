import type { TFormOrganizerCreate } from '@/types/index.interface';

type Params = {
  dataForm: TFormOrganizerCreate;
  organizerId: string | undefined;
};

/**
 * Функция для сериализации данных при создании Организатора.
 * @param dataForm - Данные формы, которые нужно сериализовать.
 * @returns Сериализованные данные в формате FormData.
 */
export function serializationOrganizer({
  dataForm,
  organizerId,
}: Params): FormData {
  const formData = new FormData();

  // formData.set('isEditing', String(isEditing));
  formData.set('name', dataForm.name);
  formData.set('description', dataForm.description);

  // _id Организатора в БД, необходим для редактирования.
  if (organizerId) {
    formData.set('organizerId', organizerId);
  }
  // dataForm.posterTicket может быть null при редактировании Организатора.
  if (dataForm.posterTicket) {
    formData.set('posterTicket', dataForm.posterTicket);
  }

  // dataForm.logoTicket может быть null при редактировании Организатора.
  if (dataForm.logoTicket) {
    formData.set('logoTicket', dataForm.logoTicket);
  }

  formData.set('contactInfo', JSON.stringify(dataForm.contactInfo));
  formData.set('address', JSON.stringify(dataForm.address));
  return formData;
}
