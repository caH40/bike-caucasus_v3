import { errorLogger } from '@/errors/error';
import { handlerErrorDB } from './mongodb/error';
import { DistanceModel } from '@/database/mongodb/Models/Distance';
import { deserializeDistance } from '@/libs/utils/deserialization/distance';
import { getCoordStart } from '@/libs/utils/track';
import { parseGPX } from '@/libs/utils/parse-gpx';
import { getTrackStatsFromTrackData } from '@/libs/utils/track-data';
import { parseGPXTrack } from '@/libs/utils/track-parse';
import { distanceDto } from '@/dto/distance';
import { ModeratorActionLogService } from './ModerationActionLog';

// types
import { TDistance } from '@/types/models.interface';
import {
  DebugMeta,
  ServerResponse,
  TPutDistanceServiceParams,
  TServiceEntity,
} from '@/types/index.interface';
import { TDistanceDto } from '@/types/dto.types';
import slugify from 'slugify';
import { getNextSequenceValue } from './sequence';
import { FileUploadService } from './FileUpload';
import { Cloud } from './cloud';

/**
 * Класс работы с дистанций для заездов чемпионата.
 */
export class DistanceService {
  private errorLogger;
  private handlerErrorDB;
  private entity: TServiceEntity;

  constructor() {
    this.errorLogger = errorLogger;
    this.handlerErrorDB = handlerErrorDB;
    this.entity = 'distance';
  }

  /**
   * Получение запрашиваемой дистанции.
   */
  public async get({
    urlSlug,
    debugMeta,
  }: {
    urlSlug: string;
    debugMeta?: DebugMeta;
  }): Promise<ServerResponse<TDistanceDto | null>> {
    try {
      const distanceDB = await DistanceModel.findOne({ urlSlug }).lean<TDistance>();

      if (!distanceDB) {
        throw new Error(`Не найдена дистанция с urlSlug: ${urlSlug}`);
      }

      return {
        data: distanceDto(distanceDB),
        ok: true,
        message: 'Все дистанции для чемпионатов',
      };
    } catch (error) {
      this.errorLogger(error, debugMeta);
      return this.handlerErrorDB(error);
    }
  }

  /**
   * Получение всех дистанций.
   */
  public async getAll(): Promise<ServerResponse<TDistanceDto[] | null>> {
    try {
      const distanceDB = await DistanceModel.find().lean<TDistance[]>();

      return {
        data: distanceDB.map((distance) => distanceDto(distance)),
        ok: true,
        message: 'Все дистанции для чемпионатов',
      };
    } catch (error) {
      this.errorLogger(error);
      return this.handlerErrorDB(error);
    }
  }

  /**
   * Создание дистанции для заездов чемпионатов.
   */
  public async create({
    creatorId,
    serializedData,
  }: {
    creatorId: string;
    serializedData: FormData;
  }): Promise<ServerResponse<null>> {
    const cloud = new Cloud();
    const promotedKeys: string[] = [];
    const temporaryKeys: string[] = [];
    let isSaved = false;

    try {
      const { name, description, trackGPXTicket, surfaceType, client } =
        deserializeDistance(serializedData);

      if (!trackGPXTicket) {
        throw new Error('Не передан upload-ticket для GPX-трека дистанции.');
      }

      const uploadService = new FileUploadService();
      const trackUpload = await uploadService.promoteUpload({
        ticket: trackGPXTicket,
        userId: creatorId,
        uploadKind: 'gpx',
        entity: 'distance',
        mode: 'create',
      });

      if (!trackUpload.ok || !trackUpload.data) {
        throw new Error(trackUpload.message);
      }

      promotedKeys.push(trackUpload.data.finalKey);
      temporaryKeys.push(trackUpload.data.tempKey);
      const trackGPXUrl = trackUpload.data.url;
      const gpxParsed = await parseGPX(trackGPXUrl);
      const coordStart = getCoordStart(gpxParsed.gpx.trk[0].trkseg[0].trkpt[0]);
      const trackGPX = { url: trackGPXUrl, coordStart };

      // GPX трек из облака.
      const trackData = await parseGPXTrack(trackGPX.url);

      // Расчетные данные по треку (расстояние, средний градиент и т.д.)
      const stats = getTrackStatsFromTrackData(trackData);

      // Генерация urlSlug.
      const urlSlug = await this.getUrlSlug(name);

      const response = await DistanceModel.create({
        creator: creatorId,
        urlSlug,
        name,
        description,
        trackGPX,
        surfaceType,
        isPublic: true,
        elevationProfile: trackData,
        isElevationProfileReady: !!trackData,
        ...stats,
      });

      isSaved = true;

      // Логирование действия.
      await ModeratorActionLogService.create({
        moderator: creatorId,
        changes: {
          description: `Создана дистанция с названием: "${response.name}"`,
          params: {
            name,
            description,
            trackGPXUrl,
            surfaceType,
          },
        },
        action: 'create',
        entity: this.entity,
        entityIds: response._id,
        client,
      });

      await Promise.all(temporaryKeys.map((prefix) => cloud.deleteFile({ prefix })));

      return {
        data: null,
        ok: true,
        message: 'Данные дистанции успешно сохранены в БД',
      };
    } catch (error) {
      if (!isSaved) {
        await Promise.all(
          promotedKeys.map((prefix) => cloud.deleteFile({ prefix }))
        );
      }

      this.errorLogger(error);
      return this.handlerErrorDB(error);
    }
  }

  /**
   * Создание urlSlug дистанции.
   */
  private async getUrlSlug(name: string): Promise<string> {
    const normalizedSlug = slugify(name, { lower: true, strict: true });

    const sequenceValue = await getNextSequenceValue('distance');
    return `${sequenceValue}-${normalizedSlug}`;
  }

  /**
   * Обновление дистанции для заездов чемпионатов.
   */
  public async put({
    serializedData,
    moderatorId,
  }: TPutDistanceServiceParams): Promise<ServerResponse<null>> {
    try {
      const { name, description, urlSlug, surfaceType, client } =
        deserializeDistance(serializedData);

      const distanceDB = await DistanceModel.findOneAndUpdate(
        { urlSlug },
        {
          $set: { name, description, surfaceType },
        }
      ).lean<TDistance>();

      if (!distanceDB) {
        throw new Error(`Не найдена дистанция с urlSlug: ${urlSlug}`);
      }

      // Логирование действия.
      await ModeratorActionLogService.create({
        moderator: moderatorId,
        changes: {
          description: `Обновлены данные дистанции с названием: "${distanceDB.name}"`,
          params: {
            urlSlug,
            name,
            description,
            surfaceType,
          },
        },
        action: 'update',
        entity: this.entity,
        entityIds: [distanceDB._id.toString()],
        client,
      });

      return {
        data: null,
        ok: true,
        message: 'Данные дистанции успешно сохранены в БД',
      };
    } catch (error) {
      this.errorLogger(error);
      return this.handlerErrorDB(error);
    }
  }

}
