'use client';

import { useRouter } from 'next/navigation';
import { FormEvent, useState } from 'react';
import { toast } from 'sonner';
import cn from 'classnames';

import { getInitialBlocks } from './initial-block';
import { useLoadingStore } from '@/store/loading';
import { serializationNewsCreate } from '@/libs/utils/serialization/news';
import { useLSNews, useLSNewsInit } from '@/hooks/local_storage/useLSNews';
import { useImageUpload } from '@/hooks/useImageUpload';
import { useFileUpload } from '@/hooks/useFileUpload';
import BlockUploadImage from '../../BlockUploadImage/BlockUploadImage';
import BlockNewsTextAdd from '../../BlockTextNewsAdd/BlockNewsTextAdd';
import Button from '../../Button/Button';
import BoxInputSimple from '../../BoxInput/BoxInputSimple';
import BoxTextareaSimple from '../../BoxTextarea/BoxTextareaSimple';
import { formateAndStripContent } from './utils';
import CheckboxRounded from '../../CheckboxRounded/CheckboxRounded';
import type { ServerResponse, TBlockInputInfo } from '@/types/index.interface';
import type { TNewsGetOneDto } from '@/types/dto.types';
import styles from '../Form.module.css';
import BlockUploadFile from '../../BlockUploadFile/BlockUploadFile';
import { useUserData } from '@/store/userdata';

function toDateTimeLocal(value?: Date | string | null): string {
  if (!value) {
    return '';
  }

  const date = new Date(value);
  if (Number.isNaN(date.getTime())) {
    return '';
  }

  const pad = (part: number) => String(part).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(
    date.getHours()
  )}:${pad(date.getMinutes())}`;
}

type Props = {
  postNews?: (formData: FormData) => Promise<ServerResponse<any>>;  
  putNewsOne?: (formData: FormData) => Promise<ServerResponse<any>>;  
  newsForEdit?: TNewsGetOneDto;
};

/**
 * Форма создания новости
 * Разделение новости на блоки осуществляется для добавления картинки к соответствующему блоку
 * Если newsForEdit не undefined, значит происходит редактирование Новости, иначе создание.
 * @returns
 */
export default function FormNews({ postNews, putNewsOne, newsForEdit }: Props) {
  // Мета данные по client.
  const { location, deviceInfo } = useUserData();

  // Новостные блоки в новости.
  const [blocks, setBlocks] = useState<TBlockInputInfo[]>(() =>
    getInitialBlocks(newsForEdit?.blocks)
  );

  // Заголовок новости.
  const [title, setTitle] = useState<string>(newsForEdit ? newsForEdit.title : '');
  // Подзаголовок новости.
  const [subTitle, setSubTitle] = useState<string>(newsForEdit ? newsForEdit.subTitle : '');
  const [important, setImportant] = useState<boolean>(
    newsForEdit ? !!newsForEdit.important : false
  );
  const [recommendUntil, setRecommendUntil] = useState<string>(() =>
    toDateTimeLocal(newsForEdit?.recommendUntil)
  );
  // Хэштэги новости.
  const [hashtags, setHashtags] = useState<string>(
    newsForEdit ? newsForEdit.hashtags.join(' ') : ''
  );
  // Постер новости существует при редактировании, url на изображение.
  const [posterUrl, setPosterUrl] = useState<string | null>(
    newsForEdit ? newsForEdit.poster : null
  );
  // Подписанный upload-ticket нового постера, загруженного напрямую в облако.
  const [posterTicket, setPosterTicket] = useState<string | null>(null);
  // Подписанный upload-ticket нового PDF-файла.
  const [filePdfTicket, setFilePdfTicket] = useState<string | null>(null);
  // Триггер очистки форм и Локального хранилища.
  const [resetData, setResetData] = useState<boolean>(false);

  const router = useRouter();

  const isLoading = useLoadingStore((state) => state.isLoading);
  const setLoading = useLoadingStore((state) => state.setLoading);

  const { uploadImage, isUploadingImages } = useImageUpload({
    entity: 'news',
    mode: newsForEdit ? 'edit' : 'create',
    scopeId: newsForEdit?.urlSlug,
  });
  const { uploadFile: uploadPdfFile, isUploadingFiles: isUploadingPdf } = useFileUpload({
    uploadKind: 'pdf',
    entity: 'news',
    mode: newsForEdit ? 'edit' : 'create',
    scopeId: newsForEdit?.urlSlug,
  });

  // инициализация данных полей при монтировании из Локального хранилища.
  useLSNewsInit({
    target: newsForEdit ? 'edit' : 'create',
    setBlocks,
    setTitle,
    setSubTitle,
    setHashtags,
    setImportant,
    isEditing: newsForEdit ? true : false,
    initialBlocks: getInitialBlocks(newsForEdit?.blocks),
  });

  // сохранение данных текстовых полей в Локальном хранилище.
  useLSNews({
    title,
    subTitle,
    hashtags,
    blocks,
    resetData,
    important,
    target: newsForEdit ? 'edit' : 'create',
  });

  // хэндлер отправки формы
  const onSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();

    if (isUploadingImages || isUploadingPdf) {
      toast.error('Дождитесь завершения загрузки изображений.');
      return;
    }

    if (!(posterTicket || posterUrl) || !title || !subTitle || !hashtags) {
      toast.error('Не заполнены все обязательные поля!');
      return;
    }

    // Отображения спинера загрузки.
    setLoading(true);

    // Очищает текст от тэгов html, кроме <a>, <br>.
    // Заменяет символы CRLF перевода строк на html тэг <br>.
    const {
      blockFormatted,
      titleStripedHtmlTags,
      subTitleStripedHtmlTags,
      hashtagsStripedHtmlTags,
    } = formateAndStripContent({ title, subTitle, hashtags, blocks });

    const formData = serializationNewsCreate({
      blocks: blockFormatted,
      title: titleStripedHtmlTags,
      subTitle: subTitleStripedHtmlTags,
      hashtags: hashtagsStripedHtmlTags,
      important,
      recommendUntil: recommendUntil ? new Date(recommendUntil).toISOString() : null,
      posterTicket,
      urlSlug: newsForEdit?.urlSlug,
      filePdfTicket,
      client: {
        location,
        deviceInfo,
      },
    });

    let response = {
      data: null,
      ok: false,
      message: 'Не передана ни функция обновления, ни создания новости!',
    };
    if (postNews) {
      response = await postNews(formData);
    } else if (putNewsOne) {
      response = await putNewsOne(formData);
    } else {
      return toast.error('Не передана ни функция обновления, ни функция создания!');
    }

    if (response.ok) {
      setBlocks(getInitialBlocks());
      setTitle('');
      setSubTitle('');
      setHashtags('');
      setPosterTicket(null);
      setFilePdfTicket(null);
      setResetData(true);
      setPosterUrl(null);
      setRecommendUntil('');
      toast.success(response.message);
      router.push(`/`);
    } else {
      toast.error(response.message);
    }
    setLoading(false);
  };

  // загрузка основного изображения

  return (
    <form onSubmit={onSubmit} className={cn(styles.form, styles.separators)}>
      <div className={styles.wrapper__block}>
        <BoxInputSimple
          id="title"
          name="title"
          value={title}
          handlerInput={setTitle}
          type={'text'}
          label="Заголовок:*"
          loading={isLoading}
          autoComplete={'off'}
          validationText={title.length > 10 ? '' : 'пустое!'} // необходима проверка?
        />
        <BoxTextareaSimple
          id="subTitle"
          name="subTitle"
          value={subTitle}
          handlerInput={setSubTitle}
          type={'text'}
          label="Краткое содержание:*"
          loading={isLoading}
          autoComplete={'off'}
          validationText={subTitle.length > 20 ? '' : 'пустое!'} // необходима проверка?
        />

        {/* Блок загрузки Титульного изображения */}
        <BlockUploadImage
          title={'Титульное изображение:*'}
          existingUrl={posterUrl}
          ticket={posterTicket}
          setTicket={setPosterTicket}
          uploadImage={uploadImage}
          isLoading={isLoading}
        />

        <BoxInputSimple
          id="hashtag"
          name="hashtag"
          value={hashtags}
          handlerInput={setHashtags}
          type={'text'}
          label="Хэштеги:* (например: анонс, результаты, мтб, шоссе, кк, пвд, кисловодск, море, горы)"
          loading={isLoading}
          autoComplete={'off'}
          validationText={hashtags.length >= 3 ? '' : 'пустое!'} // необходима проверка?
        />

        <CheckboxRounded
          value={important}
          setValue={setImportant}
          label={'Важная новость'}
          id="important"
        />
        <BoxInputSimple
          id="recommendUntil"
          name="recommendUntil"
          type="datetime-local"
          autoComplete="off"
          label="Рекомендовать до: (пусто — 10 дней с публикации)"
          value={recommendUntil}
          handlerInput={setRecommendUntil}
          loading={isLoading}
          hideCheckmark={true}
        />
      </div>

      {/* Блок загрузки Трэка маршрута в формате GPX */}
      <BlockUploadFile
        title={'Загрузка PDF файла:'}
        setTicket={setFilePdfTicket}
        uploadFile={uploadPdfFile}
        isEditing={!!newsForEdit}
        accept={'.pdf'}
        isLoading={isLoading}
      />

      {/* Блок добавления текста и изображения новости */}
      {blocks.map((block) => (
        <div className={styles.wrapper__block} key={block.position}>
          <BlockNewsTextAdd
            block={block}
            blocks={blocks}
            setBlocks={setBlocks}
            isLoading={isLoading}
            onImageUpload={uploadImage}
          />
        </div>
      ))}

      <div className={styles.box__button}>
        <Button
          name="Опубликовать"
          theme="green"
          loading={isLoading || isUploadingImages || isUploadingPdf}
        />
      </div>
    </form>
  );
}
