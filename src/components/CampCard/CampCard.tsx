import Image from 'next/image';

import Link from '@/components/RouteLoading/NavigationLink';
import { CAMP_COMMERCIAL_LABELS, CAMP_PAYMENT_STATUS_LABELS } from '@/constants/camps';
import { bikeTypesMap } from '@/constants/trail';
import { formatDateInterval, getFullDaysFromDates } from '@/libs/utils/calendar';
import { getCampPlaceLabel } from '@/libs/utils/camps';
import { declineDays } from '@/libs/utils/decline';
import { blurBase64 } from '@/libs/image';
import type { TCamp } from '@/types/camp';
import styles from './CampCard.module.css';

type Props = {
  camp: Pick<
    TCamp,
    | 'name'
    | 'urlSlug'
    | 'shortDescription'
    | 'startDate'
    | 'endDate'
    | 'price'
    | 'isCommercial'
    | 'bikeTypes'
    | 'difficultyLevel'
    | 'posterUrl'
    | 'meetingPlace'
    | 'meetingPlaceData'
  >;
};

/**
 * Карточка многодневного велосипедного сбора.
 */
export default function CampCard({ camp }: Props) {
  const durationDays = getFullDaysFromDates({
    startDate: camp.startDate,
    endDate: camp.endDate,
  }) + 1;
  const bikeTypeLabels = camp.bikeTypes.map(
    (bikeType) => bikeTypesMap.get(bikeType)?.translation ?? 'Велосипед'
  );
  const meetingPlaceLabel = getCampPlaceLabel(camp.meetingPlaceData, camp.meetingPlace);

  return (
    <article className={styles.card}>
      {camp.posterUrl && (
        <Link href={`/camps/${camp.urlSlug}`} className={styles.cover}>
          <Image
            src={camp.posterUrl}
            alt={`Постер сбора «${camp.name}»`}
            fill
            sizes="(max-width: 768px) 100vw, (max-width: 1200px) 50vw, 33vw"
            className={styles.image}
            placeholder="blur"
            blurDataURL={blurBase64}
          />
          <span className={styles.duration}>{declineDays(durationDays)}</span>
        </Link>
      )}

      <div className={styles.content}>
        {!camp.posterUrl && (
          <span className={styles.durationInline}>{declineDays(durationDays)}</span>
        )}
        <p className={styles.date}>
          {formatDateInterval({ startDate: camp.startDate, endDate: camp.endDate })}
        </p>

        <h3 className={styles.title}>
          <Link href={`/camps/${camp.urlSlug}`}>{camp.name}</Link>
        </h3>

        <p className={styles.description}>{camp.shortDescription}</p>

        <div className={styles.meta}>
          {meetingPlaceLabel && <span>{meetingPlaceLabel}</span>}
          <span>
            {camp.isCommercial
              ? CAMP_COMMERCIAL_LABELS.commercial
              : CAMP_COMMERCIAL_LABELS.nonCommercial}
          </span>
          {bikeTypeLabels.map((label) => (
            <span key={label}>{label}</span>
          ))}
          <span>{camp.difficultyLevel}</span>
        </div>

        <div className={styles.footer}>
          {camp.isCommercial ? (
            <span className={styles.price}>
              <span className={styles.priceFrom}>от </span>
              {camp.price.toLocaleString('ru-RU')} ₽
            </span>
          ) : (
            <span className={styles.freeNote}>{CAMP_PAYMENT_STATUS_LABELS.free}</span>
          )}
          <Link href={`/camps/${camp.urlSlug}`} className={styles.more}>
            Подробнее <span aria-hidden="true">→</span>
          </Link>
        </div>
      </div>
    </article>
  );
}
