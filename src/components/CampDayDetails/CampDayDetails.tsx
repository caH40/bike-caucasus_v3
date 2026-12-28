import Image from 'next/image';
import dynamic from 'next/dynamic';

import TitleAndLine from '@/components/TitleAndLine/TitleAndLine';
import CampAttractionMapToggle from '@/components/CampAttractionMapToggle/CampAttractionMapToggle';
import CampContacts from '@/components/CampContacts/CampContacts';
import { CAMP_OVERNIGHT_OPTION_LABELS } from '@/constants/camps';
import type {
  TCampContactView,
  TCampOvernightOptionView,
  TCampProgramDayView,
  TCampTransferView,
  TCampTrainerView,
} from '@/types/camp-view';
import styles from './CampDayDetails.module.css';

const MapWithElevation = dynamic(() => import('@/components/Map/MapWrapper'));

type Props = {
  day: TCampProgramDayView;
  organizer: TCampContactView;
  trainers: TCampTrainerView[];
  transfers: TCampTransferView[];
};

/**
 * Возвращает ссылку на Яндекс.Карты для точки ночёвки.
 */
function getMapUrl(option: TCampOvernightOptionView): string | null {
  const point = option.locationData?.point;
  if (!point) {
    return null;
  }

  return `https://yandex.ru/maps/?pt=${point.lon},${point.lat}&z=15&l=map`;
}

/**
 * Подробное описание дня сбора: описание, трек, город и варианты ночёвки.
 */
export default function CampDayDetails({
  day,
  organizer,
  trainers,
  transfers,
}: Props) {
  return (
    <div className={styles.sections}>
      <section>
        <TitleAndLine hSize={2} title="Описание дня" />
        <p className={styles.description}>{day.description}</p>
      </section>

      {day.culturalProgram && (
        <section>
          <TitleAndLine hSize={2} title="Культурная программа" />
          <p className={styles.description}>{day.culturalProgram}</p>
        </section>
      )}

      <section>
        <TitleAndLine hSize={2} title={day.tracks.length > 1 ? 'Треки дня' : 'Трек дня'} />
        {day.tracks.length > 0 ? (
          <div className={styles.trackVariants}>
            {day.tracks.map((track) => (
              <article key={track._id} className={styles.trackVariant}>
                <div className={styles.trackVariantHeader}>
                  <h3 className={styles.trackVariantTitle}>{track.title}</h3>
                  {track.description && (
                    <p className={styles.trackVariantDescription}>
                      {track.description}
                    </p>
                  )}
                </div>

                {track.trackGPX ? (
                  <>
                    <div className={styles.trackBox}>
                      <p className={styles.trackText}>
                        GPX-трек для навигатора и планирования поездки.
                      </p>
                      <a href={track.trackGPX} download className={styles.trackLink}>
                        Скачать GPX-трек
                      </a>
                    </div>
                    <div className={styles.trackMap}>
                      <MapWithElevation url={track.trackGPX} showStats />
                    </div>
                  </>
                ) : (
                  <p className={styles.trackText}>
                    GPX-трек этого варианта пока не опубликован.
                  </p>
                )}
              </article>
            ))}
          </div>
        ) : (
          <p className={styles.trackText}>Треки этого дня пока не опубликованы.</p>
        )}
      </section>

      {day.cityInfo.length > 0 && (
        <section>
          <TitleAndLine hSize={2} title="Город и достопримечательности" />
          <div className={styles.cityList}>
            {day.cityInfo.map((city, index) => (
              <div key={`${city.name}-${index}`} className={styles.cityBlock}>
                <div className={styles.cityContent}>
                  <h3 className={styles.cityTitle}>{city.name}</h3>
                  <p className={styles.cityDescription}>{city.description}</p>

                  {city.attractions.length > 0 && (
                    <ul className={styles.attractions}>
                      {city.attractions.map((attraction) => (
                        <li key={attraction.title} className={styles.attraction}>
                          {attraction.imageUrl && (
                            <div className={styles.attractionImage}>
                              <Image
                                src={attraction.imageUrl}
                                alt={`${attraction.title} — фото`}
                                fill
                                sizes="(max-width: 760px) 100vw, 300px"
                                className={styles.attractionImageImg}
                              />
                            </div>
                          )}

                          <div className={styles.attractionContent}>
                            <h4 className={styles.attractionTitle}>{attraction.title}</h4>
                            {attraction.description && (
                              <p className={styles.attractionDescription}>
                                {attraction.description}
                              </p>
                            )}

                            {attraction.locationData?.point && (
                              <CampAttractionMapToggle
                                point={attraction.locationData.point}
                                title={attraction.title}
                              />
                            )}
                          </div>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {day.overnight && (
        <section>
          <TitleAndLine hSize={2} title="Где ночуем" />
          {day.overnight.description && (
            <p className={styles.overnightDescription}>{day.overnight.description}</p>
          )}

          <div className={styles.overnightGrid}>
            {day.overnight.options.map((option) => {
              const mapUrl = getMapUrl(option);

              return (
                <div key={option._id} className={styles.overnightOption}>
                  <div className={styles.optionTop}>
                    <span className={styles.optionType}>
                      {CAMP_OVERNIGHT_OPTION_LABELS[option.type]}
                    </span>
                    {option.isRecommended && (
                      <span className={styles.recommended}>Рекомендуем</span>
                    )}
                  </div>

                  {option.photos[0] && (
                    <div className={styles.optionPhoto}>
                      <Image
                        src={option.photos[0]}
                        alt={`${option.title} — фото`}
                        fill
                        sizes="(max-width: 760px) 100vw, 320px"
                        className={styles.optionImage}
                      />
                    </div>
                  )}

                  <h3 className={styles.optionTitle}>{option.title}</h3>

                  {option.description && (
                    <p className={styles.optionDescription}>{option.description}</p>
                  )}
                  {option.address && <p className={styles.optionAddress}>{option.address}</p>}
                  {option.price !== null && (
                    <p className={styles.optionPrice}>
                      от {option.price.toLocaleString('ru-RU')} ₽ / ночь
                    </p>
                  )}

                  {option.amenities.length > 0 && (
                    <ul className={styles.amenities}>
                      {option.amenities.map((amenity) => (
                        <li key={amenity}>{amenity}</li>
                      ))}
                    </ul>
                  )}

                  {mapUrl && (
                    <a
                      href={mapUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className={styles.optionLink}
                    >
                      Открыть на карте ↗
                    </a>
                  )}
                </div>
              );
            })}
          </div>
        </section>
      )}

      <CampContacts
        organizer={organizer}
        trainers={trainers}
        transfers={transfers}
      />
    </div>
  );
}
