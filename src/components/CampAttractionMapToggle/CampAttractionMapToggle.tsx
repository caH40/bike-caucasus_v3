'use client';

import { useId, useState } from 'react';

import CampAttractionMap from '@/components/CampAttractionMap/CampAttractionMap';
import type { TGeoPoint } from '@/types/trail-location';
import styles from './CampAttractionMapToggle.module.css';

type Props = {
  point: TGeoPoint;
  title: string;
};

/**
 * Кнопка «Показать карту» для достопримечательности. Карта загружается
 * только после нажатия.
 */
export default function CampAttractionMapToggle({ point, title }: Props) {
  const [isOpen, setIsOpen] = useState(false);
  const mapId = useId();

  return (
    <div className={styles.wrapper}>
      <button
        type="button"
        className={styles.toggle}
        aria-expanded={isOpen}
        aria-controls={mapId}
        onClick={() => setIsOpen((current) => !current)}
      >
        {isOpen ? 'Скрыть карту' : 'Показать карту'}
      </button>

      {isOpen && (
        <div id={mapId}>
          <CampAttractionMap point={point} title={title} />
        </div>
      )}
    </div>
  );
}
