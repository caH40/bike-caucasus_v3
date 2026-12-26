import type { TNewsCreateFromClient } from '@/types/index.interface';

/**
 * Функция для сериализации данных при создании новостей.
 * @returns Сериализованные данные в формате FormData.
 */
export function serializationNewsCreate({
  blocks,
  title,
  subTitle,
  hashtags,
  important,
  recommendUntil,
  posterTicket,
  urlSlug,
  filePdfTicket,
  client,
}: TNewsCreateFromClient): FormData {
  const formData = new FormData();
  formData.set('title', title);
  formData.set('subTitle', subTitle);
  formData.set('hashtags', hashtags);
  formData.set('important', important ? 'true' : 'false');
  formData.set('recommendUntil', recommendUntil ?? '');
  if (posterTicket) {
    formData.set('posterTicket', posterTicket);
  }
  if (urlSlug) {
    formData.set('urlSlug', urlSlug);
  }
  if (filePdfTicket) {
    formData.set('filePdfTicket', filePdfTicket);
  }
  if (client) {
    formData.set('client', JSON.stringify(client));
  }

  // Проход по каждому блоку новостей и добавление текстовых данных и изображений (если есть) в formData.
  for (let i = 0; i < blocks.length; i++) {
    if (blocks[i].imageTicket) {
      formData.set(`blocks[${i}][imageTicket]`, blocks[i].imageTicket as string);
    }
    formData.set(`blocks[${i}][position]`, String(blocks[i].position));
    formData.set(`blocks[${i}][text]`, blocks[i].text);

    const imageTitle = blocks[i].imageTitle;
    if (imageTitle) {
      formData.set(`blocks[${i}][imageTitle]`, imageTitle);
    }

    const imageDeleted = blocks[i].imageDeleted;
    if (imageDeleted) {
      formData.set(`blocks[${i}][imageDeleted]`, String(imageDeleted));
    }

    const title = blocks[i].title;
    if (title) {
      formData.set(`blocks[${i}][video]`, title);
    }

    const video = blocks[i].video;
    if (video) {
      formData.set(`blocks[${i}][video]`, video);
    }
  }

  return formData;
}
