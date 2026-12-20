import Image from 'next/image';
import {
  type ChangeEvent,
  type Dispatch,
  type SetStateAction,
  useEffect,
  useRef,
  useState,
} from 'react';
import { toast } from 'sonner';

import CheckboxRounded from '../CheckboxRounded/CheckboxRounded';
import InputFile from '../InputFile/InputFile';
import { blurBase64 } from '@/libs/image';
import { validateImageFile } from '@/libs/utils/image-upload';
import type { TUserDto } from '@/types/dto.types';
import styles from './BlockUploadLogoProfile.module.css';

/**
 * Компонент для загрузки логотипа профиля.
 */
type Props = {
  ticket: string | null;
  setTicket: (ticket: string | null) => void;
  uploadImage: (file: File) => Promise<string>;
  imageFromProvider: boolean;
  setImageFromProvider: Dispatch<SetStateAction<boolean>>;
  formData: TUserDto;
  loading?: boolean;
};

export default function BlockUploadLogoProfile({
  ticket,
  setTicket,
  uploadImage,
  imageFromProvider,
  setImageFromProvider,
  formData,
  loading,
}: Props) {
  const [urlFile, setUrlFile] = useState<string | undefined>(formData.image);
  const [isUploading, setIsUploading] = useState(false);
  const previewUrlsRef = useRef<Set<string>>(new Set());
  const uploadIdRef = useRef(0);

  useEffect(
    () => () => {
      uploadIdRef.current += 1;
      previewUrlsRef.current.forEach((url) => URL.revokeObjectURL(url));
      previewUrlsRef.current.clear();
    },
    []
  );

  /**
   * Обработчик выбора изображения из файла.
   */
  const getPictures = async (event: ChangeEvent<HTMLInputElement>) => {
    const fileFromForm = event.target.files?.[0] || null;
    event.target.value = '';

    if (!fileFromForm) {
      return;
    }

    const validationError = validateImageFile(fileFromForm);
    if (validationError) {
      toast.error(validationError);
      return;
    }

    const previous = {
      url: urlFile,
      ticket,
      imageFromProvider,
    };
    const previewUrl = URL.createObjectURL(fileFromForm);
    const uploadId = ++uploadIdRef.current;

    previewUrlsRef.current.add(previewUrl);
    setUrlFile(previewUrl);
    setImageFromProvider(false);
    setIsUploading(true);

    try {
      const nextTicket = await uploadImage(fileFromForm);

      if (uploadId !== uploadIdRef.current) {
        return;
      }

      setTicket(nextTicket);
      setIsUploading(false);

      if (previous.url && previewUrlsRef.current.has(previous.url)) {
        URL.revokeObjectURL(previous.url);
        previewUrlsRef.current.delete(previous.url);
      }
    } catch (error) {
      if (uploadId !== uploadIdRef.current) {
        return;
      }

      URL.revokeObjectURL(previewUrl);
      previewUrlsRef.current.delete(previewUrl);
      setUrlFile(previous.url);
      setTicket(previous.ticket);
      setImageFromProvider(previous.imageFromProvider);
      setIsUploading(false);
      toast.error(error instanceof Error ? error.message : 'Не удалось загрузить изображение.');
    }
  };

  return (
    <section className={styles.wrapper}>
      <Image
        width={100}
        height={100}
        alt="Image profile"
        src={
          (imageFromProvider ? formData.provider?.image : urlFile) ??
          '/images/icons/noimage.svg'
        }
        className={styles.img}
        placeholder="blur"
        blurDataURL={blurBase64}
      />

      <div className={styles.image__control}>
        <CheckboxRounded
          value={!imageFromProvider} // ! поставлен так как, true при загруженной картинке, а не из провайдера
          setValue={setImageFromProvider}
          label={'Загруженная картинка'}
          id="imageFromProvider"
        />
        <InputFile
          name="uploadImage"
          label="Загрузить"
          accept=".jpg, .jpeg, .png, .webp"
          getChange={getPictures}
          loading={loading || isUploading}
          disabled={isUploading}
        />
      </div>
    </section>
  );
}
