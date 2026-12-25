'use client';

import 'leaflet/dist/leaflet.css';
import { useCallback, useEffect, useId, useRef, useState } from 'react';
import type {
  LeafletMouseEvent,
  Map as LeafletMap,
  Marker as LeafletMarker,
} from 'leaflet';

import Button from '@/components/UI/Button/Button';
import type { ServerResponse } from '@/types/index.interface';
import type { TCityData } from '@/types/city';
import type { TGeoPoint } from '@/types/trail-location';
import styles from './LocationMapPicker.module.css';

type Props = {
  title: string;
  center: TGeoPoint;
  zoom: number;
  initialPoint: TGeoPoint | null;
  initialCity?: TCityData | null;
  onClose: () => void;
  onSelect: (point: TGeoPoint, city: TCityData) => void;
};

type TResolvedPlace = {
  point: TGeoPoint;
  city: TCityData;
};

/**
 * Диалог выбора точки на карте для места маршрута.
 */
export default function LocationMapPicker({
  title,
  center,
  zoom,
  initialPoint,
  initialCity = null,
  onClose,
  onSelect,
}: Props) {
  const titleId = useId();
  const containerRef = useRef<HTMLDivElement>(null);
  const dialogRef = useRef<HTMLDivElement>(null);
  const applyAbortRef = useRef<AbortController | null>(null);
  const [draftPoint, setDraftPoint] = useState<TGeoPoint | null>(initialPoint);
  const [isMapLoading, setIsMapLoading] = useState(true);
  const [mapError, setMapError] = useState('');
  const [isResolvingCity, setIsResolvingCity] = useState(false);
  const [cityError, setCityError] = useState('');
  const [resolvedPlace, setResolvedPlace] = useState<TResolvedPlace | null>(
    initialPoint && initialCity ? { point: initialPoint, city: initialCity } : null
  );
  const centerLat = center.lat;
  const centerLon = center.lon;
  const initialLat = initialPoint?.lat;
  const initialLon = initialPoint?.lon;

  useEffect(() => {
    return () => applyAbortRef.current?.abort();
  }, []);

  const resolveCity = useCallback(async (point: TGeoPoint) => {
    setIsResolvingCity(true);
    setCityError('');
    applyAbortRef.current?.abort();
    const controller = new AbortController();
    applyAbortRef.current = controller;

    try {
      const response = await fetch(
        `/api/geo/cities?lat=${encodeURIComponent(String(point.lat))}&lon=${encodeURIComponent(
          String(point.lon)
        )}`,
        { signal: controller.signal }
      );
      const payload = (await response.json()) as ServerResponse<TCityData>;

      if (controller.signal.aborted) {
        return;
      }

      if (!response.ok || !payload.ok || !payload.data) {
        throw new Error(payload.message || 'Не удалось определить город по выбранной точке');
      }

      setResolvedPlace({ point, city: payload.data });
    } catch (error) {
      if (controller.signal.aborted) {
        return;
      }

      setResolvedPlace(null);
      setCityError(
        error instanceof Error
          ? error.message
          : 'Не удалось определить город по выбранной точке'
      );
    } finally {
      if (!controller.signal.aborted) {
        setIsResolvingCity(false);
      }
    }
  }, []);

  const selectDraftPoint = useCallback(
    (point: TGeoPoint) => {
      setDraftPoint(point);
      setResolvedPlace(null);
      setCityError('');
      void resolveCity(point);
    },
    [resolveCity]
  );

  const handleApply = () => {
    if (!draftPoint || !resolvedPlace) {
      return;
    }

    onSelect(draftPoint, resolvedPlace.city);
  };

  useEffect(() => {
    const previousOverflow = document.body.style.overflow;
    const previousActiveElement =
      document.activeElement instanceof HTMLElement ? document.activeElement : null;

    document.body.style.overflow = 'hidden';
    dialogRef.current?.focus();

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);

    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener('keydown', handleKeyDown);
      previousActiveElement?.focus();
    };
  }, [onClose]);

  useEffect(() => {
    let cancelled = false;
    let map: LeafletMap | null = null;
    let marker: LeafletMarker | null = null;

    const initMap = async () => {
      try {
        const leafletModule = await import('leaflet');
        const L = leafletModule.default;

        if (cancelled || !containerRef.current) {
          return;
        }

        map = L.map(containerRef.current, {
          center: [centerLat, centerLon],
          zoom,
          zoomControl: true,
        });

        L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
          attribution:
            '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
        }).addTo(map);

        const markerIcon = L.icon({
          iconUrl: '/images/icons/start.svg',
          iconSize: [30, 30],
          iconAnchor: [15, 30],
        });

        const setMarker = (point: TGeoPoint | null) => {
          if (marker) {
            marker.remove();
            marker = null;
          }

          if (point && map) {
            marker = L.marker([point.lat, point.lon], {
              icon: markerIcon,
              draggable: true,
            }).addTo(map);

            marker.on('dragend', () => {
              const position = marker?.getLatLng();
              if (position) {
                selectDraftPoint({ lat: position.lat, lon: position.lng });
              }
            });
          }
        };

        if (initialLat !== undefined && initialLon !== undefined) {
          setMarker({ lat: initialLat, lon: initialLon });
        }

        map.on('click', (event: LeafletMouseEvent) => {
          const point = { lat: event.latlng.lat, lon: event.latlng.lng };
          setMarker(point);
          selectDraftPoint(point);
        });

        window.setTimeout(() => {
          if (!cancelled) {
            map?.invalidateSize();
            setIsMapLoading(false);
          }
        }, 0);
      } catch {
        if (!cancelled) {
          setIsMapLoading(false);
          setMapError('Не удалось загрузить карту');
        }
      }
    };

    void initMap();

    return () => {
      cancelled = true;
      map?.remove();
    };
  }, [centerLat, centerLon, zoom, initialLat, initialLon, selectDraftPoint]);

  return (
    <div
      className={styles.overlay}
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) {
          onClose();
        }
      }}
    >
      <div
        ref={dialogRef}
        className={styles.dialog}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        tabIndex={-1}
      >
        <div className={styles.header}>
          <h2 id={titleId} className={styles.title}>
            {title}
          </h2>
          <button
            type="button"
            className={styles.close}
            onClick={onClose}
            aria-label="Закрыть карту"
          >
            ×
          </button>
        </div>

        <p className={styles.help}>
          Кликните по карте или перетащите метку — город определится автоматически.
        </p>

        <div className={styles.mapWrap}>
          <div ref={containerRef} className={styles.map} />
          {isMapLoading && !mapError && (
            <div className={styles.mapStatus} role="status">
              Загрузка карты…
            </div>
          )}
          {mapError && (
            <div className={styles.mapStatus} role="alert">
              {mapError}
            </div>
          )}
        </div>

        <div className={styles.footer}>
          <div className={styles.locationInfo} aria-live="polite">
            {cityError && (
              <span className={styles.error} role="alert">
                {cityError}
              </span>
            )}
            {!cityError && isResolvingCity && (
              <span role="status">Определяем город…</span>
            )}
            {!cityError && !isResolvingCity && resolvedPlace && (
              <span className={styles.place}>
                {resolvedPlace.city.locality}, {resolvedPlace.city.region},{' '}
                {resolvedPlace.city.country}
              </span>
            )}
            <span className={styles.coords}>
              {draftPoint
                ? `Точка: ${draftPoint.lat.toFixed(5)}, ${draftPoint.lon.toFixed(5)}`
                : 'Точка не выбрана'}
            </span>
          </div>
          <div className={styles.actions}>
            <Button name="Отмена" type="button" getClick={onClose} />
            <Button
              name={isResolvingCity ? 'Определяем город…' : 'Выбрать'}
              type="button"
              theme="green"
              disabled={!draftPoint || !resolvedPlace || isMapLoading || isResolvingCity}
              getClick={handleApply}
            />
          </div>
        </div>
      </div>
    </div>
  );
}
