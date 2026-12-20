import {
  CopyObjectCommand,
  GetObjectCommand,
  HeadObjectCommand,
  PutObjectCommand,
  S3Client,
} from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';
import { createHmac, randomUUID, timingSafeEqual } from 'node:crypto';

import { CloudConfig } from '@/configs/clouds';
import {
  IMAGE_MIME_TYPES,
  IMAGE_TEMP_PREFIX,
  IMAGE_TICKET_TTL_SECONDS,
  IMAGE_UPLOAD_EXPIRES_SECONDS,
  normalizeImageMime,
} from '@/constants/images';
import type { TImageMime } from '@/constants/images';
import {
  FILE_UPLOAD_KINDS,
  FILE_UPLOAD_ENTITIES,
  GPX_MIME_TYPE,
  getFileFinalPrefix,
  getFileUploadLimit,
  PDF_MIME_TYPE,
} from '@/constants/uploads';
import type { TFileUploadEntity, TFileUploadKind } from '@/constants/uploads';
import { errorLogger } from '@/errors/error';
import { parseGPX } from '@/libs/utils/parse-gpx';
import { handlerErrorDB } from '@/services/mongodb/error';
import { ErrorCustom } from './Error';

import type { ServerResponse } from '@/types/index.interface';
import type {
  TImagePromoted,
  TImageUploadGrant,
  TImageUploadMode,
  TImageUploaded,
} from '@/types/image-upload';

type TFileUploadMime = TImageMime | typeof PDF_MIME_TYPE | typeof GPX_MIME_TYPE;

type TFileUploadTicketPayload = {
  version: 3;
  kind: 'file-upload';
  userId: string;
  uploadKind: TFileUploadKind;
  entity: TFileUploadEntity;
  mode: TImageUploadMode;
  scopeId?: string;
  tempKey: string;
  mime: TFileUploadMime;
  size: number;
  expiresAt: number;
};

export type TCreateFileUploadParams = {
  userId: string;
  uploadKind: TFileUploadKind;
  entity: TFileUploadEntity;
  mode: TImageUploadMode;
  scopeId?: string;
  contentType: string;
  size: number;
};

export type TPromoteFileUploadParams = {
  ticket: string;
  userId: string;
  uploadKind: TFileUploadKind;
  entity: TFileUploadEntity;
  mode: TImageUploadMode;
  scopeId?: string;
};

/**
 * Прямая загрузка файлов в облако с временным хранением.
 */
export class FileUploadService {
  private s3: S3Client;
  private bucketName: string;
  private urlPrefix: string;

  constructor() {
    const cloudConfig = new CloudConfig();
    const config = cloudConfig.get('vk');

    if (!config) {
      throw new ErrorCustom('Не получена конфигурация облака VK.', 500);
    }

    this.s3 = new S3Client({
      ...config,
      requestChecksumCalculation: 'WHEN_REQUIRED',
      responseChecksumValidation: 'WHEN_REQUIRED',
    });
    this.bucketName = cloudConfig.bucketName;
    this.urlPrefix = cloudConfig.urlSuffix;
  }

  /**
   * Создаёт подписанный upload-ticket и разрешение на прямую загрузку в облако.
   */
  public async createUpload(
    params: TCreateFileUploadParams
  ): Promise<ServerResponse<TImageUploadGrant>> {
    try {
      const { userId, uploadKind, entity, mode, scopeId, contentType, size } = params;
      const mime: TFileUploadMime | null =
        uploadKind === 'image'
          ? normalizeImageMime(contentType)
          : uploadKind === 'pdf' && contentType === PDF_MIME_TYPE
            ? PDF_MIME_TYPE
            : uploadKind === 'gpx' && contentType === GPX_MIME_TYPE
              ? GPX_MIME_TYPE
              : null;

      if (!mime) {
        throw new ErrorCustom(
          uploadKind === 'pdf'
            ? 'Поддерживаются только PDF-файлы.'
            : uploadKind === 'gpx'
              ? 'Поддерживаются только GPX-файлы.'
              : 'Поддерживаются только изображения JPG, PNG и WebP.',
          400
        );
      }

      if (!(FILE_UPLOAD_KINDS as readonly string[]).includes(uploadKind)) {
        throw new ErrorCustom('Некорректный вид загружаемого файла.', 400);
      }

      const maxSizeBytes = getFileUploadLimit(uploadKind);

      if (!Number.isInteger(size) || size <= 0 || size > maxSizeBytes) {
        throw new ErrorCustom(
          `Размер файла не должен превышать ${Math.floor(maxSizeBytes / 1024 / 1024)} МБ.`,
          400
        );
      }

      if (!(FILE_UPLOAD_ENTITIES as readonly string[]).includes(entity)) {
        throw new ErrorCustom('Некорректный тип сущности для загрузки файла.', 400);
      }

      if (mode !== 'create' && mode !== 'edit') {
        throw new ErrorCustom('Некорректный сценарий загрузки файла.', 400);
      }

      if (mode === 'edit' && !scopeId) {
        throw new ErrorCustom('Не передан идентификатор редактируемой сущности.', 400);
      }

      if (!getFileFinalPrefix(uploadKind, entity)) {
        throw new ErrorCustom('Загрузка этого вида файла для сущности не поддерживается.', 400);
      }

      const uploadId = randomUUID();
      const extension =
        mime === PDF_MIME_TYPE ? 'pdf' : mime === GPX_MIME_TYPE ? 'gpx' : IMAGE_MIME_TYPES[mime];
      const tempKey = `${IMAGE_TEMP_PREFIX}${uploadId}.${extension}`;
      const now = Date.now();
      const expiresAt = Math.floor(now / 1000) + IMAGE_TICKET_TTL_SECONDS;
      const payload: TFileUploadTicketPayload = {
        version: 3,
        kind: 'file-upload',
        userId,
        uploadKind,
        entity,
        mode,
        scopeId: mode === 'edit' ? scopeId : undefined,
        tempKey,
        mime,
        size,
        expiresAt,
      };
      const ticket = this.createTicket(payload);

      const uploadUrl = await getSignedUrl(
        this.s3,
        new PutObjectCommand({
          Bucket: this.bucketName,
          Key: tempKey,
          ContentType: mime,
          ContentLength: size,
        }),
        { expiresIn: IMAGE_UPLOAD_EXPIRES_SECONDS }
      );

      return {
        data: {
          ticket,
          uploadUrl,
          headers: { 'Content-Type': mime },
          uploadExpiresAt: now + IMAGE_UPLOAD_EXPIRES_SECONDS * 1000,
          ticketExpiresAt: expiresAt * 1000,
          maxSizeBytes,
        },
        ok: true,
        message: 'Разрешение на загрузку файла получено.',
      };
    } catch (error) {
      errorLogger(error);
      return { ...handlerErrorDB(error), data: null };
    }
  }

  /**
   * Проверяет загруженный объект и подтверждает владение upload-ticket.
   */
  public async completeUpload({
    ticket,
    userId,
  }: {
    ticket: string;
    userId: string;
  }): Promise<ServerResponse<TImageUploaded>> {
    try {
      const payload = this.readTicket(ticket, userId);
      await this.assertUploadedObject(payload);

      return {
        data: { ticket },
        ok: true,
        message: 'Файл загружен в облако.',
      };
    } catch (error) {
      errorLogger(error);
      return { ...handlerErrorDB(error), data: null };
    }
  }

  /**
   * Переносит изображение из временного хранилища в постоянное.
   * Временный объект удаляется вызывающим кодом после сохранения сущности.
   */
  public async promoteUpload({
    ticket,
    userId,
    uploadKind,
    entity,
    mode,
    scopeId,
  }: TPromoteFileUploadParams): Promise<ServerResponse<TImagePromoted>> {
    try {
      const payload = this.readTicket(ticket, userId);

      if (payload.uploadKind !== uploadKind) {
        throw new ErrorCustom('Upload-ticket выдан для другого вида файла.', 403);
      }

      if (payload.entity !== entity) {
        throw new ErrorCustom('Upload-ticket выдан для другой сущности.', 403);
      }

      if (payload.mode !== mode) {
        throw new ErrorCustom('Upload-ticket выдан для другого сценария загрузки.', 403);
      }

      if (mode === 'edit' && payload.scopeId !== scopeId) {
        throw new ErrorCustom('Upload-ticket выдан для другой редактируемой записи.', 403);
      }

      await this.assertUploadedObject(payload, false);
      const finalPrefix = getFileFinalPrefix(payload.uploadKind, payload.entity);

      if (!finalPrefix) {
        throw new ErrorCustom('Загрузка этого вида файла для сущности не поддерживается.', 400);
      }

      const extension =
        payload.mime === PDF_MIME_TYPE
          ? 'pdf'
          : payload.mime === GPX_MIME_TYPE
            ? 'gpx'
            : IMAGE_MIME_TYPES[payload.mime];
      const finalKey = `${finalPrefix}${randomUUID()}.${extension}`;

      await this.s3.send(
        new CopyObjectCommand({
          Bucket: this.bucketName,
          CopySource: encodeURIComponent(`${this.bucketName}/${payload.tempKey}`),
          Key: finalKey,
          ACL: 'public-read',
          ContentType: payload.mime,
          CacheControl: 'public,max-age=31536000,immutable',
          MetadataDirective: 'REPLACE',
        })
      );

      return {
        data: {
          url: `${this.urlPrefix}${finalKey}`,
          finalKey,
          tempKey: payload.tempKey,
        },
        ok: true,
        message: 'Файл опубликован в облаке.',
      };
    } catch (error) {
      errorLogger(error);
      return { ...handlerErrorDB(error), data: null };
    }
  }

  /**
   * Проверяет размер и сигнатуру файла во временном хранилище.
   */
  private async assertUploadedObject(
    payload: TFileUploadTicketPayload,
    validateFull = true
  ): Promise<void> {
    let contentLength: number | undefined;

    try {
      const head = await this.s3.send(
        new HeadObjectCommand({
          Bucket: this.bucketName,
          Key: payload.tempKey,
        })
      );
      contentLength = head.ContentLength;
    } catch (error) {
      if (
        (error as { $metadata?: { httpStatusCode?: number } })?.$metadata?.httpStatusCode === 404
      ) {
        throw new ErrorCustom('Загруженный файл не найден. Загрузите его снова.', 400);
      }

      throw error;
    }

    if (contentLength !== payload.size) {
      throw new ErrorCustom('Размер загруженного файла не совпадает с заявленным.', 400);
    }

    if (payload.uploadKind === 'gpx') {
      const gpxResponse = await this.s3.send(
        new GetObjectCommand({
          Bucket: this.bucketName,
          Key: payload.tempKey,
          ...(validateFull ? {} : { Range: 'bytes=0-4095' }),
        })
      );

      if (!validateFull) {
        const gpxHeader = await gpxResponse.Body?.transformToByteArray();
        if (!gpxHeader || !detectGpxHeader(gpxHeader)) {
          throw new ErrorCustom('Загруженный файл не является GPX-треком.', 400);
        }

        return;
      }

      try {
        const gpxText = await gpxResponse.Body?.transformToString();
        const gpx = gpxText ? await parseGPX(gpxText) : null;

        if (!gpx?.gpx?.trk?.[0]?.trkseg?.[0]?.trkpt?.length) {
          throw new Error('Не найден трек GPX.');
        }
      } catch {
        throw new ErrorCustom('Загруженный файл не является корректным GPX-треком.', 400);
      }

      return;
    }

    const isPdf = payload.uploadKind === 'pdf';
    const response = await this.s3.send(
      new GetObjectCommand({
        Bucket: this.bucketName,
        Key: payload.tempKey,
        Range: isPdf ? 'bytes=0-1023' : 'bytes=0-15',
      })
    );
    const header = await response.Body?.transformToByteArray();

    if (isPdf) {
      if (!header || !detectPdfMime(header)) {
        throw new ErrorCustom('Загруженный файл не является PDF-документом.', 400);
      }

      return;
    }

    const detectedMime = header ? detectImageMime(header) : null;

    if (!detectedMime) {
      throw new ErrorCustom('Загруженный файл не является изображением JPG, PNG или WebP.', 400);
    }

    if (detectedMime !== payload.mime) {
      throw new ErrorCustom('Формат загруженного изображения не совпадает с заявленным.', 400);
    }
  }

  /**
   * Создаёт HMAC-подпись для данных upload-ticket.
   */
  private createTicket(payload: TFileUploadTicketPayload): string {
    const encoded = Buffer.from(JSON.stringify(payload)).toString('base64url');
    const signature = createHmac('sha256', this.getTicketSecret())
      .update(`file-upload.${encoded}`)
      .digest('base64url');

    return `${encoded}.${signature}`;
  }

  /**
   * Проверяет подпись, срок действия и владельца upload-ticket.
   */
  private readTicket(ticket: string, userId: string): TFileUploadTicketPayload {
    const parts = ticket?.split('.');

    if (!parts || parts.length !== 2) {
      throw new ErrorCustom('Некорректный upload-ticket.', 400);
    }

    const [encoded, signature] = parts;
    const expectedSignature = createHmac('sha256', this.getTicketSecret())
      .update(`file-upload.${encoded}`)
      .digest('base64url');
    const signatureBuffer = Buffer.from(signature);
    const expectedBuffer = Buffer.from(expectedSignature);

    if (
      signatureBuffer.length !== expectedBuffer.length ||
      !timingSafeEqual(signatureBuffer, expectedBuffer)
    ) {
      throw new ErrorCustom('Подпись upload-ticket недействительна.', 400);
    }

    let payload: unknown;

    try {
      payload = JSON.parse(Buffer.from(encoded, 'base64url').toString('utf8'));
    } catch {
      throw new ErrorCustom('Не удалось прочитать upload-ticket.', 400);
    }

    if (!this.isTicketPayload(payload)) {
      throw new ErrorCustom('Некорректные данные upload-ticket.', 400);
    }

    if (payload.userId !== userId) {
      throw new ErrorCustom('Upload-ticket принадлежит другому пользователю.', 403);
    }

    if (payload.expiresAt * 1000 <= Date.now()) {
      throw new ErrorCustom('Срок действия загрузки истёк. Загрузите файл снова.', 400);
    }

    if (!payload.tempKey.startsWith(IMAGE_TEMP_PREFIX)) {
      throw new ErrorCustom('Некорректный путь загрузки файла.', 400);
    }

    return payload;
  }

  /**
   * Проверяет структуру данных внутри подписанного upload-ticket.
   */
  private isTicketPayload(value: unknown): value is TFileUploadTicketPayload {
    if (!value || typeof value !== 'object') {
      return false;
    }

    const payload = value as Partial<TFileUploadTicketPayload>;
    const entities = FILE_UPLOAD_ENTITIES as readonly string[];
    const kinds = FILE_UPLOAD_KINDS as readonly string[];

    return (
      payload.version === 3 &&
      payload.kind === 'file-upload' &&
      typeof payload.userId === 'string' &&
      typeof payload.uploadKind === 'string' &&
      kinds.includes(payload.uploadKind) &&
      typeof payload.entity === 'string' &&
      entities.includes(payload.entity) &&
      (payload.mode === 'create' || payload.mode === 'edit') &&
      (payload.scopeId === undefined || typeof payload.scopeId === 'string') &&
      typeof payload.tempKey === 'string' &&
      typeof payload.mime === 'string' &&
      (payload.mime === PDF_MIME_TYPE ||
        payload.mime === GPX_MIME_TYPE ||
        Object.hasOwn(IMAGE_MIME_TYPES, payload.mime)) &&
      typeof payload.size === 'number' &&
      Number.isInteger(payload.size) &&
      typeof payload.expiresAt === 'number'
    );
  }

  /**
   * Секрет для подписи upload-ticket с доменным разделением от других подписей.
   */
  private getTicketSecret(): string {
    const secret =
      process.env.FILE_UPLOAD_SECRET ||
      process.env.IMAGE_UPLOAD_SECRET ||
      process.env.TRAIL_IMAGE_UPLOAD_SECRET ||
      process.env.BETTER_AUTH_SECRET ||
      process.env.NEXTAUTH_SECRET;

    if (!secret) {
      throw new ErrorCustom('Не настроен секрет для подписи загрузок файлов.', 500);
    }

    return secret;
  }
}

/**
 * Определяет формат изображения по первым байтам файла.
 */
function detectImageMime(bytes: Uint8Array): TImageMime | null {
  const isJpeg =
    bytes.length >= 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff;
  const isPng =
    bytes.length >= 8 &&
    bytes[0] === 0x89 &&
    bytes[1] === 0x50 &&
    bytes[2] === 0x4e &&
    bytes[3] === 0x47 &&
    bytes[4] === 0x0d &&
    bytes[5] === 0x0a &&
    bytes[6] === 0x1a &&
    bytes[7] === 0x0a;
  const isWebp =
    bytes.length >= 12 &&
    String.fromCharCode(...bytes.slice(0, 4)) === 'RIFF' &&
    String.fromCharCode(...bytes.slice(8, 12)) === 'WEBP';

  if (isJpeg) {
    return 'image/jpeg';
  }

  if (isPng) {
    return 'image/png';
  }

  if (isWebp) {
    return 'image/webp';
  }

  return null;
}

/**
 * Проверяет наличие сигнатуры PDF в начале файла (допустимо до 1024 байт).
 */
function detectPdfMime(bytes: Uint8Array): boolean {
  return Buffer.from(bytes).subarray(0, 1024).toString('latin1').includes('%PDF-');
}

/**
 * Проверяет наличие корневого тега GPX в начале файла.
 */
function detectGpxHeader(bytes: Uint8Array): boolean {
  return /<\s*gpx(?:\s|>)/i.test(Buffer.from(bytes).toString('utf8'));
}
