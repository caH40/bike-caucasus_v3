import { type ChangeEvent, useEffect, useRef, useState } from 'react';
import { toast } from 'sonner';

import InputFileIcon from '../InputFile/InputFileIcon';
import BoxInputSimple from '../BoxInput/BoxInputSimple';
import { validateGpxFile } from '@/libs/utils/file-upload';
import styles from './BlockUploadTrack.module.css';
import IconInfo from '@/components/Icons/IconInfo';

type Props = {
  title?: string;
  ticket: string | null;
  setTicket: (ticket: string | null) => void;
  uploadFile: (file: File) => Promise<string>;
  isLoading?: boolean;
  value: string;
  isRequired?: boolean;
  validationText?: string;
  tooltip?: { text: string; id: string };
};

/**
 * Блок для загрузки GPX напрямую в облако.
 */
export default function BlockUploadTrack({
  title,
  ticket,
  setTicket,
  uploadFile,
  isLoading,
  value,
  isRequired,
  validationText,
  tooltip,
}: Props) {
  const [selectedFileName, setSelectedFileName] = useState<string | null>(null);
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

    const validationError = validateGpxFile(file);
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
      setSelectedFileName(file.name);
      setIsUploading(false);
    } catch (error) {
      if (uploadId !== uploadIdRef.current) {
        return;
      }

      setIsUploading(false);
      toast.error(error instanceof Error ? error.message : 'Не удалось загрузить GPX-файл.');
    }
  };

  return (
    <section className={styles.wrapper}>
      <div className={styles.box__title}>
        <h2 className={styles.title}>
          <div className={styles.box__info}>
            {title}
            {tooltip && <IconInfo squareSize={20} tooltip={tooltip} />}
          </div>
        </h2>
        <span className={styles.validate}>{validationText}</span>
      </div>
      <div className={styles.block__control}>
        <InputFileIcon
          name="uploadTrack"
          icon={{
            width: 26,
            height: 22,
            src: '/images/icons/gpx-upload.svg',
            alt: 'Upload track',
          }}
          accept=".gpx"
          getChange={getFile}
          loading={isLoading || isUploading}
          disabled={isUploading}
        />
      </div>

      <BoxInputSimple
        value={(ticket && selectedFileName) || value}
        disabled={true}
        id={'fileGPX'}
        name={'fileGPX'}
        autoComplete=""
        type="text"
        handlerInput={() => undefined}
        validationText={
          isRequired && ((ticket && selectedFileName) || value).length <= 3
            ? 'Загрузите файл'
            : ''
        }
      />
    </section>
  );
}
