// Метаданные для страниц.
import { type Metadata } from 'next';

import { getTrail } from '@/actions/trail';
import { getNewsOne } from '@/actions/news';
import { bikeTypes, regions } from '../constants/trail';
import { metadata404Page } from './meta404';
import { UserService } from '@/services/user';
import { OrganizerService } from '@/services/Organizer';
import { getChampionship } from '@/actions/championship';
import {
  getDescriptionChampionship,
  getDescriptionForRegistered,
  getDescriptionForRegistration,
  getDescriptionResultsRace,
  getTitleChampionship,
  getTitleForRegistered,
  getTitleForRegistration,
  getTitleResultsRace,
} from '@/app/championships/utils';

// types
import { TParamsProps } from '@/types/index.interface';
import { getDistance } from '@/actions/distance';
import { RECOMMENDATION_TAGS } from '@/constants/recommendations';

const server = process.env.NEXT_PUBLIC_SERVER_FRONT || 'https://bike-caucasus.ru';

/**
 * Метаданные для домашней страницы "/" (home).
 */
export const metadataHomePage = {
  metadataBase: new URL(server),
  title:
    'Новости велоспорта на Северном Кавказе. Соревнования, совместные тренировки, маршруты и события.',
  description:
    'Оставайтесь в курсе новостей велоспорта на Северном Кавказе! Соревнования, результаты, маршруты и совместные выезды для шоссейных и горных велосипедов.',
  alternates: {
    canonical: './',
  },
  // Добавляем метаданные для Яндекс
  other: {
    'yandex-verification': 'bccbba4d470fdd1c',
    yandex_recommendations_tag: RECOMMENDATION_TAGS.evergreen,
  },

  openGraph: {
    title: 'Новости велоспорта на Северном Кавказе | Соревнования, маршруты и события',
    description:
      'Оставайтесь в курсе новостей велоспорта на Северном Кавказе! Соревнования, результаты, маршруты и совместные выезды для шоссейных и горных велосипедов.',
    url: './',
    type: 'website',
    images: `./images/og/main.jpg`,
  },
};

/**
 * Метаданные для страницы Новость "/news/[urlSlug]".
 */
export async function generateMetadataNews({ params }: TParamsProps): Promise<Metadata> {
  const p = await params;

  const debugMeta = {
    caller: 'generateMetadataNews',
    rawParams: p,
    path: `/news/${p.urlSlug}`,
  };

  const news = await getNewsOne({ urlSlug: p.urlSlug, debugMeta });
  if (!news) {
    return metadata404Page;
  }

  return {
    title: news.title,
    description: news.subTitle,
    other: {
      yandex_recommendations_tag:
        news.recommendationTag ?? RECOMMENDATION_TAGS.archive,
    },
    openGraph: {
      title: news.title,
      description: news.subTitle,
      url: './',
      images: [news.poster],
      type: 'website',
    },
  };
}

/**
 * Метаданные для страницы Вебкамеры "/webcam".
 */
export function generateMetadataWebcam(): Metadata {
  const title = 'Вебкамеры на горе Шаджатмаз по дороге на Джилы-Су.';
  const description =
    'Вебкамеры на горе Шаджатмаз на высоте 2000 метров. Потрясающие виды на Эльбрус, КМВ, Учкекен, Канжол, дорога на теплые источники Джилы-СУ.';
  return {
    title: title,
    description: description,
    other: {
      yandex_recommendations_tag: RECOMMENDATION_TAGS.evergreen,
    },
    openGraph: {
      title: title,
      description: description,
      url: './',
      images: '/images/og/webcam.jpg',
      type: 'website',
    },
  };
}

/**
 * Метаданные для страницы Маршруты "/trails".
 */
export async function generateMetadataTrails(): Promise<Metadata> {
  const title = 'Захватывающие велосипедные маршруты по Кавказу';
  const description =
    'Велосипедные маршруты по региону Кавказские Минеральные Воды, республикам Карачаево-Черкессия, Кабардино-Балкария, Северная Осетия для шоссейных, гравийных и горных байков.';

  return {
    title,
    description,
    other: {
      yandex_recommendations_tag: RECOMMENDATION_TAGS.evergreen,
    },
    openGraph: {
      title,
      description,
      url: './',
      images: ['/images/og/Hurzuk.JPG'],
      type: 'website',
    },
  };
}

/**
 * Метаданные для страницы Маршрут "/trails/[urlSlug]".
 */
export async function generateMetadataTrail({ params }: TParamsProps): Promise<Metadata> {
  const p = await params;

  const debugMeta = {
    caller: 'generateMetadataTrail',
    rawParams: p,
    path: `/trails/${p.urlSlug}`,
  };

  const trail = await getTrail({ urlSlug: p.urlSlug, debugMeta });

  if (!trail) {
    return metadata404Page;
  }

  const region = regions.find((region) => region.name === trail.region)?.translation || '';
  const bikeType = bikeTypes.find((type) => type.name === trail.bikeType)?.translation || '';

  const title = `${trail.title} - Велосипедный маршрут со стартом из ${trail.startLocation}`;
  const description = `На велосипеде ${trail.title}, маршрут пролегает в регионе ${region} со стартом из ${trail.startLocation}. Маршрут для типа велосипеда - ${bikeType}.`;

  return {
    title,
    description,
    other: {
      yandex_recommendations_tag: RECOMMENDATION_TAGS.evergreen,
    },
    openGraph: {
      title,
      description,
      url: './',
      images: [trail.poster],
      type: 'website',
    },
  };
}

/**
 * Метаданные для страницы Календарь "/calendar".
 */
export function generateMetadataCalendar(): Metadata {
  const title = `Календарь соревнований на Кавказе по велоспорту в дисциплинах: кросскантри, шоссе и грэвел`;
  const description = `Календарь велосоревнований на Кавказе: кросскантри, горный, шоссейный и грэвел. Узнайте о событиях в Ставрополье, Краснодаре, КЧР, КБР и Северной Осетии и не пропустите важные события!`;

  return {
    title,
    description,
    other: {
      yandex_recommendations_tag: RECOMMENDATION_TAGS.evergreen,
    },
    openGraph: {
      title,
      description,
      url: './',
      images: ['/images/og/calendar.JPG'],
      type: 'website',
    },
  };
}

/**
 * Метаданные для страницы Профиль "/profile/[id]".
 */
export async function generateMetadataProfile({
  params,
}: {
  params: Promise<{
    id: string;
  }>;
}): Promise<Metadata> {
  const userService = new UserService();

  const { id } = await params;

  // Мета данные запроса для логирования ошибок.
  const debugMeta = {
    caller: 'generateMetadataProfile',
    rawParams: params,
    path: `/profile/${id}`,
  };

  const { data: profile } = await userService.getProfile({ id: +id, debugMeta });
  if (!profile) {
    return metadata404Page;
  }

  const title = `Профиль спортсмена ${profile.person.lastName} ${profile.person.firstName} | Велосипедные маршруты и соревнования на Кавказе.`;
  const description = `Откройте профиль спортсмена ${profile.person.lastName} ${profile.person.firstName} для вдохновения и советов по велоспорту, соревнованиям и маршрутам на Кавказе.`;

  return {
    title,
    description,
    other: {
      yandex_recommendations_tag: RECOMMENDATION_TAGS.archive,
    },
    openGraph: {
      title,
      description,
      url: './',
      images: [profile.image],
      type: 'website',
    },
  };
}

/**
 * Метаданные для страницы Организаторы "/organizers".
 */
const titleOrganizers = 'Организаторы Чемпионатов по любительскому велоспорту на Кавказе';
const descriptionOrganizers =
  'Организаторы соревнований, гонок-тренировок, чемпионатов по любительскому велоспорту в Ставропольском, Краснодарском крае, КЧР, КБР, Северной Осетии';
export const metadataOrganizers: Metadata = {
  title: titleOrganizers,
  description: descriptionOrganizers,
  other: {
    yandex_recommendations_tag: RECOMMENDATION_TAGS.evergreen,
  },
  openGraph: {
    title: titleOrganizers,
    description: descriptionOrganizers,
    url: './',
    images: ['/images/og/organizers.jpg'],
    type: 'website',
  },
};

/**
 * Метаданные для страницы Организатор "/organizers/[urlSlug]".
 */
export async function generateMetadataOrganizer({ params }: TParamsProps): Promise<Metadata> {
  const { urlSlug } = await params;

  const organizerService = new OrganizerService();
  const { data: organizer } = await organizerService.getOne({ urlSlug });

  if (!organizer) {
    return metadata404Page;
  }

  const title = `${organizer.name} - организатор Чемпионатов по любительскому велоспорту из города ${organizer.address.city}`;
  const region = organizer.address.cityData?.region;
  const description = `Организатор ${organizer.name} проводит соревнования, гонки-тренировки, чемпионаты по любительскому велоспорту${region ? ` в регионе ${region}` : ''} и на Кавказе`;

  return {
    title,
    description,
    other: {
      yandex_recommendations_tag: RECOMMENDATION_TAGS.evergreen,
    },
    openGraph: {
      title,
      description,
      url: './',
      images: [organizer.posterUrl],
      type: 'website',
    },
  };
}

/**
 * Метаданные для страницы Чемпионаты "/championships".
 */
const titleChampionships =
  'Чемпионаты по любительскому велоспорту на Кавказе, в Ставропольском крае, Краснодарском крае, КЧР, КБР, Северной Осетии';
const descriptionChampionships =
  'Соревнования, гонки-тренировки, чемпионаты по любительскому велоспорту на шоссе, МТБ, даунхил в Ставропольском крае, Краснодарском крае, КЧР, КБР, Северной Осетии';
export const metadataChampionships: Metadata = {
  title: titleChampionships,
  description: descriptionChampionships,
  other: {
    yandex_recommendations_tag: RECOMMENDATION_TAGS.evergreen,
  },
  openGraph: {
    title: titleChampionships,
    description: descriptionChampionships,
    url: './',
    images: ['/images/og/organizers.jpg'],
    type: 'website',
  },
};

/**
 * Метаданные для страницы Чемпионат "/championships/[urlSlug]".
 */
export async function generateMetadataChampionship({
  params,
}: TParamsProps): Promise<Metadata> {
  const { urlSlug } = await params;
  const { data } = await getChampionship({ urlSlug });

  if (!data) {
    return metadata404Page;
  }

  const title = getTitleChampionship({ champ: data });
  const description = getDescriptionChampionship({ champ: data });

  return {
    title,
    description,
    other: {
      yandex_recommendations_tag: data.recommendationTag ?? RECOMMENDATION_TAGS.archive,
    },
    openGraph: {
      title,
      description,
      url: './',
      images: [data.posterUrl],
      type: 'website',
    },
  };
}

/**
 * Метаданные для страницы Регистрация на Чемпионат "/championships/registration/[urlSlug]".
 */
export async function generateMetadataChampRegistration({
  params,
}: TParamsProps): Promise<Metadata> {
  const { urlSlug } = await params;
  const { data } = await getChampionship({ urlSlug });

  if (!data) {
    return metadata404Page;
  }

  const title = getTitleForRegistration({ champ: data });
  const description = getDescriptionForRegistration({ champ: data });

  return {
    title,
    description,
    other: {
      yandex_recommendations_tag: data.recommendationTag ?? RECOMMENDATION_TAGS.archive,
    },
    openGraph: {
      title,
      description,
      url: './',
      images: [data.posterUrl],
      type: 'website',
    },
  };
}

/**
 * Метаданные для страницы Регистрация на Чемпионат "/championships/registered/[urlSlug]".
 */
export async function generateMetadataChampRegistered({
  params,
}: TParamsProps): Promise<Metadata> {
  const { urlSlug } = await params;
  const { data } = await getChampionship({ urlSlug });

  if (!data) {
    return metadata404Page;
  }

  const title = getTitleForRegistered({ champ: data });
  const description = getDescriptionForRegistered({ champ: data });

  return {
    title,
    description,
    other: {
      yandex_recommendations_tag: data.recommendationTag ?? RECOMMENDATION_TAGS.archive,
    },
    openGraph: {
      title,
      description,
      url: './',
      images: [data.posterUrl],
      type: 'website',
    },
  };
}

/**
 * Метаданные для страницы Результаты заездов "/championships/results/registered/[urlSlug]".
 */
export async function generateMetadataResultsRace({ params }: TParamsProps): Promise<Metadata> {
  const { urlSlug } = await params;
  const { data } = await getChampionship({ urlSlug });

  if (!data) {
    return metadata404Page;
  }

  const title = getTitleResultsRace({ champ: data });
  const description = getDescriptionResultsRace({ champ: data });

  return {
    title,
    description,
    other: {
      yandex_recommendations_tag: data.recommendationTag ?? RECOMMENDATION_TAGS.archive,
    },
    openGraph: {
      title,
      description,
      url: './',
      images: [data.posterUrl],
      type: 'website',
    },
  };
}

/**
 * Метаданные для страницы Дистанции "/distances".
 */
const titleDistances =
  'Дистанции для велоспортивных соревнований: протяженность, набор высоты, градиент, покрытие';
const descriptionDistances =
  'Таблица дистанций для велосоревнований с параметрами: длина, набор высоты, средний уклон и тип покрытия. Готовые маршруты для организации гонок.';
export const metadataDistances: Metadata = {
  title: titleDistances,
  description: descriptionDistances,
  other: {
    yandex_recommendations_tag: RECOMMENDATION_TAGS.evergreen,
  },
  openGraph: {
    title: titleDistances,
    description: descriptionDistances,
    url: './',
    images: ['/images/og/distances.png'],
    type: 'website',
  },
};

/**
 * Метаданные для страницы Результаты заездов "/distances/[urlSlug]".
 */
export async function generateMetadataDistancesResults({
  params,
}: TParamsProps): Promise<Metadata> {
  const p = await params;

  const debugMeta = {
    caller: 'generateMetadataDistancesResults',
    rawParams: p,
    path: `/distances/${p.urlSlug}`,
  };

  const { data } = await getDistance({ urlSlug: p.urlSlug, debugMeta });

  if (!data) {
    return metadata404Page;
  }

  const title = `Дистанция ${data.name}: карта, профиль высоты, GPX-трек и результаты заездов`;
  const description = `Описание дистанции ${data.name}: интерактивная карта, скачать GPX-трек, профиль высоты и история результатов участников. Сравните свои показатели с другими гонщиками!`;

  return {
    title,
    description,
    other: {
      yandex_recommendations_tag: RECOMMENDATION_TAGS.evergreen,
    },
    openGraph: {
      title,
      description,
      url: './',
      images: ['/images/og/distance.png'],
      type: 'website',
    },
  };
}

/**
 * Метаданные для страницы Прайс-лист "/price".
 */
export function generateMetadataPrice(): Metadata {
  const title = 'Прайс-лист на платные услуги по велоспорту';
  const description =
    'Стоимость услуг по организации и проведению чемпионатов по велоспорту. Актуальные тарифы в зависимости от количества мероприятий.';

  return {
    title,
    description,
    other: {
      yandex_recommendations_tag: RECOMMENDATION_TAGS.evergreen,
    },
    openGraph: {
      title,
      description,
      url: './price',
      images: '/images/og/price.png',
      type: 'website',
    },
    alternates: {
      canonical: '/price',
    },
  };
}
