# PROJECT.md — Bike-Caucasus v3

Инженерная карта проекта для разработчиков и AI-агентов. Описывает архитектуру, модель данных,
маршруты, соглашения и известные риски. Актуально на **16.12.2026** (по коду и lock-файлу).

Связанные документы:

- [AGENTS.md](AGENTS.md) — правила работы для AI-агентов, команды и чек-листы.
- [src/lib/auth.ts](src/lib/auth.ts) — конфигурация Better Auth (провайдеры, email, hooks).
- [src/documents/roles.md](src/documents/roles.md) — логика ролей и разрешений.
- [src/documents/categories.md](src/documents/categories.md) — возрастные и спецкатегории.
- [src/documents/championship/main.md](src/documents/championship/main.md) — устройство чемпионата.
- `tasks/tasks-3.81.md` — активный журнал (новый список коммитов и перенесённые примечания);
  `tasks/tasks-3.58.md` — архив коммитов до v3.80.10; `tasks/tasks.md` — архив до v3.57.18.

---

## 1. Что это

Сайт [bike-caucasus.ru](https://bike-caucasus.ru) — платформа для велоспорта на Кавказе:
календарь соревнований, чемпионаты/этапы/серии/туры, регистрация участников, финишные
протоколы, генеральная классификация, очковые таблицы, дистанции с GPX-треками, маршруты,
новости, комментарии, погода, вебкамеры, платные слоты и платёжные сервисы, модерация и
администрирование (пользователи, роли, разрешения, логи).

Третья версия сайта: Next.js App Router + TypeScript + MongoDB (Mongoose) + Better Auth.

---

## 2. Стек и версии

Версии — из `package-lock.json` (npm, lockfileVersion 3).

| Слой | Технология | Версия |
| --- | --- | --- |
| Фреймворк | Next.js (App Router, Turbopack) | 16.5.2 |
| UI | React / React DOM | 19.3.1 |
| Язык | TypeScript | 5.8.3 |
| Линт | ESLint 9 (flat config) + eslint-config-next | 9.39.2 |
| Аутентификация | Better Auth | 1.7.30 |
| БД | MongoDB + Mongoose | 8.24.10 |
| Таблицы | @tanstack/react-table | 8.21.3 |
| Формы | react-hook-form | 7.60.0 |
| Состояние | zustand | 4.5.7 |
| Файлы | @aws-sdk/client-s3 | 3.1170.0 |
| Почта | nodemailer | 10.6.1 |
| Пароли | bcryptjs | 3.0.3 |
| Платежи | @a2seven/yoo-checkout | 1.1.4 |

Также: Leaflet/react-leaflet (+ @turf/turf), Chart.js, jsPDF + jspdf-autotable, slate-react,
luxon, axios, sharp, xml2js, slugify, uuid, sonner, classnames, react-tooltip, react-share,
react-icons, emoji-picker-react.

---

## 3. Запуск и окружение

Менеджер пакетов — **npm** (`package-lock.json`). yarn/pnpm не используются.

### 3.1 Скрипты (`package.json`)

| Команда | Что делает |
| --- | --- |
| `npm ci` | установка зависимостей строго по lock-файлу |
| `npm run dev` | `start http://localhost:3000 & next dev` — **Windows-ориентировано**; в Linux/macOS/CI запускайте `npx next dev` |
| `npm run build` | `next build` |
| `npm run start` | `next start` |
| `npm run start8055` | `next start -p 8055` (порт VPS) |
| `npm run lint` / `lint:fix` | ESLint |
| `npx tsc --noEmit` | проверка типов (отдельного скрипта нет) |
| тесты | **не настроены** (ни фреймворка, ни скрипта) |

### 3.2 Переменные окружения

Файла `.env.example` в репозитории нет; значения берутся из окружения сервера. Список собран по
коду.

| Переменная | Где читается | Назначение |
| --- | --- | --- |
| `MONGODB` | `src/database/mongodb/mongoose.ts` | строка подключения к MongoDB. Нужна и при `next build` (см. §10) |
| `NEXT_PUBLIC_SERVER_FRONT` | `meta/*`, `sitemap.ts`, `robots.ts`, письма, ссылки | канонический URL сайта (fallback — `https://bike-caucasus.ru`) |
| `BETTER_AUTH_URL` (fallback `NEXTAUTH_URL`), `BETTER_AUTH_SECRET` (fallback `NEXTAUTH_SECRET`) | `src/lib/auth.ts` | базовый URL и секрет подписи сессий Better Auth |
| `YANDEX_CLIENT_ID`, `YANDEX_CLIENT_SECRET` | `src/app/api/auth/[...nextauth]/auth-options.ts` | вход через Yandex ID |
| `YANDEX_SUGGEST_API_KEY` | `src/services/City.ts` | подсказки населённых пунктов (Yandex Geosuggest API) |
| `YANDEX_GEOCODER_API_KEY` | `src/services/City.ts` | координаты и административные данные выбранного города (Yandex Geocoder API) |
| `YANDEX_API_REFERER` (необязательно) | `src/services/City.ts` | разрешённый домен для HTTP Referer при серверных запросах к Yandex; fallback — `NEXT_PUBLIC_SERVER_FRONT` |
| `VK_CLIENT_ID`, `VK_CLIENT_SECRET` | там же | вход через VK ID |
| `VK_AWS_CLOUD_ACCESS_ID`, `VK_AWS_CLOUD_SECRET_ID`, `VK_AWS_REGION`, `VK_AWS_ENDPOINT`, `VK_AWS_BUCKET_NAME`, `VK_AWS_ENDPOINT_DOMAIN` | `src/configs/environment.ts` | S3-совместимое хранилище VK Cloud |
| `FILE_UPLOAD_SECRET` (необязательно; поддерживаются прежние `IMAGE_UPLOAD_SECRET`/`TRAIL_IMAGE_UPLOAD_SECRET`) | `src/services/FileUpload.ts` | секрет подписи upload-ticket файлов; fallback — `BETTER_AUTH_SECRET`/`NEXTAUTH_SECRET` |
| `YOO_SHOP_ID`, `YOO_SECRET_KEY` | `src/configs/environment.ts` | YooKassa |
| `MAIL_USER`, `MAIL_PASS`, `MAIL_HOST`, `MAIL_PORT`, `MAIL_SECURE` | `src/services/mail/nodemailer.ts` | SMTP (`MAIL_SECURE` — строка `true`/`false`) |
| `API_KEY_OPENWEATHERMAP`, `PROXY` | `src/services/Weather.ts` | погода (API-ключ и прокси для запросов) |
| `NODE_ENV`, `PORT` | runtime | режим и порт |

### 3.3 Деплой

- VPS, каталог `/home/www/bikecaucasus`, pm2 (`ecosystem.config.js`): `next start -p 8055`,
  fork, 1 инстанс, рестарт при 512 МБ, логи в `/root/.pm2/logs/`.
- Из `tasks/tasks-3.81.md`: правки `args/script/cwd` применяются через
  `pm2 delete bikecaucasus && pm2 start ecosystem.config.js`; правки `env` — через
  `pm2 restart ecosystem.config.js --update-env`; после пересоздания — `pm2 save`.
  `cwd` должен быть абсолютным.
- `next.config.mjs` подключает `experimental.serverActions.bodySizeLimit: '50mb'` и
  `proxyClientMaxBodySize: '50mb'`; список разрешённых хостов для `next/image` (VK Cloud,
  аватары Yandex/Google/VK, вебкамеры МГУ, openweathermap).

---

## 4. Архитектура

### 4.1 Слои и поток данных

```
app/**/page.tsx (Server Component, по умолчанию)
   └─ actions/*.ts ('use server')                    ← 20 модулей
         └─ services/*.ts (классы, бизнес-логика)    ← ~30 сервисов
               └─ database/mongodb/Models/*.ts      ← 27 моделей Mongoose
                     └─ MongoDB
   ← ServerResponse<T> { data, ok, message, statusCode? }
   ← dto/*.ts — преобразование документа БД в DTO
   ← components/** — серверные и клиентские компоненты

Client Component ('use client', ~200 файлов)
   └─ react-hook-form / controlled inputs → FormData (libs/utils/serialization/*)
         └─ server action → service → Mongo
               └─ revalidatePath(...) + sonner toast + router.refresh()/push()
```

Правила, которые реально соблюдаются в коде:

- Страницы — серверные; `'use client'` ставится на листья (формы, таблицы, меню, интерактив).
- Чтение данных для страниц идёт через серверные экшены (`src/actions/*`), иногда напрямую через
  сервис (`sitemap.ts`, layout/SEO-хелперы).
- Мутации: клиент собирает `FormData` или объект, вызывает экшен; экшен проверяет сессию/права,
  зовёт сервис, делает `revalidatePath`.
- Сервисы возвращают `ServerResponse<T>` и не бросают исключения наружу: catch → `errorLogger` →
  `handlerErrorDB`.
- В `src/app/api/**` — 6 route handlers: Better Auth `/api/auth/[...all]` (`GET`/`POST`), регистрация,
  подтверждение email, сброс/проверка/установка пароля и webhook YooKassa (все — `POST`).
- Типы с префиксом `T…`; DTO — `T…Dto` в `src/types/dto.types.ts`, функции-DTO — `src/dto/*.ts`.

### 4.2 Обработка ошибок

| Механизм | Файл | Поведение |
| --- | --- | --- |
| `errorLogger(error, debugMeta?)` | `src/errors/error.ts` | dev — `console.error`; prod — проверка `ignore-list`, запись в `LogsError`; для неклассифицированных серверных ошибок важность `critical` |
| `logAuthError(params)` | `src/services/auth-error-logger.ts` | запись ошибок входа, OAuth, регистрации и смены пароля в `LogsError` с `category: 'auth'` |
| `parseError` | `src/errors/parse.ts` | нормализация error в `LogsError`: `type`, `message`, `stack`, `cause`, `statusCode`, `code`, `severity` |
| `getErrorSeverity` | `src/errors/severity.ts` | классификация важности: инфраструктура и 5xx — `critical`, сбои OAuth/регистрации/пароля — `major`, ошибки ввода и входа — `minor` |
| `handlerErrorDB` | `src/services/mongodb/error.ts` | `ServerResponse` с сообщением; сохраняет `statusCode` у `ErrorCustom` |
| `ErrorCustom` | `src/services/Error.ts` | ошибка с HTTP-статусом |
| `errorHandlerClient` | `src/actions/error-handler.ts` | серверный экшен логирования ошибок клиента (dev — консоль, prod — БД) |
| `errorRouteHandler` | `src/errors/error-controler.ts` | ответ 500 для route handlers |
| `handleServerResponse` | `src/libs/utils/handleServerResponse.tsx` | рендер `ServerErrorMessage` вместо данных при `ok:false` |
| `handlerResponse` | `src/libs/utils/response.ts` | toast успеха/ошибки (sonner) |
| `ServerErrorMessage` | `src/components/ServerErrorMessage` | UI-сообщение об ошибке |

### 4.3 Аутентификация

Аутентификация переведена на **Better Auth** (`better-auth@1.7.30`,
`@better-auth/mongo-adapter`). Старый `next-auth` удалён.

Конфигурация — `src/lib/auth.ts` (ленивая инициализация `getAuth()` после `connectToMongo()`):

- **Коллекции Better Auth:** `authuser`, `authaccount`, `authsession`, `authverification`
  (отдельно от прикладных `users`/`roles`).
- **Провайдеры:** email + username (плагин `username`, логин по username), **VK ID**
  (`socialProviders.vk`), **Яндекс** (`genericOAuth` + helper `yandex`). Google — нет.
- **Способы входа:** к одному аккаунту Better Auth можно явно привязать несколько способов:
  логин/пароль, VK ID и Яндекс ID. Неявная привязка по совпадению email отключена
  (`disableImplicitLinking`): если способ ещё не привязан, вход через него не создаёт
  дубликат и возвращает предупреждение со ссылкой на настройки. В `/account/details`
  отображаются привязанные способы (`listUserAccounts`); через `linkSocial` привязываются
  VK/Яндекс с тем же email, через `unlinkAccount` способ отвязывается (кроме последнего),
  через `setPassword` добавляется вход по логину и паролю. Серверная логика —
  `AuthAccountService`, UI — `AccountAuthMethods`.
- **Регистрация через OAuth:** для VK ID и Яндекс ID включён `disableImplicitSignUp`.
  Если аккаунта ещё нет, после возврата от провайдера показывается предупреждение
  в оформлении страницы «Регистрация на Bike-Caucasus»: отдельная кнопка «Регистрация»
  отправляет `requestSignUp: true` и только она создаёт новую учётную запись. Существующий
  аккаунт с тем же email автоматически не привязывается. На странице также выводятся
  соглашение, политика конфиденциальности и актуальное предупреждение о способах входа.
- **Удаление учётной записи:** администратор удаляет профиль в `/admin/users/[id]` после
  предварительной проверки связей; пользователь может удалить собственный профиль в
  `/account/details` после проверки последствий и подтверждения вводом своего логина
  (двойная защита; логин повторно проверяется на сервере). `UserDeletionService` удаляет
  `authuser`/`authaccount`/`authsession` и связанные токены, отзывает лайки и права
  модератора, обезличивает снапшоты `ResultRace.profile`/`GeneralClassification.profile` и
  заменяет профиль заглушкой «Удалённый пользователь». Запись `users` не удаляется физически:
  сохраняются `_id`, публичный `id`, `isDeleted/deletedAt/deletedBy` для целостности истории;
  публикации, результаты, регистрации, платежи и аудит остаются. Администратор не может
  удалить себя через админский сценарий; последнего администратора нельзя удалить ни через
  админку, ни самостоятельно. После самостоятельного удаления сессионные cookie очищаются.
  Миграция БД не требуется — новые поля необязательны.
- **Username OAuth-аккаунтов:** OAuth-провайдеры не передают username, поэтому при создании
  аккаунта он генерируется из email (латинские буквы, цифры, `.` и `_`, 5–15 символов) с
  проверкой уникальности и сохраняется в `authuser.username`/`displayUsername` и
  `User.credentials.username`. Для уже созданных OAuth-аккаунтов без username он создаётся
  при открытии `/account/details`; логин отображается в блоке «Логин и пароль».
  Массово заполнить пропущенные username и синхронизировать их с `User` можно командой
  `npm run backfill:usernames` (скрипт идемпотентен и проверяет уникальность).
- **Письма о способах входа:** после OAuth-регистрации, привязки или отвязки сервиса
  (`oauthRegistration`, `authAccountLinked`, `authAccountUnlinked`) на основной email
  аккаунта отправляется уведомление через `mailService`; шаблон — `authSecurity`.
  Письма на служебные адреса `*.invalid` не отправляются. Ошибки почты логируются,
  но не отменяют уже выполненное действие со способом входа.
- **Пароли:** кастомные `hash`/`verify` — bcryptjs; поддержка bcrypt-хешей существующих
  пользователей (перенесённых `scripts/migrate-better-auth.ts`) и scrypt-хешей Better Auth.
- **Подтверждение email:** `emailVerification` с токеном-ссылкой; письмо отправляется через
  `mailService` (`registration`). Вход по паролю не блокируется подтверждением
  (`requireEmailVerification: false`), как и раньше на сайте.
- **Сброс пароля:** `emailAndPassword.sendResetPassword` → письмо `resetPassword`;
  страница смены пароля `/auth/create-new-password/[token]` (`auth.api.resetPassword`).
- **Сессия:** cookie Better Auth (`better-auth.session_token`), в БД — `authsession`.
  Плагин `customSession` обогащает сессию данными прикладного `User`:
  `appId` (публичный числовой id), `idDB` (Mongo `_id`), `role {name, description, permissions}`.
  `getAppSession(headers)` (`src/lib/auth.ts`) и `getServerSession()` (`src/lib/auth-session.ts`)
  возвращают прежний формат `{ user: { id, idDB, role, image, provider, authUserId } }`.
- **Модель пользователей:** при создании пользователя Better Auth создаётся/связывается запись в
  коллекции `users` (`User`, public id из `Counter`, роль `user`, `authUserId = authUser.id`) —
  через `databaseHooks.user.create.after`.
- **Связывание аккаунтов:** `accountLinking` с trustedProviders `yandex`, `vk`, `email-password`.
- **Клиент:** `authClient` (`src/lib/auth-client.ts`), хук `useAppSession` (`src/hooks/useAppSession.ts`)
  с next-auth-совместимым API `{ data, status, refetch }`.
- **Эндпоинты:** `/api/auth/[...all]` — обработчик Better Auth (`toNextJsHandler`).
  Кастомные `/api/auth/registration`, `/api/auth/confirm-email/[id]`, `/api/auth/reset-password`,
  `/api/auth/check-request-password`, `/api/auth/create-new-password` сохранены и работают через
  `auth.api.*` + legacy-коллекции `UserConfirm`/`PasswordReset` для писем до миграции.
- **Города:** выбор через `CityAutocomplete` используется в профиле, трёх местах маршрута,
  адресе организатора, форме пользователя в админке и данных райдера в протоколе;
  структурированные данные сохраняются в `cityData`. `/api/geo/cities?query=...` — подсказки Yandex Geosuggest, `/api/geo/cities?uri=...`
  — координаты и регион выбранного населённого пункта, `/api/geo/cities?lat=...&lon=...` —
  определение населённого пункта по точке карты через Yandex Geocoder. Маршрут требует
  авторизацию; ключи API используются только на сервере, ответы кэшируются в памяти процесса.
- **Миграция пользователей:** `npm run migrate:auth` (`scripts/migrate-better-auth.ts`) — переносит
  `users` в Better Auth (email, bcrypt-хеши, провайдеры), проставляет `users.authUserId`.
  Идемпотентный скрипт.
- **Защита маршрутов:** `src/proxy.ts` читает сессию через `getAppSession(req.headers)` и
  проверяет разрешения из `session.user.role.permissions`.

Тип сессии — `TAppSessionUser` (`src/lib/auth.ts`) / `TSessionUser`
(`src/types/auth.d.ts`), реэкспорт в `src/types/index.interface.ts`.

### 4.4 Авторизация (роли и разрешения)

- `Role.permissions: string[]`. Особые значения: `'all'` — суперпользователь (все проверки
  проходят), `'authorized'` — любой авторизованный, `'admin'` — админ-раздел,
  `'moderation.<entity>[.<action>]'` — гранулярные права.
- Проверка роли `admin` по имени используется для обхода проверок модерации сущностей.
- Три уровня защиты:
  1. `src/proxy.ts` (бывший `middleware.ts` Next 16) — matcher `/admin*`, `/account*`,
     `/moderation*`, таблица `paths: { path, permission[] }`; отсутствие пути = редирект на
     `/access-denied`.
  2. Серверные экшены — `getServerSession(authOptions)` + `checkUserAccess(permission|string[])`
     (`src/libs/utils/auth/checkUserPermission.ts`), владение сущностью —
     `PermissionsService.checkPermission({ entity:'news'|'trail', urlSlug, idUserDB, permission })`,
     организатор/чемпионат — `checkPermissionOrganizer`.
  3. UI — `PermissionCheck` (`src/hoc/permission-check.tsx`), `useHasAccess`
     (`src/hooks/useHasAccess.ts`), `checkPermissionAccess`; меню фильтруются по `permission`.
- Разрешения и меню перечислены в `src/constants/menu.ts`; имена разрешений хранятся в БД
  (`Permission`) и назначаются ролям через админку.
- Полный список строк, встречающихся в коде: `admin`, `all`, `authorized`,
  `moderation.news{,.create,.edit,.list,.delete}`, `moderation.trails{,.create,.edit,.list,.delete}`,
  `moderation.calendar{,.create,.edit,.list}`, `moderation.championship{,.create,.edit,.delete,.list,.protocol}`,
  `moderation.organizer{,.create,.edit}`, `moderation.distances{,.create,.edit,.list}`,
  `moderation.route` (легаси-упоминание в комментарии `Role.ts`).

### 4.5 Файлы и облако

- `Cloud` (`src/services/cloud.ts`): `deleteFile`, `deleteFiles` по префиксу. Конфиг —
  `CloudConfig`/`Environment`.
- Все изображения (маршруты, новости, чемпионаты, организаторы, аватар профиля), PDF новости и GPX
  маршрутов/дистанций загружаются напрямую из браузера в VK Cloud: `requestFileUpload` проверяет
  права и выдаёт presigned
  PUT и подписанный upload-ticket для временного ключа `trails/images/tmp/{uuid}.{ext}`;
  `confirmFileUpload` проверяет размер и формат файла. При сохранении сущности
  `FileUploadService.promoteUpload` переносит файл в постоянный ключ (`trail_image_`, `news_image_`,
  `championship_image_`, `organizer_image_`, `user_image_`, `news_pdf_`, `trail_track_gpx_` или
  `distance_track_gpx_` с UUID), после записи в БД
  удаляет старый и временный объекты. В форме передаются только upload-ticket и текст, без бинарных
  файлов. Лимиты: изображения — 15 МБ, PDF — 20 МБ, GPX — 25 МБ; общий временный префикс должен
  иметь lifecycle-правило удаления через 24 часа, бакет — CORS для PUT.
- Next.js `next/image` по-прежнему сам готовит оптимизированные размеры из одного облачного URL.
  EXIF из исходников не удаляется — принятый риск, загружаемые изображения публикуются в исходном
  виде.
- Новые хосты изображений нужно добавлять в `next.config.mjs → images.remotePatterns`.

### 4.6 Платежи и платные сервисы

- `PaymentService` создаёт платёж YooKassa (`createPayment` с idempotence key) и читает историю
  из `PaymentNotification`.
- Webhook: `POST /api/notifications/yookassa` → `YooKassaNotification.handleNotifications` →
  запись `PaymentNotification` + начисление слотов (`UserPaidServiceAccess`).
- Цены — `SiteServicePrice` (ступени `tiers` для `entityName: 'championship'`), доступные слоты и
  списание/возврат — `SiteServiceSlotService`, UI — `SlotPurchasePanels`.
- Сейчас платный сервис один — создание чемпионата (`oneTimeServices.entityName = 'championship'`).

### 4.7 Внешние интеграции

- VK Cloud (S3) — файлы; YooKassa — платежи; SMTP — письма.
- OpenWeatherMap — `WeatherService` (таймаут запроса, прокси через `PROXY`).
- Вебкамеры `gw.cmo.sai.msu.ru` (номера камер зашиты в `Webcam.tsx`).
- Яндекс: Метрика (ID 88492388), рекламные блоки (`src/yandex/*`, `AdContainer`), реклама в
  layout; в dev отключено.
- Рекомендательный виджет РСЯ: теги `bc-rec-active` / `bc-rec-evergreen` /
  `bc-rec-archive` отдаются через `metadata.other` в `src/meta/meta.ts`.
  У новости есть `recommendUntil`: явная дата окончания показа; если пусто —
  `createdAt + 10 дней`. Тег `recommendationTag` у новостей и чемпионатов/этапов
  обновляется при сохранении, при старте сервера и раз в сутки через `instrumentation.ts`
  (`src/libs/utils/recommendation-scheduler.ts`). Ручной запуск — `npm run update:recommendations`
  (`scripts/update-recommendation-tags.ts`). Чемпионат остаётся активным до конца
  `endDate` по Москве + 2 дня, отменённый — сразу в архиве. Маршруты, дистанции,
  организаторы и списки — `bc-rec-evergreen`; профили и юридические страницы — архив.
  Next Metadata API выводит `metadata.other` как `name`, поэтому
  `scripts/patch-next-metadata-property.mjs` (postinstall/prebuild) меняет атрибут на
  `property` для ключей `yandex_recommendations_*`.
- `https://ipinfo.io/json` — геолокация клиента (`useLocationInfo` → zustand `userdata`).
- GPX/гео: `xml2js`, `useParseGPX`, `parse-gpx`, `track-*`, `@turf/turf`, Leaflet.

---

## 5. Структура репозитория

```
src/
  actions/        20 модулей серверных экшенов ('use server') — API приложения
  app/            85 page.tsx, 17 layout.tsx, 7 route handlers; маршруты App Router
    api/          auth/* (Better Auth + регистрация/пароли), notifications/yookassa
    auth/         вход, регистрация, сброс пароля, access-denied
    account/      личный кабинет (профиль, аккаунт, команда, финансы)
    admin/        пользователи, роли/разрешения, логи
    moderation/   CRUD новостей, маршрутов, календаря, чемпионатов, организаторов, дистанций
    championships|distances|trails|organizers|news|profile|calendar|price|webcam|legal
  components/     ~70 доменных компонентов; UI-примитивы (193 файла), Table (60), Icons (88)
  configs/        Environment (env), CloudConfig (S3)
  constants/      menu, navigation, populate-selects, regex, файлы, даты, тексты, фильтры
  database/mongodb/Models/   27 моделей + Schema/ (вложенные схемы)
  documents/      доменная документация (роли, категории, чемпионат); исключена из lint
  dto/            функции преобразования документов в DTO
  errors/         логирование/парсинг ошибок, ignore-list
  hoc/            PermissionCheck
  hooks/          fetch, forms, local_storage, useHasAccess, GPX, календарь, карты...
  libs/           dto, fonts (base64), pdf (jsPDF), utils (serialization/deserialization,
                  результаты/гэпы, GPX, даты, валидация, пагинация, изображения)
  locales/ru/     юридические тексты и тексты приложения
  meta/           генераторы SEO-метаданных
  mock/           моковые данные
  services/       ~30 сервисов бизнес-логики (основной слой работы с БД)
  store/          8 zustand-сторов (loading, modal, mobile, calendar, userdata, ...)
  types/          index.interface.ts, models.interface.ts, dto.types.ts, auth.d.ts
  proxy.ts        защита маршрутов (Next 16 Proxy, бывший middleware)
public/images/    иконки/OG-картинки
```

Алиасы (`tsconfig.json`): `@/*` → `src/*`, `@/components/*`, `@/UI/*` →
`src/components/UI/*`, `@/Models/*` → `src/database/mongodb/Models/*`, `@/types/*`.

---

## 6. Модель данных

Модели — `src/database/mongodb/Models/*.ts`. Коллекции — по умолчанию Mongoose (множественное
число). Вложенные схемы — `Models/Schema/*`.

| Модель | Назначение | Ключевые связи/поля |
| --- | --- | --- |
| `User` | аккаунт | `id` (числовой), `credentials`, `provider`, `email`, `role` → Role, `person`, `team`, `social`, `imageFromProvider`; `city` — отображаемое название, `cityData` — выбранный через Yandex населённый пункт (регион, координаты, URI) |
| `Role` | роль | `name`, `permissions[]` |
| `Permission` | справочник разрешений | `name`, `description` |
| `Counter` | генерация публичных числовых id | `name`, `sequenceValue` |
| `Championship` | чемпионат/этап/серия/тур | `type: 'single'\|'stage'\|'series'\|'tour'`, `organizer` → Organizer, `parentChampionship`, `races[]` → Race, `categoriesConfigs[]` → Categories, `racePointsTable`, `status`, `awardedProtocols`, `startNumbers` |
| `Race` | заезд | `championship` → Championship, `categories` → Categories, `trackDistance` → Distance, `registeredRiders[]` → User |
| `Categories` | пакет категорий | `age.male/female[]`, `skillLevel.male/female[]`, `championship` |
| `RaceRegistration` | регистрация в заезд | `championship`, `race`, `rider` → User, `team`, `startNumber`, `status`, `payment` |
| `ResultRace` | финишный протокол заезда | `championship`, `race`, `rider`, `profile` (снапшот, включая `cityData`), `positions`, `gapsInCategories`, `points`, `disqualification`, `categoryAge`, `categorySkillLevel` |
| `Distance` | дистанция/трасса | `trackGPX`, `distanceInMeter`, `ascentInMeter`, `elevationProfile`, `stats`, `urlSlug` |
| `DistanceResult` | результат на дистанции | `trackDistance` → Distance, `championship`, `raceResult` → ResultRace, `rider`, `positions`, `gaps`, `laps`, `isBestForRank` |
| `GeneralClassification` | генеральная классификация | `championship`, `rider`, `stages[]` (GCStage), `totalFinishPoints`, `totalTimeInMilliseconds`, `positions`, `gapsInCategories` |
| `RacePointsTable` | очковая таблица | `organizer`, `rules[{place,points}]`, `fallbackPoints` |
| `Organizer` | организатор | `creator` → User, `moderators[]`, `urlSlug`, `logoUrl`, `contactInfo`, `address` (`city`, `cityData`) |
| `Team` | команда | `capitan` → User |
| `CalendarEvent` | событие календаря | `date`, `urlSlug` (новость-анонс), `bikeType`, `author` |
| `News` | новость | `blocks[]`, `poster`, `comments[]`, `likedBy[]`, `viewsCount`, `filePdf` |
| `Trail` | маршрут | `blocks[]`, `trackGPX`, `poster`, `likedBy[]`, `count`, `region`, `difficultyLevel`; `startLocationData`/`turnLocationData`/`finishLocationData` — выбранный город и точка на карте |
| `Comment` | комментарий | `document { _id, type: news\|trail }`, `author`, `likedBy[]` |
| `PaymentNotification` | уведомления YooKassa | `event`, `user`, `status`, `amount`, `metadata {entityName, quantity}` |
| `SiteServicePrice` | цена услуги | `entityName`, `tiers[{quantityRange, unitPrice, currency}]` |
| `UserPaidServiceAccess` | доступы/слоты | `user`, `oneTimeServices[{purchasedAvailable, trialAvailable, freeAvailable, usedHistory[]}]` |
| `AgeCategory` | справочник возрастных категорий | `version`, `age {min,max}`, `gender` |
| `LogsError` | ошибки сайта и аутентификации | `category: 'app' \| 'auth'`, `severity: 'critical' \| 'major' \| 'minor'`, `type`, `message`, `stack`, `cause`, `debugMeta`, `statusCode`, `code`; для аутентификации — `stage`, `provider`, `email`, `username`, `meta` |
| `ModeratorActionLog` | аудит модерации | `moderator`, `entity`, `entityIds[]`, `action`, `changes`, `client` |
| `PasswordReset` | сброс пароля | `userId`, `tokenReset`, `email` |
| `UserConfirm` | подтверждение email | `userId`, `activationToken`, `email` |

Вложенные схемы (`Models/Schema`): `Profile`, `Positions`, `GapsInCategories`, `Points`,
`QuantityRidersFinished`, `Disqualification`, `TrackGPX`, `ElevationProfile`, `DistanceStats`,
`GCStage`, `AwardedProtocols`, `UserPreferences`.

Идентификаторы: `_id` Mongo — внутренний; для URL — `urlSlug` из `slugify(`${seq}-${название}`,
{ lower: true, strict: true })` (seq из `Counter`). В DTO `_id` и ObjectId передаются строками.

---

## 7. Маршруты (App Router)

### 7.1 Публичные

| Маршрут | Страница |
| --- | --- |
| `/` | главная (новости, вебкамера, блоки) |
| `/calendar` | календарь событий |
| `/championships`, `/championships/[urlSlug]` | списки и карточка чемпионата |
| `/championships/registration`, `/championships/registration/[urlSlug]` | регистрация |
| `/championships/registered`, `/championships/registered/[urlSlug]` | зарегистрированные |
| `/championships/results`, `/championships/results/[urlSlug]` | результаты |
| `/championships/documents/[urlSlug]` | документы чемпионата |
| `/distances`, `/distances/[urlSlug]` | дистанции и результаты на дистанции |
| `/trails`, `/trails/[urlSlug]` | маршруты |
| `/news/[urlSlug]` | новость (списка `/news` нет — лента на главной) |
| `/organizers`, `/organizers/[urlSlug]` | организаторы |
| `/profile/[id]` | публичный профиль райдера |
| `/price` | тарифы платных услуг |
| `/webcam` | вебкамеры |
| `/legal/offer`, `/legal/privacy-policy`, `/legal/terms-of-use` | юридические страницы |
| `/auth/login`, `/auth/registration`, `/auth/reset-password`, `/auth/create-new-password/[id]`, `/auth/confirm-email/[id]`, `/auth/login/access-denied` | аутентификация |
| `/sitemap.xml` (`sitemap.ts`), `/robots.txt` (`robots.ts`) | SEO |

`generateMetadata` используется на части страниц; метаданные — `src/meta/meta.ts`.
`export const dynamic = 'force-dynamic'` — на 15 файлах (там, где данные зависят от сессии/БД).

### 7.2 Личный кабинет

| Маршрут | Примечание |
| --- | --- |
| `/account` | редирект на `/account/profile` |
| `/account/profile` | профиль |
| `/account/details` | настройки аккаунта |
| `/account/team` | команда |
| `/account/services-and-finances` | финансы и сервисы |
| `/account/services-and-finances/competition-slots` | слоты соревнований |
| `/account/services-and-finances/site-services` | платные сервисы |
| `/account/services-and-finances/transaction-history` | история платежей |

### 7.3 Модерация

| Раздел | Маршруты |
| --- | --- |
| Главная | `/moderation` |
| Новости | `/moderation/news`, `create`, `edit`, `edit/[urlSlug]`, `list` |
| Маршруты (trails) | `/moderation/trails`, `create`, `edit`, `edit/[urlSlug]`, `list` |
| Календарь | `/moderation/calendar`, `create`, `edit`, `list` |
| Чемпионаты | `/moderation/championship`, `create`, `edit`, `edit/[urlSlug]`, `list` |
| Протоколы | `/moderation/championship/protocol`, `protocol/[urlSlug]`, `protocol/[urlSlug]/[id]`, `protocol/edit/[resultId]` |
| Очковые таблицы | `/moderation/championship/race-points-tables` |
| Организаторы | `/moderation/organizer`, `create`, `edit` |
| Дистанции | `/moderation/distances`, `create`, `edit/[urlSlug]`, `list` |

### 7.4 Администрирование

| Маршрут | Примечание |
| --- | --- |
| `/admin` | панель |
| `/admin/users`, `/admin/users/[id]` | пользователи |
| `/admin/access-management` | layout раздела |
| `/admin/access-management/roles/create`, `edit`, `edit/[id]` | роли |
| `/admin/access-management/permissions/create`, `edit`, `edit/[id]` | разрешения |
| `/admin/logs/errors`, `/admin/logs/errors/[id]` | логи ошибок |
| `/admin/logs/moderators`, `/admin/logs/moderators/[id]` | логи модераторов |

### 7.5 API (route handlers)

| Маршрут | Метод | Назначение |
| --- | --- | --- |
| `/api/auth/[...all]` | GET/POST | Better Auth (все эндпоинты) |
| `/api/auth/registration` | POST | регистрация по логин/паролю |
| `/api/auth/check-request-password` | POST | проверка токена сброса |
| `/api/auth/confirm-email/[id]` | POST | подтверждение email |
| `/api/auth/reset-password` | POST | запрос сброса |
| `/api/auth/create-new-password` | POST | установка нового пароля |
| `/api/auth/error` | страница | ошибка аутентификации |
| `/api/notifications/yookassa` | POST | webhook платежей |

---

## 8. Доменные процессы

### 8.1 Чемпионат

- Типы: `single` — одиночное соревнование, `stage` — этап серии/тура (`parentChampionship`),
  `series` — серия этапов, `tour` — тур.
- Создание/редактирование большим набором форм: `FormChampionshipMain` (основное),
  `FormChampionshipCategories` (пакеты категорий), `FormChampionshipRaces` (заезды).
  Категории: возрастные и спецкатегории отдельно для male/female; заезд ссылается на пакет
  `Categories` (`categoriesConfigs`). Логика — `Championship`, `ChampionshipCategories`,
  `ChampionshipRaces`.
- Статус (`upcoming/ongoing/completed/cancelled`) обновляется `updateStatusChampionship()`
  при открытии страницы; завершённые нельзя редактировать/удалять.
- Регистрация: `RegistrationChamp` (стартовые номера, статусы `registered/canceled/banned`,
  команда, спецкатегория, оплата), страницы `/championships/registration/*`.
- Протокол: `RaceResult` — добавление/редактирование/удаление результата, расчёт позиций, гэпов,
  средней скорости, очков, возрастной/спецкатегории (`getAgeCategory`), обновление протокола
  (`updateRaceProtocol`). PDF протокола — `libs/pdf/protocolRace.ts`.
- Генеральная классификация: `GeneralClassification` (`upsert`, `getOne`) — агрегация этапов,
  очки (`totalFinishPoints`), время, позиции, гэпы; PDF/таблица — `TableGeneralClassification`.
- Очковые таблицы: `RacePointsTable` (`create/update/delete/getAll`), страница модерации.
- Документы/регистрации: PDF через jsPDF (`registeredRace.ts`, `blankForProtocol.ts`).

### 8.2 Новости и маршруты

- `News` и `Trail`: контент из блоков `{ text, image, imageTitle, title, position, video }`;
  изображения в облаке; `poster`/`trackGPX`; лайки/просмотры/комментарии.
- Создание/редактирование — формы `FormNews`, `FormTrail`; данные в форме сериализуются в
  `FormData` (`libs/utils/serialization/*`) и десериализуются на сервере
  (`libs/utils/deserialization/*`); черновики форм хранятся в localStorage
  (`hooks/local_storage/*`).
- Права: `PermissionsService.checkPermission` (автор или admin) + разрешение из роли;
  UI — `MenuEllipsisControl`, `PermissionCheck`.
- Комментарии общие для news/trail: `Comment` (полиморфная ссылка `document {_id,type}`),
  лайки, редактирование/удаление автором или админом.

### 8.3 Дистанции и GPX

- `DistanceService` — CRUD дистанции; GPX загружается, парсится (`parse-gpx.ts`,
  `useParseGPX`), считаются длина/набор/профиль высоты (`ElevationProfile`, `DistanceStats`),
  строятся графики (Chart.js) и карта (Leaflet + turf).
- `DistanceResult` — результаты на дистанции; обновляются из протоколов заездов; лучшие
  результаты (`isBestForRank`), круги (`laps`), позиции/гэпы.
- Страницы: `/distances`, `/distances/[urlSlug]`; модерация — `/moderation/distances/*`.
- Треки и расчёты — `libs/utils/track*.ts`, `hooks/useTrackDistance.ts`, `useElevation.ts`.

### 8.4 Календарь

`CalendarEvent` + `CalendarService`; создание/редактирование/список в модерации; событие
ссылается на новость через `urlSlug`. UI — `UI/Calendar`, `CalendarPage`.

### 8.5 Организаторы

`OrganizerService`: организатор создаётся пользователем, имеет модераторов
(`moderators[]`), логотип, контакты; используется для прав на чемпионаты
(`checkPermissionOrganizer`) и как владелец очковых таблиц.

### 8.6 Админ-функции

- Пользователи: список/карточка, редактирование данных (`FormModerateUser`), роли.
- Роли и разрешения: CRUD (`PermissionsService`), UI-таблицы с чекбоксами
  (`usePermissionTable` store), `FormRole`, `FormPermissions`.
- Логи: ошибки сайта и аутентификации (`LogsError`), действия модераторов (`ModeratorActionLog`).
- Аудит: сервисы пишут `ModeratorActionLogService.create` при модификациях (championship,
  trail, news, calendar, organizer, raceResult, comment, pointsTable, GC, distance).

### 8.7 Прочее

- SEO: `sitemap.ts` (профили, новости, маршруты, организаторы, чемпионаты, результаты,
  дистанции; revalidate 600 c), `robots.ts`, метаданные в `meta.ts`/`meta404.ts`.
- Реклама: `AdContainer` + `useAd` + `src/yandex/*`; Метрика в layout (не в development).
- Погода: `WeatherService` + `components/Weather`; вебкамеры: `Webcam`.
- PDF: протоколы, списки зарегистрированных, бланки (`libs/pdf`).

---

## 9. Соглашения кода

- **Форматирование**: Prettier — одинарные кавычки, `printWidth: 96`, `semi: true`,
  `trailingComma: es5`, 2 пробела, `arrowParens: always`.
- **ESLint** (flat config): `unused-imports/no-unused-imports: error`, `prefer-const: error`,
  `curly: ['error','all']`, `no-template-curly-in-string: error`, `no-console: warn`,
  `react-hooks/set-state-in-effect: warn`; `@typescript-eslint/no-unused-vars: warn` (игнор `^_`);
  `src/documents/**` исключён.
- **Язык**: комментарии, JSDoc и пользовательские строки — на русском. JSDoc — у экспортируемых
  функций/классов/методов.
- **Именование**: компоненты — `PascalCase` (`TitleAndLine/TitleAndLine.tsx` +
  `TitleAndLine.module.css`); типы/интерфейсы — префикс `T` или `I`; сервисы — классы
  `ChampionshipService`/`News`/`Trail` с публичными `async`-методами; экшены — глагол +
  сущность (`getChampionship`, `postNews`, `putRole`, `deleteTrail`). Исторические исключения:
  `services/news.ts` (строчные), `components/UI/Forms/FromTrail` (опечатка),
  `Table/TableDistances/colunmns.tsx`.
- **Стили**: только CSS Modules (`*.module.css`) + `classnames` (`cn`), BEM-подобные классы
  (`wrapper__main`), общие стили — `src/app/globals.css`. CSS-фреймворков нет.
- **Состояние**: zustand-сторы в `src/store` (`useLoadingStore`, `useModalStore`,
  `useMobileMenuStore`, `usePermissionTable`, `useUserData`...).
- **Формы**: `react-hook-form` или контролируемые `useState`-инпуты; общие примитивы —
  `components/UI/BoxInput`, `BoxSelect`, `Button`, `Textarea`, `CheckboxRounded`, `Modal`,
  `Pagination`; валидация — в `libs/utils/validate*.ts` и локальных `utils` формы.
- **Уведомления**: `sonner` (`toast.success/error`); ошибки сервера — `ServerErrorMessage`,
  `handleServerResponse`.
- **Клиент/сервер**: `'use client'` только при необходимости; клиентские компоненты не
  импортируют `services`/`Models`; серверные экшены могут передаваться в клиентские
  компоненты пропсами (пример — `FormTrail`).
- **Next 16**: `params`/`searchParams` — `Promise`, обязателен `await`; файл `proxy.ts` вместо
  `middleware.ts`; серверные экшены лимит 50 МБ (см. `next.config.mjs`).
- **Документация**: при изменении архитектуры обновляйте `PROJECT.md` и `AGENTS.md`; журнал —
  `tasks/tasks-3.81.md`.

---

## 10. Проверки (факт на 16.12.2026)

Окружение: Node v26.13.1, npm 12.2.3, Windows. `node_modules` устанавливались `npm ci`.
Next.js обновлён 16.4.6 → 16.5.2 (`eslint-config-next` — также 16.5.2); React остался 19.3.1.

| Команда | Результат |
| --- | --- |
| `npm ci` | OK, 643 пакета |
| `npm run lint` | **0 errors, 50 warnings**: `react-hooks/incompatible-library` — 24 (TanStack/react-hook-form), `react-hooks/set-state-in-effect` — 12, `@typescript-eslint/no-unused-vars` — 11 (в основном неиспользуемый `catch (error)`), 2 неиспользуемых `eslint-disable`, 1 `import/no-anonymous-default-export` |
| `npx tsc --noEmit` | OK |
| `npm run build` | На Next.js 16.5.2 компиляция (10.4 с) и TypeScript (16.4 с) — OK, но **пререндер падает** (например, `/championships/registration`, `/account`) — `Error: Нет данных с env` из `src/database/mongodb/mongoose.ts` |
| `npm audit --omit=dev` | 4 уязвимости: 2 critical (`mongodb`/`mongoose`), 1 high (`dompurify` через `jspdf`), 1 moderate (`semver`); Next.js/React не затронуты |

Вывод по build: `RootLayout` вызывает `connectToMongo()` на каждом рендере, поэтому статическая
генерация и сборка требуют `MONGODB` и доступную БД. Для полной проверки нужен `.env` с
`MONGODB` (и, вероятно, остальными переменными). Тестов/CI в репозитории нет — проверка ручная.

---

## 11. Технический долг и риски

Приоритет: **P1** — может ломать доступ/данные, **P2** — заметные неудобства/долг, **P3** — косметика.

1. **P1. Неполная таблица путей в `src/proxy.ts`.** Проверяются только пути из массива `paths`
   (точное совпадение или `[urlSlug]`), иначе редирект на `/access-denied`. В списке нет:
   `/moderation/news`, `/moderation/calendar*`, `/moderation/distances*`,
   `/admin/access-management*`, `/admin/users/[id]`, `/admin/logs/*/[id]`,
   `/moderation/championship/protocol/edit/[resultId]`.
   Вложенный протокол при этом покрыт шаблоном `/moderation/championship/protocol/[urlSlug]/[urlSlug]`
   (фактический маршрут — `/protocol/[urlSlug]/[id]`). Пользователи без разрешения `all` (в т.ч.
   модераторы с гранулярными правами) на непокрытых путях будут отправлены на `/access-denied`.
   Нужно централизовать карту маршрут → разрешение и покрыть все сегменты (или проверять по
   префиксу). С релиза 16.5.2 Next.js прямо заявляет, что Proxy (бывший middleware) не является
   границей авторизации: проверки должны стоять у данных (Server Components, Server Actions,
   Route Handlers, сервисы), что и нужно обеспечить.
2. **P1. Редирект на несуществующую страницу.** `src/proxy.ts` редиректит на `/access-denied`,
   а фактическая страница — `/auth/login/access-denied`.
3. **P1. Нет сидов/миграций.** Роли `user`/`admin` и записи `Permission` должны существовать в
   БД (иначе регистрация падает с «Не найдена роль user»). Скриптов инициализации БД в
   репозитории нет.
4. **P1. Сборка зависит от БД.** `connectToMongo()` в `RootLayout` заставляет `next build`
   подключаться к Mongo для статических страниц. Стоит вынести подключение из layout
   (например, в сервисный слой/`instrumentation`) или ограничить статику.
5. **P2. Дублирование списков разрешений.** Меню (`constants/menu.ts`), `proxy.ts`, проверки в
   экшенах и БД-разрешения живут раздельно; легко получить рассинхрон (см. п.1). Нужен единый
   реестр (константы permission + маршруты).
6. **P2. Аутентификация:** Better Auth читает сессию из БД (`authsession`) и дополнительно
   `getAppSession` ищет прикладного `User` с ролью — 2 запроса на каждый `getServerSession()`.
   Можно включить `session.cookieCache` или кэшировать роль/`appId` в cookie.
7. **P2. Нет тестов и CI.** Логика расчёта протоколов/GC/очков/дистанций — критичная и сложная,
   покрытия нет.
8. **P2. Версия в `package.json` устарела** (`3.21.4`), git-теги — до `v3.80.8`, архив
   `tasks/tasks-3.58.md` — до `v3.80.10`, активный `tasks/tasks-3.81.md` пока без коммитов.
   Нужно определить единственный источник версии.
9. **P2. Валидация входных данных вручную** (нет zod/схем), route handlers и экшены доверяют
   типам. Риск невалидных/злонамеренных payload.
10. **P2. Непоследовательная обработка ошибок.** Часть экшенов глушит ошибки (например,
    `getCalendarEvents`, функции sitemap возвращают `[]`), часть логирует через
    `errorHandlerClient` (серверный экшен) вместо `errorLogger`. `errorLogger` в dev не пишет
    в БД. Есть `console.*` в коде.
11. **P2. Клиент может передать `idUserDB`** в некоторые read-экшены (`getNewsOne`,
    `getComments` и т.п.). Это влияет на персонализацию (лайки), но новые проверки доступа
    должны брать пользователя только из сессии.
12. **P2. Устаревшая/чужая документация.** `src/documents/index.md` описывает Zwiftpower.ru и
    ссылается на несуществующие файлы; каталог исключён из ESLint.
13. **P3. Мусор/опечатки в коде:** `components/UI/Forms/FromTrail/`,
    `TableDistances/colunmns.tsx`.
14. **P3. `npm run dev` Windows-only** (`start http://localhost:3000 & next dev`); нет
    `typecheck`-скрипта; `tsconfig.target = ES6`.
15. **P3. Нет `.env.example`.** Состав окружения приходится восстанавливать по коду.
16. **P3. Лимиты загрузок:** прямые загрузки — изображения 15 МБ, PDF 20 МБ, GPX 25 МБ;
    временные файлы очищаются после сохранения или по lifecycle через 1 день.
17. **P3. Жёстко зашитые значения:** ID Метрики/рекламных блоков, email поддержки, номера
    вебкамер, список городов/регионов. При переносе/смене аккаунтов искать по коду.
18. **P3. Несогласованные схемы:** в `Race` поле `championship` объявлено с `ref: 'User'`
    (фактически это ссылка на `Championship`); в нескольких схемах встречается `require` вместо
    `required`. `populate('championship')` на `Race` даст неверную коллекцию.
19. **P1. Уязвимости зависимостей (`npm audit --omit=dev`, 16.12.2026).** `mongodb` 6.20.0
    (через `mongoose` 8.24.10) — критические advisory (SRV-validation, timeout, OIDC);
    исправление доступно только в `mongoose@9.13.6` (мажорный апгрейд). `dompurify` 3.4.18 через
    `jspdf@4.2.1` (high) и `semver` 6.3.1 (moderate) закрываются `npm audit fix`. Next.js и
    React в отчёте audit не фигурируют.

---

## 12. Версионирование и журнал

- Формат: `v<major>.<minor>.<patch>`; коммиты начинаются с версии, например
  `v3.80.8 +fix(races): ...`.
- Активный журнал: `tasks/tasks-3.81.md` (записи вида `v3.81.1 +краткое описание;`), примечания
  перенесены под список коммитов. `tasks/tasks-3.58.md` — архив коммитов до v3.80.10,
  `tasks/tasks.md` — архив до v3.57.18. Записи добавляются в конец списка версий: в активном
  файле — сразу после заголовка, до блока примечаний.
- Git: ветка `main`, remote `origin` (`github.com/caH40/bike-caucasus_v3.git`), последний тег
  `v3.80.8`, после него один коммит. `package.json.version` не синхронизирована с тегами.
- Изменения не коммитить/не пушить без явной просьбы пользователя.
