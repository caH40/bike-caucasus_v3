import { Schema, model, models } from 'mongoose';

import type { TLogsAuthErrorModel } from '@/types/models.interface';

/**
 * Схема лога ошибок аутентификации / авторизации.
 *
 * Отличается от общего LogsError набором полей, нужных для разбора проблем со
 * входом: этап (вход по паролю, OAuth-провайдер, сброс пароля и т.д.), код и
 * описание ошибки Better Auth, email/логин (без пароля), провайдер и метаданные
 * запроса.
 */
const logsAuthErrorSchema = new Schema<TLogsAuthErrorModel>(
  {
    type: String, // тип: sign-in, oauth, reset-password, registration, session, ...
    stage: String, // этап: credentials, oauth-callback, oauth-get-user-info, ...
    provider: String, // провайдер: credentials, yandex, vk, ...
    message: String, // краткое описание/текст ошибки
    code: String, // код ошибки Better Auth (INVALID_USERNAME_OR_PASSWORD и т.д.)
    statusCode: Number, // HTTP-статус
    email: String, // email попытки входа (без пароля)
    username: String, // логин попытки входа
    stack: String, // стек ошибки
    meta: Schema.Types.Mixed, // доп. метаданные (путь, IP, user-agent и т.п.)
  },
  { timestamps: true }
);

// Индексы для быстрого поиска по типу/этапу/провайдеру и сортировки по дате.
logsAuthErrorSchema.index({ createdAt: -1 });
logsAuthErrorSchema.index({ type: 1 });
logsAuthErrorSchema.index({ provider: 1 });
logsAuthErrorSchema.index({ code: 1 });

export const LogsAuthError =
  models.LogsAuthError || model<TLogsAuthErrorModel>('LogsAuthError', logsAuthErrorSchema);
