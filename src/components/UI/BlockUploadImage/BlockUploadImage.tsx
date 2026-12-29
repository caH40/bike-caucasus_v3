import { type ChangeEvent, useEffect, useRef, useState } from 'react';
import cn from 'classnames/bind';
import { toast } from 'sonner';

import { validateImageFile } from '@/libs/utils/file-upload';
import InputFileIcon from '../InputFile/InputFileIcon';
import ButtonClose from '../ButtonClose/ButtonClose';
import IconInfo from '@/components/Icons/IconInfo';
import styles from './BlockUploadImage.module.css';

const cx = cn.bind(styles);

type Props = {
  id?: string;
  title: string;
  existingUrl: string | null;
  ticket: string | null;
  setTicket: (ticket: string | null) => void;
  uploadImage: (file: File) => Promise<string>;
  isLoading?: boolean;
  isSquare?: boolean;
  validationText?: string;
  tooltip?: { text: string; id: string };
};

/**
 * Загрузка главного изображения напрямую в облако.
 */
export default function BlockUploadImage({
  id,
  title,
  existingUrl,
  ticket,
  setTicket,
  uploadImage,
  isLoading,
  isSquare,
  validationText,
  tooltip,
}: Props) {
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [isUploading, setIsUploading] = useState(false);
  const previewUrlRef = useRef<string | null>(null);
  const uploadIdRef = useRef(0);

  useEffect(
    () => () => {
      uploadIdRef.current += 1;
      if (previewUrlRef.current) {
        URL.revokeObjectURL(previewUrlRef.current);
      }
    },
    []
  );

  const revokePreview = () => {
    if (previewUrlRef.current) {
      URL.revokeObjectURL(previewUrlRef.current);
      previewUrlRef.current = null;
    }
  };

  const getImage = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0] || null;
    event.target.value = '';

    if (!file) {
      return;
    }

    const validationError = validateImageFile(file);
    if (validationError) {
      toast.error(validationError);
      return;
    }

    revokePreview();
    const nextPreviewUrl = URL.createObjectURL(file);
    const uploadId = ++uploadIdRef.current;
    previewUrlRef.current = nextPreviewUrl;
    setPreviewUrl(nextPreviewUrl);
    setTicket(null);
    setIsUploading(true);

    try {
      const nextTicket = await uploadImage(file);

      if (uploadId !== uploadIdRef.current) {
        return;
      }

      setTicket(nextTicket);
      setIsUploading(false);
    } catch (error) {
      if (uploadId !== uploadIdRef.current) {
        return;
      }

      revokePreview();
      setPreviewUrl(null);
      setTicket(null);
      setIsUploading(false);
      toast.error(error instanceof Error ? error.message : 'Не удалось загрузить изображение.');
    }
  };

  const deleteImage = () => {
    uploadIdRef.current += 1;
    revokePreview();
    setPreviewUrl(null);
    setTicket(null);
    setIsUploading(false);
  };

  const imageUrl = previewUrl || existingUrl;

  return (
    <section
      id={id}
      className={cx('wrapper', { wrapperError: Boolean(validationText) })}
    >
      <div className={styles.box__title}>
        <h2 className={styles.title}>
          <div className={styles.box__info}>
            {title}
            {tooltip && <IconInfo squareSize={20} tooltip={tooltip} />}
          </div>
        </h2>
        <span className={styles.validate}>{validationText}</span>
      </div>

      <InputFileIcon
        name="uploadImage"
        icon={{
          width: 26,
          height: 22,
          src: '/images/icons/image-upload.svg',
          alt: 'Upload image',
        }}
        accept=".jpg, .jpeg, .png, .webp"
        getChange={getImage}
        loading={isLoading || isUploading}
        disabled={Boolean(previewUrl)}
      />

      {imageUrl && (
        <div className={cx('relative', { square: isSquare })}>
          {/* В данном случае компонент Image не нужен. */}
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={imageUrl} alt={title} className={styles.img} />

          {(previewUrl || ticket) && (
            <>
              <ButtonClose getClick={deleteImage} />
              <div className={styles.top} />
            </>
          )}
        </div>
      )}
    </section>
  );
}
