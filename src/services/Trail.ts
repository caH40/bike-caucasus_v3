import mongoose, { ObjectId } from 'mongoose';
import slugify from 'slugify';

import { Trail as TrailModel } from '@/database/mongodb/Models/Trail';

import { dtoTrail, dtoTrails } from '@/dto/trail';
import { errorLogger } from '@/errors/error';
import { handlerErrorDB } from './mongodb/error';
import { deserializeTrailCreate } from '@/libs/utils/deserialization/trail';
import { getHashtags } from '@/libs/utils/text';
import { getNextSequenceValue } from './sequence';
import type {
  DebugMeta,
  ServerResponse,
  TBlockInputInfo,
  TClientMeta,
  TServiceEntity,
} from '@/types/index.interface';
import type { TAuthorFromUser, TTrailDocument } from '@/types/models.interface';
import type { TNewsInteractiveDto, TTrailDto } from '@/types/dto.types';
import { ErrorCustom } from './Error';
import { User } from '@/database/mongodb/Models/User';
import { serviceGetInteractiveToDto } from '@/dto/news';
import { Comment as CommentModel } from '@/database/mongodb/Models/Comment';
// import { millisecondsIn3Days } from '@/constants/date';
import { Cloud } from './cloud';
import { fileNameFormUrl } from '@/constants/regex';
import { ModeratorActionLogService } from './ModerationActionLog';
import { getTrackStatsFromTrackData } from '@/libs/utils/track-data';
import { parseGPXTrack } from '@/libs/utils/track-parse';
import { FileUploadService } from './FileUpload';
import { parseTrailLocationData } from './City';

type TTrailBlockForSave = {
  text: string;
  image?: string | null;
  imageTitle: string;
  position: number;
  title?: string;
  video?: string;
};

/**
 * Оставляет в блоке маршрута только сохраняемые в БД поля.
 */
function getTrailBlockForSave(block: TBlockInputInfo, image: string | null): TTrailBlockForSave {
  return {
    text: block.text,
    image,
    imageTitle: block.imageTitle,
    position: block.position,
    title: block.title,
    video: block.video,
  };
}

/**
 * Сервисы работы с велосипедными маршрутами.
 */
export class Trail {
  private errorLogger: (error: unknown, debugMeta?: DebugMeta) => Promise<void>;
  private handlerErrorDB: (error: unknown) => ServerResponse<null>;  
  private entity: TServiceEntity;

  constructor() {
    this.errorLogger = errorLogger;
    this.handlerErrorDB = handlerErrorDB;
    this.entity = 'trail';
  }

  /**
   * Получить информацию о велосипедном маршруте по его идентификатору.
   *
   * @param idDB - Идентификатор маршрута в базе данных.
   * @returns Объект с данными маршрута или сообщением об ошибке.
   */
  public async getOne({
    urlSlug,
    idUserDB,
    debugMeta,
  }: {
    urlSlug: string;
    idUserDB: string | undefined;
    debugMeta?: DebugMeta;
  }): Promise<ServerResponse<TTrailDto | null>> {
    try {
      // Получаем информацию о маршруте из БД.
      const trailDB = await TrailModel.findOne({
        urlSlug,
      })
        .populate({
          path: 'author',
          select: [
            'id',
            'person.firstName',
            'person.lastName',
            'person.patronymic',
            'provider.image',
            'imageFromProvider',
            'image',
          ],
        }) // Получаем информацию об авторе маршрута
        // .populate({ path: 'comments' }) // Нет модели/описания типов.
        .lean<
          Omit<TTrailDocument, 'author'> & { author: TAuthorFromUser } & {
            isLikedByUser: boolean;
            commentsCount: number;
          }
        >();

      // Если маршрут не найден, генерируем исключение.
      if (!trailDB) {
        throw new ErrorCustom(`Не найден маршрут с urlSlug:${urlSlug}`, 404);
      }

      if (idUserDB) {
        trailDB.isLikedByUser = trailDB.likedBy.some((like) => String(like) === idUserDB);
      }

      trailDB.likedBy = []; // Не нужны на клиенте Id тех кто лайкал.

      const commentsDB = await CommentModel.find({
        document: { _id: String(trailDB._id), type: 'trail' },
      });
      trailDB.commentsCount = commentsDB.length;

      // GPX трек из облака.
      const trackData = await parseGPXTrack(trailDB.trackGPX);
      // Расчетные данные по треку (расстояние, средний градиент и т.д.)
      const distanceStats = getTrackStatsFromTrackData(trackData);

      const trailAfterDto = dtoTrail(trailDB, distanceStats);

      // Возвращаем информацию о маршруте и успешный статус.
      return {
        data: trailAfterDto,
        ok: true,
        message: `Данные маршрута с urlSlug:${urlSlug}`,
      };
    } catch (error) {
      // Если произошла ошибка, логируем ее и возвращаем сообщение об ошибке.
      this.errorLogger(error, debugMeta);
      return this.handlerErrorDB(error);
    }
  }

  /**
   * Удаление Маршрута.
   * @param urlSlug - Последняя часть url страницы с маршрутом
   */
  public async delete({
    urlSlug,
    moderator,
    client,
  }: {
    urlSlug: string;
    moderator: string;
    client: TClientMeta;
  }): Promise<ServerResponse<null>> {
    try {
      // Проверка есть ли такой Маршрут в БД.
      const trailDBForDelete: TTrailDocument | null = await TrailModel.findOne({ urlSlug });
      if (!trailDBForDelete) {
        throw new Error(`Маршрут с urlSlug:${urlSlug} не найден в БД`);
      }

      // Экземпляр сервиса работы с Облаком
      const cloud = new Cloud();
      // Удаление всех файлов новости с Облака.
      await cloud.deleteFile({
        prefix: trailDBForDelete.poster.replace(fileNameFormUrl, '$1'),
      });
      await cloud.deleteFile({
        prefix: trailDBForDelete.trackGPX.replace(fileNameFormUrl, '$1'),
      });
      for (const block of trailDBForDelete.blocks) {
        if (block.image) {
          await cloud.deleteFile({ prefix: block.image.replace(fileNameFormUrl, '$1') });
        }
      }

      const newsDeleted: { acknowledged: boolean; deletedCount: number } =
        await trailDBForDelete.deleteOne();

      if (!newsDeleted.acknowledged || newsDeleted.deletedCount === 0) {
        throw new Error('Ошибка при удалении маршрута с БД!');
      }

      // Логирование действия.
      await ModeratorActionLogService.create({
        moderator,
        changes: {
          description: `Удаление маршрута: "${trailDBForDelete.title}"`,
          params: {
            urlSlug,
            moderator,
          },
        },
        action: 'delete',
        entity: this.entity,
        entityIds: [trailDBForDelete._id.toString()],
        client,
      });

      return {
        data: null,
        ok: true,
        message: 'Маршрут удалён!',
      };
    } catch (error) {
      this.errorLogger(error); // логирование
      return this.handlerErrorDB(error);
    }
  }

  /**
   * Подсчет просмотров Маршрута.
   * @param urlSlug - Последняя часть url страницы с маршрутом
   */
  public async countView(urlSlug: string): Promise<void> {
    try {
      await TrailModel.findOneAndUpdate<TTrailDocument>(
        { urlSlug },
        { $inc: { 'count.views': 1 } }
      );
    } catch (error) {
      errorLogger(error);
    }
  }

  public async getMany({
    bikeType,
    region,
    difficultyLevel,
    idUserDB,
    search,
  }: {
    bikeType?: string | null;
    region?: string | null;
    difficultyLevel?: string | null;
    idUserDB?: string;
    search?: string; // Ключевое слово по которому происходит поиск маршрутов.
  }): Promise<ServerResponse<TTrailDto[] | null>> {
    try {
      // Формирование строки для запроса маршрутов из БД.
      const query = {} as { bikeType?: string; region?: string; difficultyLevel?: string };
      if (bikeType) {
        query.bikeType = bikeType;
      }
      if (region) {
        query.region = region;
      }
      if (difficultyLevel) {
        query.difficultyLevel = difficultyLevel;
      }

      // Регулярное выражение для поиска маршрута в котором есть ключевое слово search.
      const regex = new RegExp(search || '', 'i'); // 'i' флаг делает поиск регистронезависимым

      // Получаем информацию о маршруте из БД.
      const trailsDB = await TrailModel.find({
        ...query,
        $or: [
          { title: { $regex: regex } },
          { region: { $regex: regex } },
          { startLocation: { $regex: regex } },
          { turnLocation: { $regex: regex } },
          { finishLocation: { $regex: regex } },
          { 'blocks.text': { $regex: regex } },
          { 'blocks.title': { $regex: regex } },
          { hashtags: { $regex: regex } },
        ],
      })
        .populate({
          path: 'author',
          select: [
            'id',
            'likedBy',
            'person.firstName',
            'person.patronymic',
            'person.lastName',
            'provider.image',
            'imageFromProvider',
            'image',
          ],
        }) // Получаем информацию об авторе маршрута
        // .populate({ path: 'comments' }) // Нет модели/описания типов.
        .lean<
          (Omit<TTrailDocument, 'author'> & { author: TAuthorFromUser } & {
            isLikedByUser: boolean;
            commentsCount: number;
          })[]
        >();

      // Фильтрация найденных маршрутов по ключевому слову search.
      // const trailsFiltered = trailsDB.filter((trail) =>
      //   trail.title.toLocaleLowerCase().includes(search.toLocaleLowerCase())
      // );

      if (idUserDB) {
        trailsDB.forEach((trail) => {
          trail.isLikedByUser = trail.likedBy.some((like) => String(like) === idUserDB);
          trail.likedBy = []; // Не нужны на клиенте Id тех кто лайкал.
        });
      } else {
        trailsDB.forEach((trail) => (trail.likedBy = [])); // Не нужны на клиенте Id тех кто лайкал.
      }

      for (const trail of trailsDB) {
        const commentsDB = await CommentModel.find({
          document: { _id: String(trail._id), type: 'trail' },
        });
        trail.commentsCount = commentsDB.length;
      }

      // Возвращаем информацию о маршруте и успешный статус.
      return {
        data: dtoTrails(trailsDB),
        ok: true,
        message: 'Маршруты из БД.',
      };
    } catch (error) {
      // Если произошла ошибка, логируем ее и возвращаем сообщение об ошибке.
      this.errorLogger(error);
      return this.handlerErrorDB(error);
    }
  }

  /**
   * Создание нового маршрута (trail).
   */
  public async post({
    formData,
    author,
  }: {
    formData: FormData;
    author: string;
  }): Promise<ServerResponse<null>> {
    const cloud = new Cloud();
    const promotedKeys: string[] = [];
    const temporaryKeys: string[] = [];
    let isSaved = false;

    try {
      // Десериализация данных, полученных с клиента.
      const trail = deserializeTrailCreate(formData);
      const startLocationData = parseTrailLocationData(trail.startLocationData);
      const turnLocationData = parseTrailLocationData(trail.turnLocationData);
      const finishLocationData = parseTrailLocationData(trail.finishLocationData);

      const uploadService = new FileUploadService();
      const usedTickets = new Set<string>();
      const uploadPosterTicket = trail.posterTicket;

      if (!uploadPosterTicket) {
        throw new Error('Не передан upload-ticket для изображения обложки маршрута.');
      }

      const posterUpload = await uploadService.promoteUpload({
        ticket: uploadPosterTicket,
        userId: author,
        uploadKind: 'image',
        entity: 'trail',
        mode: 'create',
      });

      if (!posterUpload.ok || !posterUpload.data) {
        throw new Error(posterUpload.message);
      }

      usedTickets.add(uploadPosterTicket);
      promotedKeys.push(posterUpload.data.finalKey);
      temporaryKeys.push(posterUpload.data.tempKey);
      const poster = posterUpload.data.url;

      const trackTicket = trail.trackTicket;

      if (!trackTicket) {
        throw new Error('Не передан upload-ticket для GPX-трека маршрута.');
      }

      if (usedTickets.has(trackTicket)) {
        throw new Error('Один upload-ticket передан для нескольких файлов.');
      }

      const trackUpload = await uploadService.promoteUpload({
        ticket: trackTicket,
        userId: author,
        uploadKind: 'gpx',
        entity: 'trail',
        mode: 'create',
      });

      if (!trackUpload.ok || !trackUpload.data) {
        throw new Error(trackUpload.message);
      }

      usedTickets.add(trackTicket);
      promotedKeys.push(trackUpload.data.finalKey);
      temporaryKeys.push(trackUpload.data.tempKey);
      const trackGPX = trackUpload.data.url;

      // Сохранение изображений из текстовых блоков.
      const blocksForSave: TTrailBlockForSave[] = [];

      for (const block of trail.blocks) {
        let image: string | null = null;

        if (block.imageTicket) {
          if (usedTickets.has(block.imageTicket)) {
            throw new Error('Один upload-ticket передан для нескольких изображений.');
          }

          const blockUpload = await uploadService.promoteUpload({
            ticket: block.imageTicket,
            userId: author,
            uploadKind: 'image',
            entity: 'trail',
            mode: 'create',
          });

          if (!blockUpload.ok || !blockUpload.data) {
            throw new Error(blockUpload.message);
          }

          usedTickets.add(block.imageTicket);
          promotedKeys.push(blockUpload.data.finalKey);
          temporaryKeys.push(blockUpload.data.tempKey);
          image = blockUpload.data.url;
        }

        blocksForSave.push(getTrailBlockForSave(block, image));
      }

      // Замена строки на массив хэштегов.
      const hashtags = getHashtags(trail.hashtags);

      // Создание slug из title для url страницы маршрута.
      const sequenceValue = await getNextSequenceValue('trail');
      const stringRaw = `${sequenceValue}-${trail.region}-${trail.title}`;
      const urlSlug = slugify(stringRaw, { lower: true, strict: true });

      const response = await TrailModel.create({
        title: trail.title,
        region: trail.region,
        difficultyLevel: trail.difficultyLevel,
        startLocation: trail.startLocation,
        turnLocation: trail.turnLocation,
        finishLocation: trail.finishLocation,
        ...(startLocationData !== undefined ? { startLocationData } : {}),
        ...(turnLocationData !== undefined ? { turnLocationData } : {}),
        ...(finishLocationData !== undefined ? { finishLocationData } : {}),
        distance: trail.distance,
        ascent: trail.ascent,
        garminConnect: trail.garminConnect,
        komoot: trail.komoot,
        bikeType: trail.bikeType,
        hashtags,
        blocks: blocksForSave,
        poster,
        author,
        urlSlug,
        trackGPX,
      });

      if (!response._id) {
        throw new Error('Маршрут не сохранился в БД!');
      }

      isSaved = true;

      // Логирование действия.
      await ModeratorActionLogService.create({
        moderator: author,
        changes: {
          description: `Создание нового маршрута: "${response.title}"`,
          params: {
            formData: 'Данные создаваемого маршрута в формате FormData',
            author,
          },
        },
        action: 'create',
        entity: this.entity,
        entityIds: [response._id.toString()],
        client: trail.client,
      });
    } catch (error) {
      if (!isSaved) {
        await Promise.all(
          promotedKeys.map((prefix) => cloud.deleteFile({ prefix }))
        );
      }

      this.errorLogger(error);
      return this.handlerErrorDB(error);
    }

    await Promise.all(temporaryKeys.map((prefix) => cloud.deleteFile({ prefix })));

    return { data: null, ok: true, message: 'Маршрут сохранен в БД!' };
  }

  /**
   * Обрабатывает лайк или снятие лайка Маршрута пользователем.
   * @param {Object} params - Объект с параметрами.
   * @param {string} params.idUserDB - Идентификатор пользователя в базе данных.
   * @param {string} params.idNews - Идентификатор новости в базе данных.
   * @returns {Promise<ServerResponse<any>>} - Результат операции учета лайка.
   */
  public async countLike({
    idUserDB,
    idTrail,
  }: {
    idUserDB: string;
    idTrail: string;
  }): Promise<ServerResponse<any>> {
    try {
      // Проверка существует ли пользователь в БД с таким ID (может лишняя проверка)?
      const userDB = await User.findOne({ _id: idUserDB });
      if (!userDB) {
        throw new Error(`Не найден пользователь с _id:${userDB}`);
      }

      const trailDB: TTrailDocument | null = await TrailModel.findOne({ _id: idTrail });
      if (!trailDB) {
        throw new Error(`Маршрут не найден с _id:${idTrail}`);
      }

      const idUserDBObj = new mongoose.Types.ObjectId(idUserDB);

      if (trailDB.likedBy.includes(idUserDBObj)) {
        const userIndex = trailDB.likedBy.indexOf(idUserDBObj);
        trailDB.likedBy.splice(userIndex, 1);
        trailDB.count.likes = trailDB.likedBy.length;
      } else {
        trailDB.likedBy.push(idUserDBObj);
        trailDB.count.likes = trailDB.likedBy.length;
      }

      await trailDB.save();

      return {
        data: null,
        ok: true,
        message: `Учет лайка от пользователя _id:${idUserDB}`,
      };
    } catch (error) {
      this.errorLogger(error); // логирование
      return this.handlerErrorDB(error);
    }
  }

  /**
   * Сервис получения данных для интерактивного блока маршрута idTrail.
   */
  public async getInteractive({
    idTrail,
    idUserDB,
  }: {
    idTrail: string;
    idUserDB: string | undefined;
  }): Promise<ServerResponse<null | TNewsInteractiveDto>> {
    try {
      const trailDB = await TrailModel.findOne(
        { _id: idTrail },
        { count: true, likedBy: true }
      ).lean<{
        count: {
          views: number;
          likes: number;
          shares: number;
        };
        likedBy: ObjectId[];
      }>();

      if (!trailDB) {
        throw new Error(`Не найдена запрашиваемая новость с _id:${idTrail}`);
      }

      // isLikedByUser поставил или нет пользователь лайк данной новости
      const isLikedByUser = trailDB.likedBy.some((like) => String(like) === idUserDB);

      const commentsDB = await CommentModel.find({ document: { _id: idTrail, type: 'trail' } });
      const commentsCount = commentsDB.length;

      return {
        data: serviceGetInteractiveToDto(
          { viewsCount: trailDB.count.views, likesCount: trailDB.count.likes },
          isLikedByUser,
          commentsCount
        ),
        ok: true,
        message: `Запрашиваемый маршрут с _id:${idTrail}`,
      };
    } catch (error) {
      this.errorLogger(error); // логирование
      return this.handlerErrorDB(error);
    }
  }

  /**
   * Сервис получения данных для интерактивного блока маршрута idTrail.
   */
  public async put({
    formData,
    moderator,
  }: {
    formData: FormData;
    moderator: string;
  }): Promise<ServerResponse<null>> {
    const cloud = new Cloud();
    const promotedKeys: string[] = [];
    const temporaryKeys: string[] = [];
    const obsoleteFileUrls: string[] = [];
    let isSaved = false;

    try {
      // Десериализация данных, полученных с клиента.
      const trail = deserializeTrailCreate(formData);
      const startLocationData = parseTrailLocationData(trail.startLocationData);
      const turnLocationData = parseTrailLocationData(trail.turnLocationData);
      const finishLocationData = parseTrailLocationData(trail.finishLocationData);

      const trailDB = await TrailModel.findOne(
        { urlSlug: trail.urlSlug },
        { poster: true, trackGPX: true, blocks: true, _id: false }
      ).lean<{
        poster?: string | null;
        trackGPX?: string | null;
        blocks?: { image?: string | null; position: number }[];
      }>();

      if (!trailDB) {
        throw new Error(`Не найден Маршрут с urlSlug:${trail.urlSlug} для редактирования!`);
      }

      const uploadService = new FileUploadService();
      const usedTickets = new Set<string>();
      let newPosterUrl = '';

      if (trail.posterTicket) {
        if (usedTickets.has(trail.posterTicket)) {
          throw new Error('Один upload-ticket передан для нескольких изображений.');
        }

        const posterUpload = await uploadService.promoteUpload({
          ticket: trail.posterTicket,
          userId: moderator,
          uploadKind: 'image',
          entity: 'trail',
          mode: 'edit',
          scopeId: trail.urlSlug,
        });

        if (!posterUpload.ok || !posterUpload.data) {
          throw new Error(posterUpload.message);
        }

        usedTickets.add(trail.posterTicket);
        promotedKeys.push(posterUpload.data.finalKey);
        temporaryKeys.push(posterUpload.data.tempKey);
        newPosterUrl = posterUpload.data.url;

        if (trailDB.poster) {
          obsoleteFileUrls.push(trailDB.poster);
        }
      }

      let trackGPX = '';

      if (trail.trackTicket) {
        if (usedTickets.has(trail.trackTicket)) {
          throw new Error('Один upload-ticket передан для нескольких файлов.');
        }

        const trackUpload = await uploadService.promoteUpload({
          ticket: trail.trackTicket,
          userId: moderator,
          uploadKind: 'gpx',
          entity: 'trail',
          mode: 'edit',
          scopeId: trail.urlSlug,
        });

        if (!trackUpload.ok || !trackUpload.data) {
          throw new Error(trackUpload.message);
        }

        usedTickets.add(trail.trackTicket);
        promotedKeys.push(trackUpload.data.finalKey);
        temporaryKeys.push(trackUpload.data.tempKey);
        trackGPX = trackUpload.data.url;

        if (trailDB.trackGPX) {
          obsoleteFileUrls.push(trailDB.trackGPX);
        }
      }

      const oldBlocks = trailDB.blocks ?? [];
      const oldImagesByPosition = new Map(
        oldBlocks.map((block) => [block.position, block.image ?? null])
      );
      const keptPositions = new Set<number>();
      const blocksForSave: TTrailBlockForSave[] = [];

      for (const block of trail.blocks) {
        let image: string | null = oldImagesByPosition.get(block.position) ?? null;

        if (block.imageTicket) {
          if (usedTickets.has(block.imageTicket)) {
            throw new Error('Один upload-ticket передан для нескольких изображений.');
          }

          const blockUpload = await uploadService.promoteUpload({
            ticket: block.imageTicket,
            userId: moderator,
            uploadKind: 'image',
            entity: 'trail',
            mode: 'edit',
            scopeId: trail.urlSlug,
          });

          if (!blockUpload.ok || !blockUpload.data) {
            throw new Error(blockUpload.message);
          }

          usedTickets.add(block.imageTicket);
          promotedKeys.push(blockUpload.data.finalKey);
          temporaryKeys.push(blockUpload.data.tempKey);

          if (image) {
            obsoleteFileUrls.push(image);
          }

          image = blockUpload.data.url;
        } else if (block.imageDeleted && image) {
          obsoleteFileUrls.push(image);
          image = null;
        }

        keptPositions.add(block.position);
        blocksForSave.push(getTrailBlockForSave(block, image));
      }

      for (const oldBlock of oldBlocks) {
        if (!keptPositions.has(oldBlock.position) && oldBlock.image) {
          obsoleteFileUrls.push(oldBlock.image);
        }
      }

      // Замена строки на массив хэштегов.
      const hashtags = getHashtags(trail.hashtags);

      const updateData: Record<string, unknown> = {
        title: trail.title,
        region: trail.region,
        difficultyLevel: trail.difficultyLevel,
        startLocation: trail.startLocation,
        turnLocation: trail.turnLocation,
        finishLocation: trail.finishLocation,
        ...(startLocationData !== undefined ? { startLocationData } : {}),
        ...(turnLocationData !== undefined ? { turnLocationData } : {}),
        ...(finishLocationData !== undefined ? { finishLocationData } : {}),
        distance: trail.distance,
        ascent: trail.ascent,
        garminConnect: trail.garminConnect,
        komoot: trail.komoot,
        bikeType: trail.bikeType,
        blocks: blocksForSave,
        hashtags,
      };

      if (newPosterUrl) {
        updateData.poster = newPosterUrl;
      }

      if (trackGPX) {
        updateData.trackGPX = trackGPX;
      }

      // slug не обновляется, остается старый для исключения проблем с индексацией.
      const response = await TrailModel.findOneAndUpdate(
        { urlSlug: trail.urlSlug },
        updateData
      );

      if (!response) {
        throw new Error(`Не найден Маршрут с urlSlug:${trail.urlSlug} для обновления!`);
      }

      isSaved = true;

      // Логирование действия.
      await ModeratorActionLogService.create({
        moderator: moderator,
        changes: {
          description: `Обновление данных маршрута: "${response.title}"`,
          params: {
            formData: 'Измененные данные маршрута в формате FormData',
            moderator,
          },
        },
        action: 'update',
        entity: this.entity,
        entityIds: [response._id.toString()],
        client: trail.client,
      });

      await Promise.all(
        obsoleteFileUrls.map((url) =>
          cloud.deleteFile({ prefix: url.replace(fileNameFormUrl, '$1') })
        )
      );
      await Promise.all(temporaryKeys.map((prefix) => cloud.deleteFile({ prefix })));

      return { data: null, ok: true, message: 'Данные маршрута обновлены!' };
    } catch (error) {
      if (!isSaved) {
        await Promise.all(
          promotedKeys.map((prefix) => cloud.deleteFile({ prefix }))
        );
      }

      this.errorLogger(error); // логирование
      return this.handlerErrorDB(error);
    }
  }
}
