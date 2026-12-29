import { type ChangeEvent, useEffect, useRef, useState } from 'react';
import { toast } from 'sonner';

import { getGPXMetadata } from '@/actions/gpx';
import InputFileIcon from '../InputFile/InputFileIcon';
import BoxInputSimple from '../BoxInput/BoxInputSimple';
import { validateGpxFile } from '@/libs/utils/file-upload';
import { parseGpxMetadata } from '@/libs/utils/gpx-metadata';
import styles from './BlockUploadTrack.module.css';
import IconInfo from '@/components/Icons/IconInfo';
import type { MetadataParsed } from '@/types/index.interface';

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
  metadataUrl?: string | null;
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
  metadataUrl,
}: Props) {
  const [selectedFileName, setSelectedFileName] = useState<string | null>(null);
  const [isUploading, setIsUploading] = useState(false);
  const [trackMetadata, setTrackMetadata] = useState<MetadataParsed | null>(null);
  const uploadIdRef = useRef(0);

  useEffect(
    () => () => {
      uploadIdRef.current += 1;
    },
    []
  );

  useEffect(() => {
    if (!metadataUrl || ticket) {
      return;
    }

    let isCancelled = false;

    getGPXMetadata(metadataUrl)
      .then((metadata) => {
        if (!isCancelled) {
          const time = metadata.time ? new Date(metadata.time) : null;

          setTrackMetadata({
            name: metadata.name,
            time: time && !Number.isNaN(time.getTime()) ? time : null,
            link: metadata.link,
          });
        }
      })
      .catch(() => {
        if (!isCancelled) {
          setTrackMetadata(null);
        }
      });

    return () => {
      isCancelled = true;
    };
  }, [metadataUrl, ticket]);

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

      let metadata: MetadataParsed = { name: null, time: null, link: null };

      try {
        metadata = parseGpxMetadata(await file.text());
      } catch {
        // Оставляем пустые метаданные: файл уже загружен, показать нечего.
      }

      if (uploadId !== uploadIdRef.current) {
        return;
      }

      setTrackMetadata(metadata);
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

      {trackMetadata && (
        <div className={styles.metadata} aria-live="polite">
          <span className={styles.metadataTitle}>Метаданные трека</span>
          {trackMetadata.name || trackMetadata.time || trackMetadata.link ? (
            <dl className={styles.metadataList}>
              {trackMetadata.name && (
                <div>
                  <dt>Название</dt>
                  <dd>{trackMetadata.name}</dd>
                </div>
              )}
              {trackMetadata.time && (
                <div>
                  <dt>Дата</dt>
                  <dd>
                    {trackMetadata.time.toLocaleString('ru-RU', {
                      dateStyle: 'medium',
                      timeStyle: 'short',
                    })}
                  </dd>
                </div>
              )}
              {trackMetadata.link && (
                <div>
                  <dt>Источник</dt>
                  <dd>
                    {/^https?:\/\//i.test(trackMetadata.link.href) ? (
                      <a
                        href={trackMetadata.link.href}
                        target="_blank"
                        rel="noopener noreferrer"
                      >
                        {trackMetadata.link.text}
                      </a>
                    ) : (
                      trackMetadata.link.text
                    )}
                  </dd>
                </div>
              )}
            </dl>
          ) : (
            <p className={styles.metadataEmpty}>
              В GPX-файле не указаны название, дата или источник.
            </p>
          )}
        </div>
      )}
    </section>
  );
}
