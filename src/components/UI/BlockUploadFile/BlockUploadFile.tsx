import { type ChangeEvent, useEffect, useRef, useState } from 'react';
import { toast } from 'sonner';

import InputFileIcon from '../InputFile/InputFileIcon';
import BoxInputSimple from '../BoxInput/BoxInputSimple';
import { validatePdfFile } from '@/libs/utils/file-upload';
import styles from './BlockUploadFile.module.css';

type Props = {
  title?: string;
  isLoading?: boolean;
  setTicket: (ticket: string | null) => void;
  uploadFile: (file: File) => Promise<string>;
  isEditing: boolean; // Режим редактирования Новости?
  accept: string; // Расширения загружаемых файлов.
};

/**
 * Блок для загрузки PDF-файла напрямую в облако.
 */
export default function BlockUploadFile({
  title,
  setTicket,
  uploadFile,
  isLoading,
  isEditing,
  accept,
}: Props) {
  const [fileName, setFileName] = useState<string>(
    isEditing ? 'Файл не заменялся!' : ''
  );
  const [isUploading, setIsUploading] = useState(false);
  const uploadIdRef = useRef(0);

  useEffect(
    () => () => {
      uploadIdRef.current += 1;
    },
    []
  );

  // обработка загрузки файла
  const getFile = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0] || null;
    event.target.value = '';

    if (!file) {
      return;
    }

    const validationError = validatePdfFile(file);
    if (validationError) {
      toast.error(validationError);
      return;
    }

    const uploadId = ++uploadIdRef.current;
    setIsUploading(true);

    try {
      const nextTicket = await uploadFile(file);

      if (uploadId !== uploadIdRef.current) {
        return;
      }

      setTicket(nextTicket);
      setFileName(file.name);
      setIsUploading(false);
    } catch (error) {
      if (uploadId !== uploadIdRef.current) {
        return;
      }

      setIsUploading(false);
      toast.error(error instanceof Error ? error.message : 'Не удалось загрузить файл.');
    }
  };

  return (
    <section className={styles.wrapper}>
      <h2 className={styles.title}>{title}</h2>
      <InputFileIcon
        name="uploadFile"
        icon={{
          width: 26,
          height: 22,
          src: '/images/icons/upload.svg',
          alt: `Upload file ${accept}`,
        }}
        accept={accept}
        getChange={getFile}
        loading={isLoading || isUploading}
        disabled={isUploading}
      />
      <BoxInputSimple
        value={fileName}
        disabled={true}
        id={'fileUpload'}
        name={'fileUpload'}
        autoComplete=""
        type="text"
        handlerInput={setFileName}
        validationText={fileName.length > 0 ? '' : 'Загрузите файл'}
      />
    </section>
  );
}
