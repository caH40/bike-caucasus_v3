import { Schema, model, models } from 'mongoose';

import { TLogsErrorModel } from '@/types/models.interface';

// types

const debugMetaSchema = new Schema(
  {
    caller: String,
    path: String,
    authUserId: Number,
    rawParams: Schema.Types.Mixed,
    search: Schema.Types.Mixed,
  },
  { _id: false }
);

const logsErrorSchema = new Schema<TLogsErrorModel>(
  {
    category: { type: String, enum: ['app', 'auth'], default: 'app' },
    type: String,
    severity: { type: String, enum: ['critical', 'major', 'minor'], required: true },
    message: String,
    stack: String,
    cause: String,
    debugMeta: debugMetaSchema,
    stage: String,
    provider: String,
    code: String,
    statusCode: Number,
    email: String,
    username: String,
    meta: Schema.Types.Mixed,
  },
  { timestamps: true }
);

export const LogsError =
  models.LogsError || model<TLogsErrorModel>('LogsError', logsErrorSchema);
