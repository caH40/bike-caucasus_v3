import { Types } from 'mongoose';

import type {
  TCamp,
  TCampAttraction,
  TCampCityInfo,
  TCampLegalDocument,
  TCampManualTransfer,
  TCampOvernight,
  TCampOvernightOption,
  TCampOvernightOptionType,
  TCampProgramDay,
  TCampTrack,
} from '@/types/camp';
import type { TCityData } from '@/types/city';
import type {
  TCampContactView,
  TCampTransferView,
  TCampTrainerView,
} from '@/types/camp-view';

export type TCampMock = TCamp & {
  organizerName: string;
  organizerUrlSlug: string;
  organizerContact: TCampContactView;
  trainerContacts: TCampTrainerView[];
  transferContacts: TCampTransferView[];
};

const objectId = (value: number) =>
  new Types.ObjectId(String(value).padStart(24, '0'));
const date = (value: string) => new Date(value);

const organizerContact: TCampContactView = {
  name: 'Bike-Caucasus',
  phone: '+7 (999) 000-00-01',
  email: 'info@bike-caucasus.ru',
  telegram: 'bike_caucasus',
  vk: 'bike_caucasus',
  website: 'https://bike-caucasus.ru',
  image: '/images/icons/logo.svg',
};

const trainerContacts: TCampTrainerView[] = [
  {
    _id: objectId(7001).toString(),
    id: 7001,
    name: 'Алексей Петров',
    phone: '+7 (999) 111-22-33',
    email: 'alexey.trainer@example.com',
    telegram: 'alexey_trainer',
    vk: null,
    website: null,
    image: '/mock/logos/trainer-alexey.svg',
  },
  {
    _id: objectId(7002).toString(),
    id: 7002,
    name: 'Мария Соколова',
    phone: '+7 (999) 222-33-44',
    email: 'maria.trainer@example.com',
    telegram: 'maria_rides',
    vk: null,
    website: null,
    image: '/mock/logos/trainer-maria.svg',
  },
];

const manualTransfer: TCampManualTransfer = {
  _id: objectId(8003),
  name: 'Александр Смирнов',
  phone: '+7 (999) 555-66-77',
  email: null,
  telegram: 'sasha_transfer',
  vk: null,
  website: null,
  logoUrl: '/mock/logos/transfer-aleksandr.svg',
  vehicle: {
    model: 'Ford Transit Custom',
    color: 'серый',
    plateNumber: 'М 321 РТ 26',
  },
  canAccompany: true,
  description: 'Трансфер из аэропорта и сопровождение группы в отдельные дни программы.',
};

const transferContacts: TCampTransferView[] = [
  {
    _id: objectId(8001).toString(),
    name: 'Сергей Иванов',
    phone: '+7 (999) 333-44-55',
    email: 'sergey.transfer@example.com',
    telegram: 'sergey_transfer',
    vk: null,
    website: null,
    image: '/mock/logos/transfer-sergey.svg',
    vehicle: {
      model: 'Volkswagen Crafter',
      color: 'белый',
      plateNumber: 'А 123 ВС 26',
    },
    canAccompany: true,
    description:
      'Трансфер из аэропорта, перевозка багажа и сопровождение группы на дневных выездах.',
  },
  {
    _id: objectId(8002).toString(),
    name: 'Артём Кузнецов',
    phone: '+7 (999) 444-55-66',
    email: 'artem.transfer@example.com',
    telegram: 'artem_transfer',
    vk: null,
    website: null,
    image: '/mock/logos/transfer-artem.svg',
    vehicle: {
      model: 'Mercedes-Benz Sprinter',
      color: 'чёрный',
      plateNumber: 'К 789 МН 26',
    },
    canAccompany: false,
    description: 'Перевозка группы между городами и доставка велосипедов.',
  },
  {
    _id: manualTransfer._id.toString(),
    name: manualTransfer.name,
    phone: manualTransfer.phone,
    email: manualTransfer.email,
    telegram: manualTransfer.telegram,
    vk: manualTransfer.vk,
    website: manualTransfer.website,
    image: manualTransfer.logoUrl,
    vehicle: manualTransfer.vehicle,
    canAccompany: manualTransfer.canAccompany,
    description: manualTransfer.description,
  },
];

const makeCityData = (
  locality: string,
  region: string,
  lat: number,
  lon: number
): TCityData => ({
  provider: 'yandex',
  uri: `ymapsbm1://geo?text=${encodeURIComponent(locality)}`,
  country: 'Россия',
  countryCode: 'RU',
  region,
  locality,
  lat,
  lon,
});

const kislovodskCity = makeCityData('Кисловодск', 'Ставропольский край', 43.9052, 42.7168);
const dolinaNarzanovCity = makeCityData(
  'Долина Нарзанов',
  'Кабардино-Балкария',
  43.6667,
  42.7333
);
const dzhilySuCity = makeCityData('Джилы-Су', 'Кабардино-Балкария', 43.4363, 42.5398);
const essentukiCity = makeCityData('Ессентуки', 'Ставропольский край', 44.0446, 42.8586);
const pyatigorskCity = makeCityData('Пятигорск', 'Ставропольский край', 44.0486, 43.0594);
const tbilisiCity = makeCityData('Тбилиси', 'Тбилиси', 41.7151, 44.8271);
const gudauriCity = makeCityData('Гудаури', 'Мцхета-Мтианети', 42.4746, 44.4803);
const borjomiCity = makeCityData('Боржоми', 'Самцхе-Джавахети', 41.8394, 43.3908);
const batumiCity = makeCityData('Батуми', 'Аджария', 41.6168, 41.6367);
const mestiaCity = makeCityData('Местия', 'Самегрело-Земо Сванети', 43.0444, 42.7274);
const ushguliCity = makeCityData('Ушгули', 'Самегрело-Земо Сванети', 42.9175, 43.011);
const chalaadiCity = makeCityData('Ледник Чалаади', 'Самегрело-Земо Сванети', 43.0648, 42.7325);

const attraction = (
  title: string,
  description: string,
  imageUrl: string | null = null
): TCampAttraction => ({
  title,
  description,
  imageUrl,
  locationData: null,
});

const kislovodskCityInfo: TCampCityInfo = {
  name: 'Кисловодск',
  cityData: kislovodskCity,
  description:
    'Курортный город в предгорьях Кавказа: здесь начинаются многие маршруты по Кавказским Минеральным Водам. Удобная база для акклиматизации, спокойные дороги и виды на Эльбрус.',
  attractions: [
    attraction(
      'Нарзанная галерея',
      'Историческое место, где можно попробовать природную минеральную воду.',
      '/images/og/main.jpg'
    ),
    attraction('Курортный парк', 'Большой парк с терренкурами, смотровыми площадками и тенистыми аллеями.'),
  ],
  photos: ['/images/og/main.jpg'],
};

const dolinaNarzanovCityInfo: TCampCityInfo = {
  name: 'Долина Нарзанов',
  cityData: dolinaNarzanovCity,
  description:
    'Живописная долина реки Хасаут с выходами минеральной воды. Тихие дороги, прохладные ущелья и минимум городской суеты.',
  attractions: [
    attraction(
      'Нарзанные источники',
      'Несколько естественных выходов минеральной воды среди скал и зелени.',
      '/images/og/Hurzuk.JPG'
    ),
    attraction('Ущелье Хасаута', 'Красивый отрезок маршрута с видами на предгорья и скальные останцы.'),
  ],
  photos: ['/images/og/Hurzuk.JPG'],
};

const dzhilySuCityInfo: TCampCityInfo = {
  name: 'Джилы-Су',
  cityData: dzhilySuCity,
  description:
    'Высокогорное урочище у северного склона Эльбруса. Здесь находятся водопады, поляны и дороги, с которых открывается один из лучших видов на вершину.',
  attractions: [
    attraction(
      'Водопады Султан',
      'Каскад водопадов в скальном каньоне — одна из главных точек маршрута.',
      '/images/og/Hurzuk.JPG'
    ),
    attraction('Поляна Эммануэля', 'Просторная поляна с видом на Эльбрус и удобная остановка для отдыха.'),
  ],
  photos: ['/images/og/Hurzuk.JPG'],
};

const essentukiCityInfo: TCampCityInfo = {
  name: 'Ессентуки',
  cityData: essentukiCity,
  description:
    'Спокойный курортный город с исторической архитектурой и лечебным парком. Удобная точка для ночёвки между шоссейными днями.',
  attractions: [
    attraction(
      'Питьевая галерея',
      'Главная курортная галерея с минеральными источниками.',
      '/images/og/calendar.JPG'
    ),
    attraction('Лечебный парк', 'Тенистые аллеи, смотровые площадки и прогулочные маршруты.'),
  ],
  photos: ['/images/og/calendar.JPG'],
};

const pyatigorskCityInfo: TCampCityInfo = {
  name: 'Пятигорск',
  cityData: pyatigorskCity,
  description:
    'Город у Машука, окружённый горами и зелёными парками. Отличный финальный аккорд для сбора: короткая тренировка, прогулка и виды на окрестности.',
  attractions: [
    attraction('Провал', 'Известный карстовый провал с пещерным озером.', '/images/og/main.jpg'),
    attraction('Гора Машук', 'Панорамные виды на Пятигорск и Кавказские Минеральные Воды.'),
  ],
  photos: ['/images/og/main.jpg'],
};

const tbilisiCityInfo: TCampCityInfo = {
  name: 'Тбилиси',
  cityData: tbilisiCity,
  description:
    'Столица Грузии, город контрастов и гостеприимных улиц. Здесь легко совместить насыщенный велосипедный день с прогулкой по Старому городу и вечерним видом на Нарикалу.',
  attractions: [
    attraction(
      'Старый город',
      'Узкие улочки, резные балконы и атмосфера старого Тбилиси.',
      '/images/og/calendar.JPG'
    ),
    attraction('Крепость Нарикала', 'Панорамная точка над городом и лучшее место для вечернего заката.'),
    attraction('Серные бани', 'Исторический квартал Абанотубани с термальными источниками.'),
  ],
  photos: ['/images/og/calendar.JPG'],
};

const gudauriCityInfo: TCampCityInfo = {
  name: 'Гудаури',
  cityData: gudauriCity,
  description:
    'Высокогорный курорт на Военно-Грузинской дороге. Летом здесь едут ради прохладных подъёмов, зелёных долин и панорам Большого Кавказа.',
  attractions: [
    attraction(
      'Военно-Грузинская дорога',
      'Легендарный горный маршрут с видами на ущелья и вершины.',
      '/images/og/Hurzuk.JPG'
    ),
    attraction('Крестовый перевал', 'Высокогорная точка с широкими панорамами Кавказского хребта.'),
  ],
  photos: ['/images/og/Hurzuk.JPG'],
};

const borjomiCityInfo: TCampCityInfo = {
  name: 'Боржоми',
  cityData: borjomiCity,
  description:
    'Курортный город в Боржомском ущелье, известный минеральной водой и зелёными парками. Отличная остановка между горами и морем.',
  attractions: [
    attraction(
      'Боржомский парк',
      'Ухоженный курортный парк с минеральными источниками и прогулочными дорожками.',
      '/images/og/Hurzuk.JPG'
    ),
    attraction('Боржомское ущелье', 'Живописная дорога вдоль реки Кура и лесистых склонов.'),
  ],
  photos: ['/images/og/Hurzuk.JPG'],
};

const batumiCityInfo: TCampCityInfo = {
  name: 'Батуми',
  cityData: batumiCity,
  description:
    'Черноморский город с длинной набережной и субтропической зеленью. Здесь можно отдохнуть от гор, искупаться в море и проехать по приморским дорогам.',
  attractions: [
    attraction(
      'Батумский бульвар',
      'Длинная приморская набережная с парками, фонтанами и велодорожкой.',
      '/images/og/calendar.JPG'
    ),
    attraction('Старый Батуми', 'Колоритные кварталы с исторической архитектурой и кафе.'),
    attraction('Ботанический сад', 'Большой сад у моря с коллекцией растений разных климатических зон.'),
  ],
  photos: ['/images/og/calendar.JPG'],
};

const mestiaCityInfo: TCampCityInfo = {
  name: 'Местия',
  cityData: mestiaCity,
  description:
    'Столица Сванетии в окружении высоких гор и ледников. Дороги здесь сложнее, а виды — одни из самых выразительных на всём маршруте.',
  attractions: [
    attraction(
      'Сванские башни',
      'Каменные родовые башни — символ Местии и Верхней Сванетии.',
      '/images/og/Hurzuk.JPG'
    ),
    attraction('Ледник Чалаади', 'Маршрут к языку ледника с видом на заснеженные вершины.'),
    attraction('Ушгули', 'Высокогорное село в списке Всемирного наследия ЮНЕСКО.'),
  ],
  photos: ['/images/og/Hurzuk.JPG'],
};

const ushguliCityInfo: TCampCityInfo = {
  name: 'Ушгули',
  cityData: ushguliCity,
  description:
    'Высокогорное село у подножия Шхары, включённое в список Всемирного наследия ЮНЕСКО. Сюда ведёт самый высокий перевал сбора.',
  attractions: [
    attraction(
      'Башни Ушгули',
      'Каменные родовые башни — характерный силуэт Верхней Сванетии.',
      '/images/og/Hurzuk.JPG'
    ),
    attraction('Церковь Ламария', 'Средневековая церковь с фресками на окраине села.'),
  ],
  photos: ['/images/og/Hurzuk.JPG'],
};

const chalaadiCityInfo: TCampCityInfo = {
  name: 'Ледник Чалаади',
  cityData: chalaadiCity,
  description:
    'Ледник в долине рядом с Местией. К нему ведёт тропа через хвойный лес и каменные осыпи.',
  attractions: [
    attraction('Язык ледника', 'Нижняя часть ледника и смотровая площадка на ледниковую долину.'),
    attraction('Тропа к Чалаади', 'Пешеходный маршрут вдоль реки и хвойного леса.'),
  ],
  photos: ['/images/og/Hurzuk.JPG'],
};

const overnightOption = (
  id: number,
  type: TCampOvernightOptionType,
  title: string,
  extra: Partial<TCampOvernightOption> = {}
): TCampOvernightOption => ({
  _id: objectId(id),
  type,
  title,
  description: '',
  address: '',
  locationData: null,
  website: null,
  phone: null,
  bookingUrl: null,
  price: null,
  photos: [],
  amenities: [],
  isRecommended: false,
  ...extra,
});

const optionKavkaz = overnightOption(3001, 'hotel', 'Отель «Кавказ»', {
  description: 'Уютный курортный отель с завтраком и местом для хранения велосипедов.',
  address: 'Кисловодск, ул. Курортная, 10',
  locationData: { city: kislovodskCity, point: { lat: 43.9052, lon: 42.7168 } },
  price: 5200,
  amenities: ['завтрак', 'парковка', 'велогараж'],
  photos: ['/images/og/calendar.JPG'],
  isRecommended: true,
});

const optionGrandKislovodsk = overnightOption(3002, 'hotel', 'Гранд-Отель «Кисловодск»', {
  description: 'Большой отель рядом с курортным парком, подходит для комфортного восстановления.',
  address: 'Кисловодск, ул. Парковая, 5',
  locationData: { city: kislovodskCity, point: { lat: 43.9038, lon: 42.7142 } },
  price: 6400,
  amenities: ['завтрак', 'спа', 'парковка'],
});

const optionDolina = overnightOption(3003, 'hotel', 'Турбаза «Долина Нарзанов»', {
  description: 'Тихая база рядом с нарзанными источниками, есть общая кухня и место для велосипедов.',
  address: 'Долина Нарзанов, ущелье Хасаута',
  locationData: { city: dolinaNarzanovCity, point: { lat: 43.6667, lon: 42.7333 } },
  price: 3800,
  amenities: ['завтрак', 'душ', 'парковка'],
  photos: ['/images/og/Hurzuk.JPG'],
});

const optionKhasaut = overnightOption(3004, 'hotel', 'Гостевой дом «Хасаут»', {
  description: 'Небольшой гостевой дом с домашней кухней и видом на долину.',
  address: 'Долина Нарзанов, ул. Горная, 2',
  locationData: { city: dolinaNarzanovCity, point: { lat: 43.6681, lon: 42.735 } },
  price: 3200,
  amenities: ['ужин', 'душ'],
});

const optionCampKhasaut = overnightOption(3005, 'camping', 'Кемпинг у Хасаута', {
  description: 'Площадка для палаток у реки. Есть вода, душ и место для общего костра.',
  address: 'Долина Нарзанов, берег реки Хасаут',
  locationData: { city: dolinaNarzanovCity, point: { lat: 43.6652, lon: 42.7302 } },
  price: 1200,
  amenities: ['вода', 'душ', 'костровая зона'],
});

const optionDzhilyHotel = overnightOption(3006, 'hotel', 'Гостевой дом «У Эльбруса»', {
  description: 'Простой тёплый гостевой дом на высоте, с завтраком и видом на горы.',
  address: 'Джилы-Су, урочище Джилы-Су',
  locationData: { city: dzhilySuCity, point: { lat: 43.4363, lon: 42.5398 } },
  price: 3500,
  amenities: ['завтрак', 'душ', 'отопление'],
  photos: ['/images/og/Hurzuk.JPG'],
  isRecommended: true,
});

const optionDzhilyCamping = overnightOption(3007, 'camping', 'Палаточный лагерь у водопадов', {
  description:
    'Организованная площадка для палаток рядом с водопадами. Ночью прохладно, берите тёплый спальник.',
  locationData: { city: dzhilySuCity, point: { lat: 43.438, lon: 42.542 } },
  price: 900,
  amenities: ['вода', 'туалет', 'место для палаток'],
});

const optionEssentuki = overnightOption(3008, 'hotel', 'Санаторий «Кавказ»', {
  description: 'Спокойный санаторий в центре Ессентуков с завтраком и закрытой территорией.',
  address: 'Ессентуки, ул. Пятигорская, 4',
  locationData: { city: essentukiCity, point: { lat: 44.0446, lon: 42.8586 } },
  price: 4900,
  amenities: ['завтрак', 'парковка', 'велогараж'],
});

const optionPyatigorsk = overnightOption(3009, 'hotel', 'Отель «Машук»', {
  description: 'Отель с видом на гору Машук и удобной парковкой.',
  address: 'Пятигорск, ул. Минераловодская, 7',
  locationData: { city: pyatigorskCity, point: { lat: 44.0486, lon: 43.0594 } },
  price: 5600,
  amenities: ['завтрак', 'парковка'],
});

const optionMeadow = overnightOption(3010, 'point', 'Поляна у водопадов', {
  description:
    'Просто место на карте для самостоятельной ночёвки: ровная поляна у воды, без удобств и бронирования.',
  locationData: { city: dzhilySuCity, point: { lat: 43.4385, lon: 42.541 } },
  price: null,
  amenities: ['вода из ручья'],
});

const optionGudauri = overnightOption(3011, 'hotel', 'Отель «Гудаури Альпин»', {
  description: 'Отель с панорамными окнами, завтраком и тёплым велосипедным хранением.',
  address: 'Гудаури, Военно-Грузинская дорога, 12',
  locationData: { city: gudauriCity, point: { lat: 42.4746, lon: 44.4803 } },
  price: 6500,
  amenities: ['завтрак', 'парковка', 'велогараж'],
  photos: ['/images/og/Hurzuk.JPG'],
  isRecommended: true,
});

const optionGudauriCamping = overnightOption(3012, 'camping', 'Кемпинг у Гудаури', {
  description: 'Площадка для палаток с видом на горы, водой и общей зоной отдыха.',
  locationData: {
    city: gudauriCity,
    point: { lat: 42.4731, lon: 44.4778 },
  },
  price: 1500,
  amenities: ['вода', 'душ', 'место для палаток'],
});

const optionTbilisi = overnightOption(3013, 'hotel', 'Отель «Старый Тбилиси»', {
  description: 'Небольшой отель в центре, рядом с набережной и Старым городом.',
  address: 'Тбилиси, ул. Коте Абхази, 8',
  locationData: { city: tbilisiCity, point: { lat: 41.7151, lon: 44.8271 } },
  price: 5900,
  amenities: ['завтрак', 'парковка', 'велогараж'],
  photos: ['/images/og/calendar.JPG'],
  isRecommended: true,
});

const optionTbilisiGuesthouse = overnightOption(3014, 'hotel', 'Гостевой дом «Мтацминда»', {
  description: 'Тихий гостевой дом с террасой и домашними завтраками.',
  address: 'Тбилиси, ул. Цинамдзгвришвили, 15',
  locationData: { city: tbilisiCity, point: { lat: 41.7182, lon: 44.8298 } },
  price: 4300,
  amenities: ['завтрак', 'терраса'],
});

const optionBorjomi = overnightOption(3015, 'hotel', 'Отель «Боржоми Палас»', {
  description: 'Курортный отель рядом с парком, удобный для восстановления после горного этапа.',
  address: 'Боржоми, ул. 9 Апреля, 2',
  locationData: { city: borjomiCity, point: { lat: 41.8394, lon: 43.3908 } },
  price: 5800,
  amenities: ['завтрак', 'парковка', 'велогараж'],
});

const optionBatumi = overnightOption(3016, 'hotel', 'Отель «Батуми Бульвар»', {
  description: 'Отель у моря с завтраком, парковкой и быстрым выходом к набережной.',
  address: 'Батуми, ул. Руставели, 18',
  locationData: { city: batumiCity, point: { lat: 41.6168, lon: 41.6367 } },
  price: 6200,
  amenities: ['завтрак', 'парковка', 'велогараж'],
  photos: ['/images/og/calendar.JPG'],
});

const optionMestia = overnightOption(3017, 'hotel', 'Гостевой дом «Сванская башня»', {
  description: 'Семейный гостевой дом с горячим душем, завтраком и видом на сванские башни.',
  address: 'Местия, ул. Ленина, 24',
  locationData: { city: mestiaCity, point: { lat: 43.0444, lon: 42.7274 } },
  price: 4800,
  amenities: ['завтрак', 'душ', 'отопление'],
  photos: ['/images/og/Hurzuk.JPG'],
  isRecommended: true,
});

const optionMestiaCamping = overnightOption(3018, 'camping', 'Кемпинг в Местии', {
  description: 'Палаточная площадка на окраине города с водой и местом для костра.',
  locationData: { city: mestiaCity, point: { lat: 43.0412, lon: 42.724 } },
  price: 1400,
  amenities: ['вода', 'туалет', 'костровая зона'],
});

const overnight = (
  description: string,
  options: TCampOvernightOption[]
): TCampOvernight => ({ description, options });

const defaultCampTrack = (dayNumber: number): TCampTrack => ({
  _id: objectId(9000 + dayNumber),
  title: 'Основной заезд',
  description: '',
  trackGPX: '/mock/tracks/course-382108862.gpx',
});

const hardLightCampTracks = (idStart: number): TCampTrack[] => [
  {
    _id: objectId(idStart),
    title: 'Хард',
    description: 'Полный горный круг по заезду «Марафон Бермамыт 2025».',
    trackGPX: '/mock/tracks/course-382108862.gpx',
  },
  {
    _id: objectId(idStart + 1),
    title: 'Лайт',
    description: 'Сокращённый вариант с разворотом на смотровой точке.',
    trackGPX: '/mock/tracks/course-382108862-light.gpx',
  },
];

const programDay = (
  dayNumber: number,
  dateValue: string,
  title: string,
  description: string,
  distance: number,
  ascent: number,
  cityInfo: TCampCityInfo | TCampCityInfo[],
  overnightValue: TCampOvernight | null,
  tracks?: TCampTrack[]
): TCampProgramDay => ({
  dayNumber,
  date: date(dateValue),
  title,
  description,
  culturalProgram: '',
  distance,
  ascent,
  distanceManual: true,
  ascentManual: true,
  trail: null,
  trackGPX: '/mock/tracks/course-382108862.gpx',
  tracks: tracks ?? [defaultCampTrack(dayNumber)],
  overnight: overnightValue,
  cityInfo: Array.isArray(cityInfo) ? cityInfo : [cityInfo],
});

const legalDocuments: TCampLegalDocument[] = [
  {
    _id: objectId(4001),
    type: 'offer',
    title: 'Договор-оферта',
    url: '/legal/offer',
    description: 'Условия участия в велосипедном сборе.',
    version: '2026-12-01',
    isRequired: true,
  },
  {
    _id: objectId(4002),
    type: 'rules',
    title: 'Правила пребывания на сборе',
    url: '/legal/terms-of-use',
    description: 'Правила безопасности и поведения участников.',
    version: '2026-12-01',
    isRequired: true,
  },
  {
    _id: objectId(4003),
    type: 'consent',
    title: 'Согласие на обработку персональных данных',
    url: '/legal/privacy-policy',
    description: 'Порядок обработки персональных данных.',
    version: '2026-12-01',
    isRequired: true,
  },
];

const campBase = {
  author: objectId(5001),
  organizer: objectId(5002),
  organizerName: 'Bike-Caucasus',
  organizerUrlSlug: 'bike-caucasus',
  organizerContact,
  trainers: [objectId(7001), objectId(7002)],
  trainerContacts,
  transfers: [objectId(8001), objectId(8002)],
  manualTransfers: [manualTransfer],
  transferContacts,
  status: 'published' as const,
  isCommercial: false,
  legalDocuments,
  registrationEnabled: true,
  publishedAt: date('2026-12-15T10:00:00+03:00'),
  createdAt: date('2026-12-01T10:00:00+03:00'),
  updatedAt: date('2026-12-20T10:00:00+03:00'),
};

export const mockCamps: TCampMock[] = [
  {
    ...campBase,
    _id: objectId(6002),
    name: 'Кисловодск: весенний шоссейный сбор',
    urlSlug: 'kislovodsk-spring-road-2027',
    shortDescription:
      'Три дня шоссейных тренировок на фоне Кавказских Минеральных Вод: мягкий вход, работа над темпом и восстановительные прогулки.',
    description:
      'Весенний сбор для тех, кто хочет встретить сезон в седле и без спешки познакомиться с дорогами вокруг Кисловодска.\n\nКаждый день включает тренировку, разбор маршрута и свободное время на восстановление. Темп подбирается по уровню группы, а сопровождающий автомобиль помогает с водой и питанием.',
    startDate: date('2027-04-16T09:00:00+03:00'),
    endDate: date('2027-04-18T18:00:00+03:00'),
    registrationDeadline: date('2027-04-01T23:59:00+03:00'),
    requiresApproval: false,
    maxParticipants: 14,
    minParticipants: 6,
    price: 24000,
    prepayment: 6000,
    priceIncludes: ['проживание 2 ночи', 'завтраки', 'работа гида-тренера', 'техническая поддержка'],
    priceExcludes: ['дорогу до Кисловодска', 'обеды и ужины', 'личную страховку'],
    location: 'Ставропольский край · Кисловодск',
    locationData: {
      city: kislovodskCity,
      point: { lat: 43.9052, lon: 42.7168 },
      precision: 'city',
    },
    meetingPlace: 'Кисловодск, ж/д вокзал, 08:30',
    meetingPlaceData: null,
    bikeType: 'road',
    difficultyLevel: 'Средний',
    posterUrl: '/images/og/main.jpg',
    gallery: ['/images/og/main.jpg', '/images/og/calendar.JPG'],
    tags: ['Шоссе', 'КМВ', '3 дня'],
    program: [
      programDay(
        1,
        '2027-04-16T09:30:00+03:00',
        'Знакомство с Кисловодском',
        'Спокойный разминочный выезд по курортным улицам и предгорьям. После обеда — короткая прогулка по парку.',
        58,
        720,
        kislovodskCityInfo,
        overnight('Ночёвка в Кисловодске, два варианта отеля на выбор.', [
          optionKavkaz,
          optionGrandKislovodsk,
        ])
      ),
      programDay(
        2,
        '2027-04-17T09:00:00+03:00',
        'Темповая работа в предгорьях',
        'Основной тренировочный день: ровный темп, работа в группе и подъём к смотровой площадке.',
        92,
        1250,
        kislovodskCityInfo,
        overnight('Возвращаемся в Кисловодск. Размещение в отеле, вечер свободный.', [
          optionKavkaz,
          optionGrandKislovodsk,
        ])
      ),
      programDay(
        3,
        '2027-04-18T09:30:00+03:00',
        'Круговая тренировка и завершение сбора',
        'Заключительный выезд с короткими ускорениями и видовой остановкой. После обеда — обсуждение планов и разъезд.',
        47,
        540,
        kislovodskCityInfo,
        null
      ),
    ],
  },
  {
    ...campBase,
    _id: objectId(6001),
    name: 'Джилы-Су: гравийный лагерь у Эльбруса',
    urlSlug: 'dzhily-su-gravel-2027',
    shortDescription:
      'Четыре дня на гравийных дорогах Приэльбрусья: Долина Нарзанов, водопады Султан, виды на Эльбрус и ночёвки в горах.',
    description:
      'Многодневный гравийный сбор для тех, кто хочет совместить насыщенную езду с путешествием по Кавказу.\n\nМаршрут построен так, чтобы постепенно набирать высоту и акклиматизироваться. Нас ждут горные долины, водопады, панорамы Эльбруса и три разных места ночёвки — от гостевых домов до кемпинга.',
    startDate: date('2027-05-29T09:00:00+03:00'),
    endDate: date('2027-06-01T18:00:00+03:00'),
    registrationDeadline: date('2027-05-15T23:59:00+03:00'),
    requiresApproval: true,
    maxParticipants: 12,
    minParticipants: 6,
    price: 46000,
    prepayment: 12000,
    priceIncludes: [
      'проживание 3 ночи',
      'завтраки и два ужина',
      'работа гидов',
      'перевозка багажа',
      'техническая поддержка',
    ],
    priceExcludes: ['дорогу до старта', 'питание в кафе', 'личную страховку'],
    location: 'Кабардино-Балкария · Долина Нарзанов — Джилы-Су',
    locationData: {
      city: dolinaNarzanovCity,
      point: { lat: 43.6667, lon: 42.7333 },
      precision: 'city',
    },
    meetingPlace: 'Кисловодск, ж/д вокзал, 07:30',
    meetingPlaceData: null,
    bikeType: 'gravel',
    difficultyLevel: 'Средний',
    posterUrl: '/images/og/Hurzuk.JPG',
    gallery: ['/images/og/Hurzuk.JPG', '/images/og/main.jpg', '/images/og/calendar.JPG'],
    tags: ['Гравий', 'Горы', '4 дня'],
    program: [
      programDay(
        1,
        '2027-05-29T09:30:00+03:00',
        'Кисловодск → Долина Нарзанов',
        'Плавный подъём по южным предгорьям и первый вид на Эльбрус. Под вечер заезжаем в Долину Нарзанов.',
        82,
        1250,
        dolinaNarzanovCityInfo,
        overnight('Выбор между гостевой турбазой, гостевым домом и кемпингом у реки.', [
          optionDolina,
          optionKhasaut,
          optionCampKhasaut,
        ])
      ),
      programDay(
        2,
        '2027-05-30T08:30:00+03:00',
        'Долина Нарзанов → Джилы-Су',
        'Главный горный день: поднимаемся выше и проезжаем вдоль ущелья к водопадам. Возможны остановки для фото и отдыха.',
        76,
        1900,
        dzhilySuCityInfo,
        overnight('Ночёвка в горах: гостевой дом или палаточный лагерь рядом с водопадами.', [
          optionDzhilyHotel,
          optionDzhilyCamping,
          optionMeadow,
        ])
      ),
      programDay(
        3,
        '2027-05-31T09:00:00+03:00',
        'Джилы-Су → Кисловодск',
        'Длинный спуск и обратная дорога через предгорья. Вечером возвращаемся в город и отдыхаем.',
        112,
        950,
        kislovodskCityInfo,
        overnight('Размещение в Кисловодске на заключительную ночь.', [
          optionKavkaz,
          optionGrandKislovodsk,
        ])
      ),
      programDay(
        4,
        '2027-06-01T09:30:00+03:00',
        'Заключительный выезд и разъезд',
        'Лёгкая круговая тренировка по окрестностям Кисловодска и подведение итогов. После обеда участники отправляются домой.',
        35,
        300,
        kislovodskCityInfo,
        null
      ),
    ],
  },
  {
    ...campBase,
    _id: objectId(6003),
    name: 'Три курорта КМВ: Кисловодск — Ессентуки — Пятигорск',
    urlSlug: 'kmv-three-resorts-2027',
    shortDescription:
      'Лёгкий трёхдневный сбор по трём курортным городам: городские дороги, парки, смотровые площадки и неспешные велопрогулки.',
    description:
      'Спокойный сбор для тех, кто любит сочетать велосипед с прогулками и знакомством с новыми местами.\n\nЗа три дня мы проедем по трём курортным городам Кавказских Минеральных Вод, поднимемся на смотровые площадки и успеем рассмотреть главные достопримечательности. Маршрут подходит для уверенных велосипедистов с базовым опытом.',
    startDate: date('2027-06-12T09:00:00+03:00'),
    endDate: date('2027-06-14T18:00:00+03:00'),
    registrationDeadline: date('2027-06-01T23:59:00+03:00'),
    requiresApproval: false,
    maxParticipants: 10,
    minParticipants: 5,
    price: 32000,
    prepayment: 8000,
    priceIncludes: ['проживание 2 ночи', 'завтраки', 'работа гида', 'перевозка багажа'],
    priceExcludes: ['дорогу до старта', 'обеды и ужины', 'личную страховку'],
    location: 'Ставропольский край · Кисловодск — Ессентуки — Пятигорск',
    locationData: {
      city: kislovodskCity,
      point: { lat: 43.9052, lon: 42.7168 },
      precision: 'city',
    },
    meetingPlace: 'Кисловодск, ж/д вокзал, 08:30',
    meetingPlaceData: null,
    bikeType: 'gravel',
    difficultyLevel: 'Лёгкий',
    posterUrl: '/images/og/calendar.JPG',
    gallery: ['/images/og/calendar.JPG', '/images/og/main.jpg'],
    tags: ['КМВ', 'Города', '3 дня'],
    program: [
      programDay(
        1,
        '2027-06-12T09:30:00+03:00',
        'Кисловодск → Ессентуки',
        'Спокойный переезд между курортами, прогулка по парку и знакомство с городом.',
        53,
        480,
        essentukiCityInfo,
        overnight('Размещение в санатории в центре Ессентуков.', [optionEssentuki])
      ),
      programDay(
        2,
        '2027-06-13T09:30:00+03:00',
        'Ессентуки → Пятигорск',
        'Дорога к Машуку, подъём к смотровой площадке и свободное время в городе.',
        68,
        760,
        pyatigorskCityInfo,
        overnight('Ночёвка в Пятигорске с видом на Машук.', [optionPyatigorsk])
      ),
      programDay(
        3,
        '2027-06-14T09:30:00+03:00',
        'Пятигорск → Кисловодск',
        'Заключительная велопрогулка по предгорьям и возвращение в Кисловодск.',
        79,
        650,
        kislovodskCityInfo,
        null
      ),
    ],
  },
  {
    ...campBase,
    _id: objectId(6004),
    name: 'Грузия: Тбилиси — Гудаури — Боржоми — Батуми — Местия',
    urlSlug: 'georgia-gravel-14-days-2027',
    shortDescription:
      'Две недели через Грузию: Тбилиси, Гудаури, Боржоми, Батуми и Местия. Горные перевалы, побережье, Сванетия и время на знакомство с городами.',
    description:
      'Большое велопутешествие по Грузии: за 14 дней мы проедем от столицы через Большой Кавказ к Чёрному морю и вернёмся в Сванетию.\n\nВ программе — горные подъёмы и спуски, курортные города, морские набережные, сванские башни и ледник Чалаади. Часть переездов между регионами проходит на трансфере, поэтому маршрут подойдёт не только гонщикам, но и тем, кто хочет увидеть страну без гонки за секундами.',
    startDate: date('2026-12-20T10:00:00+04:00'),
    endDate: date('2027-01-02T18:00:00+04:00'),
    registrationDeadline: date('2026-12-19T23:59:00+04:00'),
    requiresApproval: true,
    maxParticipants: 12,
    minParticipants: 6,
    price: 148000,
    prepayment: 30000,
    priceIncludes: [
      'проживание 13 ночей',
      'завтраки',
      'трансферы между городами',
      'работа гидов',
      'перевозка багажа',
      'техническая поддержка',
    ],
    priceExcludes: ['авиабилеты', 'обеды и ужины', 'личную страховку', 'личные расходы'],
    location: 'Грузия · Тбилиси — Гудаури — Боржоми — Батуми — Местия',
    locationData: {
      city: tbilisiCity,
      point: { lat: 41.7151, lon: 44.8271 },
      precision: 'city',
    },
    meetingPlace: 'Тбилиси, аэропорт, 12:00',
    meetingPlaceData: null,
    bikeType: 'gravel',
    difficultyLevel: 'Сложный',
    posterUrl: '/images/og/Hurzuk.JPG',
    gallery: ['/images/og/Hurzuk.JPG', '/images/og/main.jpg', '/images/og/calendar.JPG'],
    tags: ['Грузия', 'Горы и море', '14 дней'],
    program: [
      programDay(
        1,
        '2026-12-20T10:30:00+04:00',
        'Прибытие в Тбилиси',
        'Встреча в аэропорту, заселение и спокойный вечерний выезд по набережной и Старому городу.',
        32,
        350,
        tbilisiCityInfo,
        overnight('Первая ночь в Тбилиси: два варианта отеля в центре.', [
          optionTbilisi,
          optionTbilisiGuesthouse,
        ])
      ),
      programDay(
        2,
        '2026-12-21T09:30:00+04:00',
        'Тбилиси: городской разминочный круг',
        'Знакомимся с городом на велосипеде: парки, мосты и смотровые площадки. После обеда — свободное время.',
        58,
        650,
        tbilisiCityInfo,
        overnight('Ночёвка в Тбилиси. Вечер свободный.', [
          optionTbilisi,
          optionTbilisiGuesthouse,
        ])
      ),
      programDay(
        3,
        '2026-12-22T09:00:00+04:00',
        'Тбилиси → Гудаури',
        'Большой подъём по Военно-Грузинской дороге: Мцхета, Ананури и горные панорамы. Часть пути проходим на трансфере.',
        128,
        2500,
        gudauriCityInfo,
        overnight('Ночёвка в Гудаури — в отеле или кемпинге с видом на горы.', [
          optionGudauri,
          optionGudauriCamping,
        ])
      ),
      programDay(
        4,
        '2026-12-23T09:30:00+04:00',
        'Гудаури: горное кольцо',
        'Радиальный день с подъёмами к смотровым площадкам и спусками по горным дорогам.',
        74,
        1600,
        gudauriCityInfo,
        overnight('Возвращаемся на ту же базу в Гудаури.', [
          optionGudauri,
          optionGudauriCamping,
        ]),
        hardLightCampTracks(9401)
      ),
      programDay(
        5,
        '2026-12-24T08:30:00+04:00',
        'Гудаури → Боржоми',
        'Переезд в Боржомское ущелье с велосипедным отрезком по живописной дороге вдоль реки.',
        96,
        1200,
        borjomiCityInfo,
        overnight('Ночёвка в Боржоми у курортного парка.', [optionBorjomi])
      ),
      programDay(
        6,
        '2026-12-25T09:30:00+04:00',
        'Боржоми: зелёное ущелье',
        'Лёгкий день по дорогам вокруг Боржоми, с остановкой у минеральных источников и прогулкой по парку.',
        56,
        900,
        borjomiCityInfo,
        overnight('Вторая ночь в Боржоми.', [optionBorjomi])
      ),
      programDay(
        7,
        '2026-12-26T08:30:00+04:00',
        'Боржоми → Батуми',
        'Дорога из гор к морю: плавный набор высоты, зелёные холмы и первое появление Чёрного моря.',
        112,
        1250,
        batumiCityInfo,
        overnight('Ночёвка в Батуми у моря.', [optionBatumi])
      ),
      programDay(
        8,
        '2026-12-27T09:30:00+04:00',
        'Батуми: море и набережная',
        'Спокойный приморский день: бульвар, старый город и ботанический сад. Вечером — море и свободное время.',
        48,
        420,
        batumiCityInfo,
        overnight('Вторая ночь в Батуми.', [optionBatumi]),
        hardLightCampTracks(9403)
      ),
      programDay(
        9,
        '2026-12-28T08:00:00+04:00',
        'Батуми → Местия',
        'Переезд в Сванетию. По пути — долины и горные деревни; велосипедная часть проходит по ущелью.',
        84,
        2100,
        mestiaCityInfo,
        overnight('Ночёвка в Местии: гостевой дом или кемпинг.', [
          optionMestia,
          optionMestiaCamping,
        ])
      ),
      programDay(
        10,
        '2026-12-29T09:30:00+04:00',
        'Местия: сванские башни',
        'Небольшой круг по окрестностям Местии с видами на Сванский хребет и старые каменные башни.',
        42,
        800,
        mestiaCityInfo,
        overnight('Ночёвка в Местии.', [optionMestia, optionMestiaCamping])
      ),
      programDay(
        11,
        '2026-12-30T09:00:00+04:00',
        'Местия → Ушгули',
        'Самый высокогорный день сбора: дорога к селу Ушгули и обратно. Возможен трансфер на сложном участке.',
        78,
        1800,
        [mestiaCityInfo, ushguliCityInfo],
        overnight('Возвращаемся в Местию на ночёвку.', [optionMestia, optionMestiaCamping])
      ),
      programDay(
        12,
        '2026-12-31T09:30:00+04:00',
        'Местия: ледник Чалаади',
        'Пешая прогулка к леднику и короткий велосипедный выезд по долине. Вечером — отдых и сборы.',
        38,
        1150,
        [mestiaCityInfo, chalaadiCityInfo],
        overnight('Последняя ночь в горах Сванетии.', [optionMestia, optionMestiaCamping])
      ),
      programDay(
        13,
        '2027-01-01T08:30:00+04:00',
        'Местия → Тбилиси',
        'Возвращаемся в столицу. После переезда — короткая вечерняя велопрогулка и ужин в городе.',
        24,
        260,
        tbilisiCityInfo,
        overnight('Ночёвка в Тбилиси перед заключительным днём.', [
          optionTbilisi,
          optionTbilisiGuesthouse,
        ])
      ),
      programDay(
        14,
        '2027-01-02T09:30:00+04:00',
        'Тбилиси: финальный круг и разъезд',
        'Прощальная велопрогулка по любимым местам города, обед и трансфер в аэропорт.',
        28,
        300,
        tbilisiCityInfo,
        null
      ),
    ],
  },
];
