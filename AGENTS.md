# AGENTS.md — правила для AI-агентов (bike-caucasus v3)

Репозиторий: Next.js 16.5.2 (App Router) + React 19.3.1 + TypeScript + MongoDB/Mongoose +
Better Auth.
Язык проекта — русский (комментарии, JSDoc, UI-тексты). Полная карта архитектуры и данных —
в [PROJECT.md](PROJECT.md). Начинайте с него, затем смотрите реальный код.

## 0. Быстрые факты

- Пакетный менеджер — **npm** (`package-lock.json`, lockfileVersion 3). Не переключайтесь на
  pnpm/yarn.
- Next.js 16: `params`/`searchParams` — `Promise` (нужен `await`); заголовок защиты маршрутов —
  `src/proxy.ts` (бывший `middleware.ts`).
- Аутентификация — **Better Auth 1.7** (`src/lib/auth.ts`, ленивый `getAuth()` после
  `connectToMongo()`); провайдеры: email + username (плагин `username`), VK ID, Яндекс
  (`genericOAuth` + helper `yandex`). `next-auth` удалён.
- Клиентская сессия — `authClient` (`src/lib/auth-client.ts`), хук `useAppSession`
  (`src/hooks/useAppSession.ts`) с next-auth-совместимым API `{ data, status, refetch }`.
- Данные — MongoDB через Mongoose (`src/database/mongodb/Models`, 27 моделей).
- Тестового фреймворка и CI нет. Проверки — `lint`, `tsc`, `build` и ручной сценарий.
- Исходники: ~724 `.ts/.tsx`, ~200 клиентских компонентов, ~196 CSS-модулей.

## 1. Команды

```bash
npm ci                      # установка зависимостей по package-lock.json
npx next dev                # dev-сервер (npm run dev — Windows-only: открывает браузер)
npm run lint                # ESLint (ожидается 0 errors)
npm run lint:fix            # автоисправления
npx tsc --noEmit            # проверка типов (отдельного скрипта нет)
npm run build               # production-сборка; требует переменную MONGODB
npm run start               # next start (порт 3000)
npm run start8055           # next start -p 8055 (как на VPS)
npm run migrate:auth        # перенос users -> Better Auth (нужен MONGODB)
```

- `npm run build` требует `MONGODB`: `RootLayout` вызывает `connectToMongo()`, и статические
  страницы (например `/_not-found`) пререндерятся с подключением к БД. Без БД сборка падает на
  этапе prerender, хотя компиляция и TypeScript проходят.
- Полный список переменных окружения — в PROJECT.md §3.2. Файла `.env.example` нет.
- **Не запускайте dev-сервер для пользователя** (`npm run dev`, `npx next dev`, `npm start`) —
  он поднимает и останавливает серверы сам. Если сервер нужен для проверки, только попросите
  пользователя запустить его и укажите команду (обычно `npm run dev` — он слушает `localhost:80`
  для локальной отладки VK ID).
- **Всё, что агент запустил для себя (dev/start-серверы, фоновые процессы, `next build` и т.п.),
  он обязан остановить по завершении проверки.** Ни один процесс, запущенный агентом, не должен
  оставаться работать после ответа. Исключение — только если пользователь явно попросил оставить.
  Об остановке сообщайте в ответе (если процесс был запущен).

## 2. Куда идти за кодом

| Слой | Путь | Что там |
| --- | --- | --- |
| Маршруты/страницы | `src/app/**/page.tsx`, `layout.tsx` | 85 страниц, 17 layout, 7 route handlers |
| API | `src/app/api/**/route.ts` | Better Auth `/api/auth/[...all]`, auth/*, webhook YooKassa (POST) |
| Серверные экшены | `src/actions/*.ts` | `'use server'`; единственная точка входа для клиента |
| Бизнес-логика | `src/services/*.ts` | классы `Championship`, `RaceResult`, `RegistrationChamp`, ... |
| БД | `src/database/mongodb/Models/` | схемы + `models.X \|\| model(...)`; вложенные — `Schema/` |
| DTO | `src/dto/*.ts`, `src/types/dto.types.ts` | превращение документов БД в данные для UI |
| Типы | `src/types/*` | `index.interface.ts`, `models.interface.ts`, `dto.types.ts`, `auth.d.ts` |
| Права | `src/proxy.ts`, `src/libs/utils/auth/`, `src/services/Permissions.ts`, `src/hoc/permission-check.tsx` | маршруты, сессия, авторство/роль |
| Ошибки | `src/errors/*`, `src/services/mongodb/error.ts`, `src/actions/error-handler.ts` | логирование/ответы |
| UI-примитивы | `src/components/UI/*` | форма, инпуты, кнопки, модалки, меню, пагинация |
| Таблицы | `src/components/Table/*` | TanStack Table: `<Name>Table` + `Containers/*` |
| Иконки | `src/components/Icons/*` | свои SVG-иконки; импорт из `@/components/Icons` |
| Файлы | `src/services/cloud.ts`, `src/services/FileUpload.ts`, `src/actions/uploads.ts` | VK Cloud S3: прямая загрузка и очистка |
| Платежи | `src/services/Payment.ts`, `YooKassaNotification.ts`, `SiteServiceSlotService.ts` | YooKassa + слоты |
| Утилиты | `src/libs/utils/*`, `src/hooks/*`, `src/store/*` | сериализация форм, GPX, расчёты, zustand |
| Документы | `src/documents/*` | доменная документация (вне lint) |

Алиасы: `@/` → `src/`; `@/components/*`; `@/UI/*` → `src/components/UI`; `@/Models/*` →
`src/database/mongodb/Models`; `@/types/*`.

## 3. Архитектурные правила (обязательно)

1. **Server-first.** Страницы — серверные компоненты. `'use client'` — только для хуков,
   событий, браузерных API, локального состояния. Не делайте клиентом целую страницу без нужды.
2. **Поток чтения:** `page.tsx` → экшен из `src/actions` → сервис → Mongoose → DTO → компонент.
   Прямой импорт сервисов в `page.tsx` встречается (`sitemap.ts`), но новый код по возможности
   проводите через экшен.
3. **Поток записи:** клиент → экшен (`'use server'`) → проверка прав → сервис → ответ →
   `revalidatePath` → toast + `router.refresh()`/`router.push()`.
4. **Экшены — публичные HTTP-точки.** Всегда проверяйте сессию и права внутри экшена
   (`getServerSession()` из `@/lib/auth-session` + `checkUserAccess`/`PermissionsService`).
   Пользователя берите из сессии, а не из аргументов клиента.
5. **Сервисы не бросают исключения наружу.** Метод возвращает `ServerResponse<T>`:
   `{ data, ok, message, statusCode? }` (`src/types/index.interface.ts`). В `catch`:
   `this.errorLogger(error)` (или `errorLogger(error, debugMeta)`) и `handlerErrorDB(error)`.
   Пользовательские ошибки — `ErrorCustom(message, statusCode)`. В экшенах дополнительно
   допустим `errorHandlerClient(parseError(error))`.
6. **Не отдавайте наружу Mongoose-документы** (`_id` как ObjectId, Date, вложенные ObjectId,
   поля-пароли). Преобразуйте функцией из `src/dto` в `T...Dto` и передавайте строки/числа.
7. **Модели:** `export const X = models.X || model<TXDocument>('X', schema)`; схемы типизируйте
   `T...Document` из `src/types/models.interface.ts`; `timestamps: true`; обязательные поля —
   `required: true` (в старом коде встречается опечатка `require`). Не создавайте модель вне
   этого каталога и не подключайте `mongoose.connect()` в компонентах — подключение уже
   кэшируется в `connectToMongo()` (`RootLayout`).
8. **Типы:** префикс `T` для типов, `I` для интерфейсов моделей; не вводите новый стиль без
   необходимости. `any` — только в исключительных случаях (в проекте уже есть, не тиражируйте).
9. **UI:** только CSS Modules (`*.module.css`) + `classnames`; используйте существующие
   примитивы `src/components/UI` (формы — `UI/Forms/Form.module.css`), иконки — `Icons`.
   Tailwind/UI-библиотек нет.
10. **Состояние:** глобальное — zustand в `src/store`; локальное — `useState`. Не добавляйте
    новый глобальный стор без причины.
11. **Уведомления:** `sonner` (`toast.success`/`toast.error`), компоненты
    `ServerErrorMessage`, хелперы `handleServerResponse`/`handlerResponse`.
12. **Комментарии и документация кода — на русском**, JSDoc у экспортируемых функций, классов
    и методов — как в соседних файлах.
13. **DRY, но без фанатизма.** Перед добавлением константы, типа, утилиты или форматтера
    проверьте существующие (`src/constants`, `src/types`, `src/libs/utils`, `src/hooks`) и
    переиспользуйте их. Не создавайте параллельные справочники значений (например, типы
    велосипедов), если уже есть общий. При этом не выносите в общее всё подряд: объединяйте
    только совпадающее по смыслу, а небольшое дублирование допустимо, если обобщение
    усложняет код или связывает сущности, которые могут меняться независимо.

## 4. Аутентификация и права

- Конфигурация Better Auth — `src/lib/auth.ts`: `getAuth()` (лениво подключает MongoDB и
  создаёт экземпляр), `getAppSession(headers)` (сессия в формате приложения).
  Коллекции Better Auth: `authuser`, `authaccount`, `authsession`, `authverification`.
  Прикладная коллекция `users` остаётся источником `id`/`idDB`/`role`; связь —
  `users.authUserId`. Запись `User` создаётся в `databaseHooks.user.create.after`.
- Сервер: `getServerSession()` из `@/lib/auth-session` (читает `headers()` и `getAppSession`);
  быстрый запрет — `checkUserAccess('permission')` или массив допустимых разрешений
  (`src/libs/utils/auth/checkUserPermission.ts`).
  Право на модерацию сущности (автор или admin) — `PermissionsService.checkPermission`
  (`entity: 'news' | 'trail'`); организатор/чемпионат — `checkPermissionOrganizer`.
- Клиент: `PermissionCheck permission={...}` (HOC), `useHasAccess(permission)`; меню/кнопки
  фильтруются по `permission` (`src/constants/menu.ts`). Сессию берите через
  `useAppSession()` (`@/hooks/useAppSession`). Вход — `authClient.signIn.username(...)`,
  `authClient.signIn.social({ provider: 'yandex' | 'vk', callbackURL })`, выход —
  `authClient.signOut()`.
- Если добавляете пользователю поле, нужное в провайдерах/сессии, меняйте
  `customSession` в `src/lib/auth.ts` (добавляет `appId`, `idDB`, `role`, `image`) и типы
  `TSessionUser` (`src/types/auth.d.ts`).
- Вход по паролю использует username (плагин `username`) и bcrypt-хеши (кастомные
  `hash`/`verify` в `src/lib/auth.ts`). Подтверждение email не блокирует вход
  (`requireEmailVerification: false`), письмо отправляется через `mailService`.
- Продакшен-переменные: `BETTER_AUTH_URL`, `BETTER_AUTH_SECRET` (fallback —
  `NEXTAUTH_URL`/`NEXTAUTH_SECRET`). После выкатки обязательно один раз выполнить
  `npm run migrate:auth` (перенос пользователей и bcrypt-хешей).
- Особые значения: `'all'` — всё; `'authorized'` — любой вошедший; `'admin'` — админка;
  `'moderation.*'` — гранулярные права. Роль с именем `admin` также проходит проверки
  модерации (сравнение `role.name`).
- **Новое право** требует изменений во всех местах: строка-разрешение в `constants/menu.ts`,
  путь в `paths` в `src/proxy.ts`, проверка в серверном экшене; само разрешение — запись в
  коллекции `Permission`, назначение роли — через админку (сидов в репозитории нет).
- **Не полагайтесь только на `proxy.ts`:** его список путей неполный (нет `/moderation/calendar*`,
  `/moderation/distances*`, `/moderation/news`, `/admin/access-management*`,
  `/admin/users/[id]`, `/admin/logs/*/[id]`,
  `/moderation/championship/protocol/edit/[resultId]`).
  Любой доступный URL должен проверяться в экшене/странице.
- `src/proxy.ts` читает сессию через `getAppSession(req.headers)` и редиректит на
  `/auth/login/access-denied` (неавторизованных — на `/auth/login?callbackUrl=...`).

## 5. Формы, файлы, идентификаторы

- Формы: `react-hook-form` или контролируемые инпуты; общий стиль — `UI/Forms`.
  Данные формы сериализуйте в `FormData` (`src/libs/utils/serialization/*`), на сервере —
  `deserialize*` (`libs/utils/deserialization/*`). Черновики — `hooks/local_storage/*`.
- Все файлы (изображения, PDF новости, GPX маршрутов и дистанций) загружаются напрямую из браузера
  в VK Cloud: `requestFileUpload` → presigned PUT → `confirmFileUpload` → upload-ticket в форме →
  `FileUploadService.promoteUpload` при сохранении сущности. Используйте `useFileUpload`/
  `useImageUpload`, `BlockUploadImage`/`BlockNewsTextAdd`/`BlockUploadLogoProfile`/`BlockUploadFile`/
  `BlockUploadTrack`. Не передавайте бинарные файлы через `FormData`. Лимиты: изображения — 15 МБ,
  PDF — 20 МБ, GPX — 25 МБ; общий временный префикс `trails/images/tmp/`, TTL 24 часа.
  Удаление — `Cloud.deleteFile/deleteFiles`. EXIF не удаляется — это принятый риск. Новый хост
  изображений добавляйте в `next.config.mjs`.
- Публичный числовой id — `getNextSequenceValue('user' | 'news' | ...)`;
  `urlSlug` — `slugify(`${seq}-${title}`, { lower: true, strict: true })`.
- Права на файлы/сущности не наследуйте из клиента — всё проверяйте на сервере.

## 6. Соглашения кода

- Prettier: single quote, `printWidth: 96`, `semi: true`, `trailingComma: 'es5'`, 2 пробела.
- ESLint: `curly: all`, `prefer-const`, `no-unused-imports`, `no-console: warn`,
  `react-hooks/set-state-in-effect: warn`, `@typescript-eslint/no-unused-vars` (исключение — `_`).
  Предупреждения существующих правил (TanStack Table, react-hook-form) не считаются ошибками,
  но новые не добавляйте: не вызывайте `setState` внутри `useMemo` и синхронно в `useEffect`.
- Неиспользуемые параметры/переменные, которые пока не нужны, называйте с `_`.
- Имена файлов компонентов — `PascalCase`, папка = имя компонента, рядом его CSS-модуль.
  Исторические опечатки (`FromTrail`, `colunmns.tsx`) — не образец для копирования.
- ESLint игнорирует `src/documents/**`.

## 7. Чек-лист новой сущности (CRUD)

1. `src/types/models.interface.ts` — `T...` и `T...Document`.
2. `src/database/mongodb/Models/<Name>.ts` — схема и модель.
3. `src/types/dto.types.ts` — `T...Dto` (то, что можно отдать клиенту).
4. `src/dto/<name>.ts` — функция-преобразователь.
5. `src/services/<Name>.ts` — класс с `getMany/getOne/post/put/delete`, `ServerResponse`,
   `errorLogger`, `ModeratorActionLogService.create` для модерации, `PermissionsService` для
   проверки авторства.
6. `src/actions/<name>.ts` — `'use server'`, проверки сессии/прав, вызов сервиса,
   `revalidatePath`, возврат `ServerResponse`.
7. `src/app/.../page.tsx` — серверная страница: `await props.params`, `notFound()` при
   отсутствии, передача DTO в компоненты; при необходимости `generateMetadata`.
8. `src/components/...` — клиентская форма/таблица по образцу `FormNews`/`TableNewsList`;
   `'use client'` на листьях.
9. Права: разрешение в `constants/menu.ts`, путь в `src/proxy.ts`, проверка в экшене, запись в
   БД-коллекции `Permission` (вручную через админку).
10. Публичные страницы — в `sitemap.ts`/`meta.ts` и в меню/навигации.
11. `PROJECT.md` — обновить только при изменении архитектуры/схемы; `tasks/tasks-3.81.md` — запись
    версии.
12. Проверки из §8.

## 8. Перед завершением задачи

Запустите и зафиксируйте результат (сообщая пользователю, что именно прошло):

```bash
npx tsc --noEmit
npm run lint
npm run build      # нужен MONGODB; в отсутствие БД укажите, что падение на prerender — env
```

- Ожидаемая база: `tsc` — 0, lint — 0 errors (сейчас 50 warnings; допустимы, но новые не
  добавляйте). Сборка в чистом окружении без `.env` падает на этапе prerender (например,
  `/championships/registration`, `/account`) — это отсутствие `MONGODB`, а не ошибка кода.
- Для UI-изменений: проверьте, что клиентские компоненты не тянут серверные модули, и
  пройдите затронутый сценарий в браузере (если dev-сервер доступен).
- **Git commit и git push — ТОЛЬКО по прямой команде пользователя («сделай коммит», «запушь»).**
  Агент никогда не коммитит и не пушит по собственной инициативе, даже если задача выполнена и
  изменения стоит сохранить. Если пользователь не сказал «коммить/пушь» — оставьте изменения в
  рабочем дереве и сообщите об этом. То же для `git amend`, `rebase`, `reset`, переписывания
  истории. Не делайте destructive-операций с БД (drop, deleteMany, миграции на проде).
- **Перед коммитом** добавьте запись в `tasks/tasks-3.81.md` на русском языке (см. §9) и только
  после этого выполняйте commit. Сообщение коммита пишется на английском языке и содержит тот
  же номер версии.
- Не меняйте зависимости и конфигурацию сборки без необходимости; если добавили — отразите в
  `tasks/tasks-3.81.md`/README.
- Файлы, которые не относятся к задаче, не трогайте; секреты и `.env` не коммитьте.

## 9. Журнал и версии

- Активный журнал — `tasks/tasks-3.81.md` (новый список коммитов на русском языке, примечания
  перенесены под него).
  `tasks/tasks-3.58.md` — архив коммитов до v3.80.10, `tasks/tasks.md` — архив до v3.57.18.
  Формат русской записи: `v3.81.1 +краткое описание;` (допустим перенос строки, как в файле).
  Записи добавляются в конец списка версий: в `tasks/tasks-3.81.md` — после последней записи,
  перед блоком примечаний. Старые записи идут сверху, новые — снизу.
- Нумерация сквозная: каждый следующий коммит получает номер `v3.81.N`, где `N` на единицу
  больше предыдущего номера в журнале. Номера не пропускаются и не повторяются; запись в
  журнале и сообщение коммита используют один и тот же номер.
- Сообщение Git-коммита пишется на английском языке: например,
  `v3.81.10 +feat(logs): add error severity and client-side filtering`. Git-теги — `v3.80.8`.
- `package.json.version` (`3.21.4`) не синхронизирована с тегами — не «исправляйте» её без
  просьбы.
- `src/documents/index.md` устарел (описывает другой проект) — не используйте как источник
  истины; актуальны `roles.md`, `categories.md`, `championship/main.md`.

## 10. Известные ловушки

- **Неполный список путей `proxy.ts`** (часть `/moderation/*` и `/admin/*` не перечислена —
  права проверяются в экшенах/страницах).
- **Better Auth — только через `getAuth()`**: экземпляр создаётся лениво после
  `connectToMongo()`, не импортируйте `auth` напрямую (его больше нет). Сессия —
  `getAppSession`, а не JWT.
- **Не удаляйте `users`/`roles`**: Better Auth хранит только учётные данные; прикладные
  `id`, `idDB`, `role` берутся из `users`. После удаления пользователя в Better Auth запись
  `users` нужно чистить отдельно.
- **Proxy — не граница авторизации.** Начиная с Next.js 16.5.2 это официальная позиция
  фреймворка: любые проверки прав должны быть в Server Actions/Route Handlers/сервисах у
  данных, а `src/proxy.ts` — только дополнительный барьер.
- **`errorHandlerClient`** — серверный экшен; вызывается из других экшенов/сервисов, не из
  клиента напрямую.
- **`errorLogger`** в development не пишет в БД, только `console.error`; в prod — фильтр
  игноров и `LogsError`.
- **`revalidatePath`** обязателен после мутаций, иначе кэш страниц останется старым.
- **`useMemo`/`useEffect` не должны вызывать `setState`** (React Compiler warnings).
  `@tanstack/react-table` и `react-hook-form` намеренно помечаются
  `react-hooks/incompatible-library` — это не повод переписывать таблицы.
- **Next 16:** не создавайте `middleware.ts`; используйте `proxy.ts`. Не забывайте `await`
  для `params`/`searchParams`.
- **Server Actions: лимит 50 МБ** (`next.config.mjs`) действует для текстовых `FormData`;
  бинарные файлы загружаются в облако напрямую через presigned PUT.
- **Модель `Race`:** поле `championship` в схеме объявлено с `ref: 'User'` (историческая
  ошибка) — не копируйте; при работе с populate проверяйте реальные ссылки.
- **Публичные экшены с `idUserDB` в аргументах** используются для персонализации; для новых
  проверок доступа берите id только из сессии.
- **Пароли** храните и сравнивайте только через bcryptjs (уже подключён), не добавляйте другие
  хеш-библиотеки; email — обычное уникальное строковое поле.

## 11. Если неясно

Сначала ищите ответ в коде и `PROJECT.md`/`src/documents`. Если доменное решение
неоднозначно (например, новая категория, правило очков, формат протокола) — не изобретайте
логику молча: зафиксируйте вопрос пользователю в финальном отчёте. Не выдумывайте команды,
переменные окружения и API — проверяйте по исходникам.

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->
