import { TTrailCreateFromClient } from '@/types/index.interface';

/**
 * Функция для сериализации данных при создании новостей.
 * @returns Сериализованные данные в формате FormData.
 */
export function serializationTrailCreate({
  title,
  region,
  difficultyLevel,
  startLocation,
  turnLocation,
  finishLocation,
  startLocationData,
  turnLocationData,
  finishLocationData,
  distance,
  ascent,
  garminConnect,
  komoot,
  hashtags,
  bikeType,
  blocks,
  urlSlug,
  posterTicket,
  trackTicket,
  isEditing,
  client,
}: TTrailCreateFromClient): FormData {
  const formData = new FormData();
  formData.set('isEditing', `${!!isEditing}`);
  formData.set('title', title);
  formData.set('region', region);
  formData.set('difficultyLevel', difficultyLevel);
  formData.set('startLocation', startLocation);
  if (turnLocation) {
    formData.set('turnLocation', turnLocation);
  }
  formData.set('finishLocation', finishLocation);
  formData.set('startLocationData', JSON.stringify(startLocationData ?? null));
  formData.set('turnLocationData', JSON.stringify(turnLocationData ?? null));
  formData.set('finishLocationData', JSON.stringify(finishLocationData ?? null));
  formData.set('distance', String(distance));
  formData.set('ascent', String(ascent));
  formData.set('garminConnect', garminConnect);
  formData.set('komoot', komoot);
  formData.set('hashtags', hashtags);
  formData.set('bikeType', bikeType);
  if (posterTicket) {
    formData.set('posterTicket', posterTicket);
  }
  if (urlSlug) {
    formData.set('urlSlug', urlSlug);
  }

  if (trackTicket) {
    formData.set('trackTicket', trackTicket);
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
      formData.set(`blocks[${i}][title]`, title);
    }

    const video = blocks[i].video;
    if (video) {
      formData.set(`blocks[${i}][video]`, video);
    }
  }

  return formData;
}
