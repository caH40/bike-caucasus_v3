import slugify from 'slugify';

import { Cloud } from './cloud';
import { User } from '@/database/mongodb/Models/User';

import { handlerErrorDB } from './mongodb/error';
import { getNextSequenceValue } from './sequence';
import { deserializeNewsCreate } from '@/libs/utils/deserialization/news';
import { getHashtags } from '@/libs/utils/text';
import { News as NewsModel } from '@/Models/News';
import { serviceGetInteractiveToDto, dtoNewsGetOne } from '@/dto/news';
import { errorLogger } from '@/errors/error';
import { millisecondsIn3Days } from '@/constants/date';
import { ErrorCustom } from './Error';
import { getCurrentDocsOnPage } from '@/libs/utils/pagination';
import { Comment as CommentModel } from '@/database/mongodb/Models/Comment';
import { fileNameFormUrl } from '@/constants/regex';
import { ModeratorActionLogService } from './ModerationActionLog';
import { FileUploadService } from './FileUpload';
import {
  getNewsRecommendationDeadline,
  getNewsRecommendationTag,
} from '@/libs/utils/recommendations';

// types
import type { TNews } from '@/types/models.interface';
import type {
  DebugMeta,
  ServerResponse,
  TClientMeta,
  TBlockInputInfo,
  TServiceEntity,
} from '@/types/index.interface';
import type { TAuthor, TNewsGetOneDto, TNewsInteractiveDto } from '@/types/dto.types';
import { TDeleteNewsServiceFromMongo } from '@/types/mongo.types';

type TNewsBlockForSave = {
  text: string;
  image?: string | null;
  imageTitle: string;
  position: number;
  title?: string;
  video?: string;
};

/**
 * Оставляет в блоке новости только сохраняемые в БД поля.
 */
function getNewsBlockForSave(block: TBlockInputInfo, image: string | null): TNewsBlockForSave {
  return {
    text: block.text,
    image,
    imageTitle: block.imageTitle,
    position: block.position,
    title: block.title,
    video: block.video,
  };
}

function parseRecommendationUntil(value?: string | null): Date | null {
  if (!value) {
    return null;
  }

  const date = new Date(value);
  if (Number.isNaN(date.getTime())) {
    throw new ErrorCustom('Некорректная дата окончания показа рекомендации.', 400);
  }

  return date;
}

/**
 * Сервис работы с новостями (News) в БД
 */
export class News {
  private errorLogger: (error: unknown, debugMeta?: DebugMeta) => Promise<void>;
  private entity: TServiceEntity;

  constructor() {
    this.errorLogger = errorLogger;
    this.entity = 'news';
  }

  /**
   * Создание новой новости.
   */
  public async create({
    formData,
    author,
  }: {
    formData: FormData;
    author: string;
  }): Promise<ServerResponse<null>> {
    const cloudService = new Cloud();
    const promotedKeys: string[] = [];
    const temporaryKeys: string[] = [];
    let isSaved = false;

    try {
      // Десериализация данных, полученных с клиента.
      const news = deserializeNewsCreate(formData);
      const now = new Date();
      const recommendUntil =
        parseRecommendationUntil(news.recommendUntil) ??
        getNewsRecommendationDeadline({ createdAt: now });
      const recommendationTag = getNewsRecommendationTag({
        createdAt: now,
        recommendUntil,
        now,
      });

      // Создание slug из title для url страницы новости.
      const sequenceValue = await getNextSequenceValue('news');
      const title = `${sequenceValue}-${news.title}`;
      const urlSlug = slugify(title, { lower: true, strict: true });

      const uploadService = new FileUploadService();
      const usedTickets = new Set<string>();
      const posterTicket = news.posterTicket;

      if (!posterTicket) {
        throw new Error('Не передан upload-ticket для изображения обложки новости.');
      }

      const posterUpload = await uploadService.promoteUpload({
        ticket: posterTicket,
        userId: author,
        uploadKind: 'image',
        entity: 'news',
        mode: 'create',
      });

      if (!posterUpload.ok || !posterUpload.data) {
        throw new Error(posterUpload.message);
      }

      usedTickets.add(posterTicket);
      promotedKeys.push(posterUpload.data.finalKey);
      temporaryKeys.push(posterUpload.data.tempKey);
      const poster = posterUpload.data.url;

      let filePdf;
      if (news.filePdfTicket) {
        if (usedTickets.has(news.filePdfTicket)) {
          throw new Error('Один upload-ticket передан для нескольких файлов.');
        }

        const pdfUpload = await uploadService.promoteUpload({
          ticket: news.filePdfTicket,
          userId: author,
          uploadKind: 'pdf',
          entity: 'news',
          mode: 'create',
        });

        if (!pdfUpload.ok || !pdfUpload.data) {
          throw new Error(pdfUpload.message);
        }

        usedTickets.add(news.filePdfTicket);
        promotedKeys.push(pdfUpload.data.finalKey);
        temporaryKeys.push(pdfUpload.data.tempKey);
        filePdf = pdfUpload.data.url;
      }

      // Сохранение изображений из текстовых блоков.
      const blocksForSave: TNewsBlockForSave[] = [];

      for (const block of news.blocks) {
        let image: string | null = null;

        if (block.imageTicket) {
          if (usedTickets.has(block.imageTicket)) {
            throw new Error('Один upload-ticket передан для нескольких изображений.');
          }

          const blockUpload = await uploadService.promoteUpload({
            ticket: block.imageTicket,
            userId: author,
            uploadKind: 'image',
            entity: 'news',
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

        blocksForSave.push(getNewsBlockForSave(block, image));
      }

      // Замена строки на массив хэштегов.
      const hashtags = getHashtags(news.hashtags);

      const response = await NewsModel.create({
        title: news.title,
        subTitle: news.subTitle,
        blocks: blocksForSave,
        hashtags,
        poster,
        author,
        filePdf,
        urlSlug,
        important: news.important,
        recommendUntil,
        recommendationTag,
      });

      if (!response._id) {
        throw new Error('Новость не сохранилась в БД!');
      }

      isSaved = true;

      // Логирование действия.
      await ModeratorActionLogService.create({
        moderator: author,
        changes: {
          description: `Создание новости: "${news.title}"`,
          params: {
            formData: 'Объект с новостью формата FormData',
            author,
          },
        },
        action: 'create',
        entity: this.entity,
        entityIds: [response._id],
        client: news.client,
      });

    } catch (error) {
      if (!isSaved) {
        await Promise.all(
          promotedKeys.map((prefix) => cloudService.deleteFile({ prefix }))
        );
      }

      this.errorLogger(error); // логирование
      return handlerErrorDB(error);
    }

    await Promise.all(temporaryKeys.map((prefix) => cloudService.deleteFile({ prefix })));
    return { data: null, ok: true, message: 'Новость сохранена в БД!' };
  }

  /**
   * Обновление отредактированной новости.
   */
  public async put({
    formData,
    moderator,
  }: {
    formData: FormData;
    moderator: string;
  }): Promise<ServerResponse<null>> {
    const cloudService = new Cloud();
    const promotedKeys: string[] = [];
    const temporaryKeys: string[] = [];
    const obsoleteFileUrls: string[] = [];
    let isSaved = false;

    try {
      // Десериализация данных, полученных с клиента.
      const news = deserializeNewsCreate(formData);
      const urlSlug = news.urlSlug;

      if (!urlSlug) {
        throw new Error('Не передан urlSlug новости для редактирования!');
      }

      const newsDB = await NewsModel.findOne(
        { urlSlug },
        { poster: true, blocks: true, filePdf: true, createdAt: true, _id: false }
      ).lean<{
        poster?: string | null;
        blocks?: { image?: string | null; position: number }[];
        filePdf?: string | null;
        createdAt: Date;
      }>();

      if (!newsDB) {
        throw new Error(`Не найдена новость с urlSlug:${urlSlug} для редактирования!`);
      }

      const uploadService = new FileUploadService();
      const usedTickets = new Set<string>();
      let filePdf;
      let newPosterUrl = '';

      if (news.posterTicket) {
        const posterUpload = await uploadService.promoteUpload({
          ticket: news.posterTicket,
          userId: moderator,
          uploadKind: 'image',
          entity: 'news',
          mode: 'edit',
          scopeId: urlSlug,
        });

        if (!posterUpload.ok || !posterUpload.data) {
          throw new Error(posterUpload.message);
        }

        usedTickets.add(news.posterTicket);
        promotedKeys.push(posterUpload.data.finalKey);
        temporaryKeys.push(posterUpload.data.tempKey);
        newPosterUrl = posterUpload.data.url;

        if (newsDB.poster) {
          obsoleteFileUrls.push(newsDB.poster);
        }
      }

      // Если существует upload-ticket, значит PDF был заменён при редактировании.
      if (news.filePdfTicket) {
        if (usedTickets.has(news.filePdfTicket)) {
          throw new Error('Один upload-ticket передан для нескольких файлов.');
        }

        const pdfUpload = await uploadService.promoteUpload({
          ticket: news.filePdfTicket,
          userId: moderator,
          uploadKind: 'pdf',
          entity: 'news',
          mode: 'edit',
          scopeId: urlSlug,
        });

        if (!pdfUpload.ok || !pdfUpload.data) {
          throw new Error(pdfUpload.message);
        }

        usedTickets.add(news.filePdfTicket);
        promotedKeys.push(pdfUpload.data.finalKey);
        temporaryKeys.push(pdfUpload.data.tempKey);
        filePdf = pdfUpload.data.url;

        if (newsDB.filePdf) {
          obsoleteFileUrls.push(newsDB.filePdf);
        }
      }

      // Сохранение изображений из текстовых блоков.
      const oldBlocks = newsDB.blocks ?? [];
      const oldImagesByPosition = new Map(
        oldBlocks.map((block) => [block.position, block.image ?? null])
      );
      const keptPositions = new Set<number>();
      const blocksForSave: TNewsBlockForSave[] = [];

      for (const block of news.blocks) {
        let image: string | null = oldImagesByPosition.get(block.position) ?? null;

        if (block.imageTicket) {
          if (usedTickets.has(block.imageTicket)) {
            throw new Error('Один upload-ticket передан для нескольких изображений.');
          }

          const blockUpload = await uploadService.promoteUpload({
            ticket: block.imageTicket,
            userId: moderator,
            uploadKind: 'image',
            entity: 'news',
            mode: 'edit',
            scopeId: urlSlug,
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
        blocksForSave.push(getNewsBlockForSave(block, image));
      }

      for (const oldBlock of oldBlocks) {
        if (!keptPositions.has(oldBlock.position) && oldBlock.image) {
          obsoleteFileUrls.push(oldBlock.image);
        }
      }

      // Замена строки на массив хэштегов.
      const hashtags = getHashtags(news.hashtags);
      const recommendUntil =
        parseRecommendationUntil(news.recommendUntil) ??
        getNewsRecommendationDeadline({ createdAt: newsDB.createdAt });
      const recommendationTag = getNewsRecommendationTag({
        createdAt: newsDB.createdAt,
        recommendUntil,
      });

      const updateData: Record<string, unknown> = {
        title: news.title,
        subTitle: news.subTitle,
        blocks: blocksForSave,
        hashtags,
        important: news.important,
        recommendUntil,
        recommendationTag,
      };

      if (newPosterUrl) {
        updateData.poster = newPosterUrl;
      }

      // Добавление нового url filePdf.
      if (filePdf) {
        updateData.filePdf = filePdf;
      }

      // slug не обновляется, остается старый для исключения проблем с индексацией.
      const response: TNews | null = await NewsModel.findOneAndUpdate(
        { urlSlug },
        updateData
      );

      if (!response) {
        throw new Error(`Не найдена обновляемая новость с urSlug: ${urlSlug}`);
      }

      isSaved = true;

      // Логирование действия.
      await ModeratorActionLogService.create({
        moderator,
        changes: {
          description: `Обновление новости: "${news.title}"`,
          params: {
            formData: 'Объект с новостью формата FormData',
            moderator,
          },
        },
        action: 'update',
        entity: this.entity,
        entityIds: [response._id.toString()],
        client: news.client,
      });

      await Promise.all(
        obsoleteFileUrls.map((url) =>
          cloudService.deleteFile({ prefix: url.replace(fileNameFormUrl, '$1') })
        )
      );
      await Promise.all(temporaryKeys.map((prefix) => cloudService.deleteFile({ prefix })));

      return { data: null, ok: true, message: 'Данные новости обновлены!' };
    } catch (error) {
      if (!isSaved) {
        await Promise.all(
          promotedKeys.map((prefix) => cloudService.deleteFile({ prefix }))
        );
      }

      this.errorLogger(error); // логирование
      return handlerErrorDB(error);
    }
  }

  /**
   * Получения списка новостей
   * @param quantity количество последних новостей
   * @returns
   */
  public async getMany({
    idUserDB,
    page = 1,
    docsOnPage = 100,
    query = {},
  }: {
    idUserDB?: string;
    page?: number;
    docsOnPage?: number;
    query?: Partial<{ [K in keyof TNewsGetOneDto]: TNewsGetOneDto[K] }>;
  }): Promise<
    ServerResponse<null | {
      news: TNewsGetOneDto[];
      currentPage: number;
      quantityPages: number;
    }>
  > {
    try {
      const newsDB = await NewsModel.find(query)
        .sort({ createdAt: -1 })
        .populate({
          path: 'author',
          select: [
            'id',
            'person.firstName',
            'person.patronymic',
            'person.lastName',
            'provider.image',
            'imageFromProvider',
            'image',
          ],
        })
        .lean<
          (Omit<TNews, 'author'> & { author: TAuthor } & {
            isLikedByUser: boolean;
            commentsCount: number;
          })[]
        >();

      for (const newsOne of newsDB) {
        const commentsDB = await CommentModel.find({
          document: { _id: String(newsOne._id), type: 'news' },
        });
        newsOne.commentsCount = commentsDB.length;
      }

      const { currentDocs, currentPage, quantityPages } = getCurrentDocsOnPage(
        newsDB,
        page,
        docsOnPage
      );

      for (const newsOne of currentDocs) {
        if (idUserDB) {
          // isLikedByUser поставил или нет пользователь лайк данной новости
          newsOne.isLikedByUser =
            newsOne.likedBy?.map((id) => id.toString()).includes(idUserDB) || false;
        }
        // Очистка ненужных данных для клиента.
        newsOne.likedBy = [];
      }

      return {
        data: {
          news: currentDocs.map((newsOne) => dtoNewsGetOne(newsOne)),
          currentPage,
          quantityPages,
        },
        ok: true,
        message: `Массив новостей.`,
      };
    } catch (error) {
      this.errorLogger(error); // логирование
      return handlerErrorDB(error);
    }
  }

  /**
   * Получения одной новости.
   * @param urlSlug идентификатор новости
   * @returns
   */
  public async getOne({
    urlSlug,
    idUserDB,
    debugMeta,
  }: {
    urlSlug: string;
    idUserDB: string | undefined;
    debugMeta?: DebugMeta;
  }): Promise<ServerResponse<null | TNewsGetOneDto>> {
    try {
      const newsDB = await NewsModel.findOne({ urlSlug })
        .populate({
          path: 'author',
          select: [
            'id',
            'person.firstName',
            'person.patronymic',
            'person.lastName',
            'provider.image',
            'imageFromProvider',
            'image',
            'preferences.showPatronymic',
          ],
        })
        .lean<
          Omit<TNews, 'author'> & { author: TAuthor } & {
            isLikedByUser: boolean;
            commentsCount: number;
          }
        >();

      if (!newsDB) {
        throw new ErrorCustom(`Не найдена запрашиваемая новость с адресом ${urlSlug}`, 404);
      }

      // isLikedByUser поставил или нет пользователь лайк данной новости
      if (idUserDB) {
        const res = await NewsModel.findOne(
          {
            urlSlug,
            likedBy: { $elemMatch: { $eq: idUserDB } },
          },
          { _id: true }
        );

        newsDB.isLikedByUser = res ? true : false;
      }

      const commentsDB = await CommentModel.find({
        document: { _id: String(newsDB._id), type: 'news' },
      });
      newsDB.commentsCount = commentsDB.length;

      return {
        data: dtoNewsGetOne(newsDB),
        ok: true,
        message: `Запрашиваемая новости с адресом  ${urlSlug}`,
      };
    } catch (error) {
      this.errorLogger(error, debugMeta); // логирование
      return handlerErrorDB(error);
    }
  }

  /**
   * Сервис получения данных для интерактивного блока новости idNews.
   */
  public async getInteractive({
    idNews,
    idUserDB,
  }: {
    idNews: string;
    idUserDB: string | undefined;
  }): Promise<ServerResponse<null | TNewsInteractiveDto>> {
    try {
      const newsDB = await NewsModel.findOne(
        { _id: idNews },
        { viewsCount: true, likesCount: true, _id: false }
      ).lean<{ viewsCount: number; likesCount: number }>();

      if (!newsDB) {
        throw new Error(`Не найдена запрашиваемая новость с _id:${idNews}`);
      }

      let isLikedByUser = false;

      // isLikedByUser поставил или нет пользователь лайк данной новости
      if (idUserDB) {
        const res = await NewsModel.findOne(
          {
            _id: idNews,
            likedBy: { $elemMatch: { $eq: idUserDB } },
          },
          { _id: true }
        );

        isLikedByUser = res ? true : false;
      }

      const commentsDB = await CommentModel.find({ document: { _id: idNews, type: 'news' } });
      const commentsCount = commentsDB.length;

      return {
        data: serviceGetInteractiveToDto(newsDB, isLikedByUser, commentsCount),
        ok: true,
        message: `Запрашиваемая новости с адресом  ${idNews}`,
      };
    } catch (error) {
      this.errorLogger(error); // логирование
      return handlerErrorDB(error);
    }
  }

  /**
   * Подсчет просмотра новости любыми пользователями.
   */
  public async countView({
    idNews,
  }: {
    idNews?: string | null;
  }): Promise<ServerResponse<null>> {
    try {
      if (!idNews) {
        throw new Error(`Не получена _id новости`);
      }

      const newsDB = await NewsModel.findOneAndUpdate(
        { _id: idNews },
        { $inc: { viewsCount: 1 } }
      );

      if (!newsDB) {
        throw new Error(`Новость с не найдена с _id:${idNews}`);
      }

      return {
        data: null,
        ok: true,
        message: `Учет просмотра новости с _id:${idNews}`,
      };
    } catch (error) {
      this.errorLogger(error); // логирование
      return handlerErrorDB(error);
    }
  }

  /**
   * Обрабатывает лайк или снятие лайка новости пользователем.
   * @param {Object} params - Объект с параметрами.
   * @param {string} params.idUserDB - Идентификатор пользователя в базе данных.
   * @param {string} params.idNews - Идентификатор новости в базе данных.
   * @returns {Promise<ServerResponse<any>>} - Результат операции учета лайка.
   */
  public async countLike({
    idUserDB,
    idNews,
  }: {
    idUserDB: string;
    idNews: string;
  }): Promise<ServerResponse<any>> {
    try {
      const userDB = await User.findOne({ _id: idUserDB });
      if (!userDB) {
        throw new Error(`Не найден пользователь с _id:${userDB}`);
      }

      const newsDB = await NewsModel.findOne({ _id: idNews });
      if (!newsDB) {
        throw new Error(`Новость с не найдена с _id:${idNews}`);
      }

      if (newsDB.likedBy.includes(idUserDB)) {
        const userIndex = newsDB.likedBy.indexOf(idUserDB);
        newsDB.likedBy.splice(userIndex, 1);
        newsDB.likesCount = newsDB.likedBy.length;
      } else {
        newsDB.likedBy.push(idUserDB);
        newsDB.likesCount = newsDB.likedBy.length;
      }

      await newsDB.save();

      return {
        data: null,
        ok: true,
        message: `Учет лайка от пользователя _id:${idUserDB}`,
      };
    } catch (error) {
      this.errorLogger(error); // логирование
      return handlerErrorDB(error);
    }
  }

  /**
   * Удаление новости.
   * Проверка разрешений производится при запросе в серверном экшене.
   */
  public async delete({
    urlSlug,
    moderator,
    client,
  }: {
    urlSlug: string;
    moderator: string;
    client: TClientMeta;
  }) {
    try {
      const newsOneDB: TDeleteNewsServiceFromMongo | null = await NewsModel.findOne(
        { urlSlug },
        {
          createdAt: true,
          poster: true,
          blocks: true,
          filePdf: true,
          title: true,
        }
      );

      if (!newsOneDB) {
        throw new Error('Не найдена новость!');
      }

      // Запрет на удаление новости, если с даты создания прошло более millisecondsIn3Days
      if (Date.now() - new Date(newsOneDB?.createdAt).getTime() > millisecondsIn3Days) {
        throw new Error('Нельзя удалить новость, которая была создана больше 3 дней назад!');
      }

      // Экземпляр сервиса работы с Облаком
      const cloudService = new Cloud();

      // Удаление всех файлов новости с Облака.
      await cloudService.deleteFile({
        prefix: newsOneDB.poster.replace(fileNameFormUrl, '$1'),
      });

      if (newsOneDB.filePdf) {
        await cloudService.deleteFile({
          prefix: newsOneDB.filePdf.replace(fileNameFormUrl, '$1'),
        });
      }

      for (const block of newsOneDB.blocks) {
        if (block.image) {
          await cloudService.deleteFile({ prefix: block.image.replace(fileNameFormUrl, '$1') });
        }
      }

      const newsDeleted: { acknowledged: boolean; deletedCount: number } =
        await newsOneDB.deleteOne();

      if (!newsDeleted.acknowledged || newsDeleted.deletedCount === 0) {
        throw new Error('Ошибка при удалении новости с БД!');
      }

      // Логирование действия.
      await ModeratorActionLogService.create({
        moderator,
        changes: {
          description: `Удаление новости: "${newsOneDB.title}"`,
          params: {
            urlSlug,
            moderator,
          },
        },
        action: 'delete',
        entity: this.entity,
        entityIds: [newsOneDB._id.toString()],
        client,
      });

      return {
        data: null,
        ok: true,
        message: `Удалена новость с urlSlug:${urlSlug}!`,
      };
    } catch (error) {
      this.errorLogger(error); // логирование
      return handlerErrorDB(error);
    }
  }
}
