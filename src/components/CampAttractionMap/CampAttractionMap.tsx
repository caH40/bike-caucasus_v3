'use client';

import 'leaflet/dist/leaflet.css';
import { useEffect, useRef } from 'react';

import type { TGeoPoint } from '@/types/trail-location';
import styles from './CampAttractionMap.module.css';

type Props = {
  point: TGeoPoint;
  title: string;
};

/**
 * Небольшая карта достопримечательности с отметкой. Нажатие на отметку
 * открывает маршрут к ней в Яндекс Картах / Навигаторе.
 */
export default function CampAttractionMap({ point, title }: Props) {
  const containerRef = useRef<HTMLDivElement>(null);
  const lat = point.lat;
  const lon = point.lon;

  useEffect(() => {
    let cancelled = false;
    let map: import('leaflet').Map | null = null;

    const initMap = async () => {
      const leafletModule = await import('leaflet');
      const L = leafletModule.default;

      if (cancelled || !containerRef.current) {
        return;
      }

      map = L.map(containerRef.current, {
        center: [lat, lon],
        zoom: 15,
        zoomControl: false,
        scrollWheelZoom: false,
      });

      L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
        attribution:
          '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
      }).addTo(map);

      const markerIcon = L.icon({
        iconUrl: '/images/icons/start.svg',
        iconSize: [30, 30],
        iconAnchor: [15, 30],
        className: styles.marker,
      });

      const marker = L.marker([lat, lon], {
        icon: markerIcon,
        title,
        alt: title,
      }).addTo(map);

      marker.on('click', () => {
        const url = `https://yandex.ru/maps/?rtext=~${lat},${lon}&rtt=auto`;
        window.open(url, '_blank', 'noopener,noreferrer');
      });

      window.setTimeout(() => {
        if (!cancelled) {
          map?.invalidateSize();
        }
      }, 0);
    };

    void initMap();

    return () => {
      cancelled = true;
      map?.remove();
    };
  }, [lat, lon, title]);

  return (
    <div className={styles.wrapper}>
      <div
        ref={containerRef}
        className={styles.map}
        aria-label={`Карта достопримечательности «${title}»`}
      />
      <p className={styles.hint}>
        Нажмите на отметку, чтобы открыть маршрут в навигаторе.
      </p>
    </div>
  );
}
