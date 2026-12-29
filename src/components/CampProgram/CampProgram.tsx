'use client';

import { useSyncExternalStore } from 'react';
import cn from 'classnames/bind';

import CampDayImageSlider from '@/components/CampDayImageSlider/CampDayImageSlider';
import Link from '@/components/RouteLoading/NavigationLink';
import { getCampDayState, orderCampProgramDays } from '@/libs/utils/camps';
import type { TCampProgramDaySummary } from '@/types/camp-view';
import styles from './CampProgram.module.css';

const cx = cn.bind(styles);

let currentTimestamp = Date.now();

function subscribeToDayChange(callback: () => void): () => void {
  const timer = window.setInterval(() => {
    currentTimestamp = Date.now();
    callback();
  }, 60_000);

  return () => window.clearInterval(timer);
}

function getTimestampSnapshot(): number {
  return currentTimestamp;
}

function getServerTimestampSnapshot(): null {
  return null;
}

type Props = {
  program: TCampProgramDaySummary[];
  campUrlSlug: string;
  variant?: 'main' | 'aside';
  activeDayNumber?: number;
};

/**
 * Список дней программы с сортировкой по актуальности и переходом на страницу дня.
 */
export default function CampProgram({
  program,
  campUrlSlug,
  variant = 'main',
  activeDayNumber,
}: Props) {
  const nowTimestamp = useSyncExternalStore<number | null>(
    subscribeToDayChange,
    getTimestampSnapshot,
    getServerTimestampSnapshot
  );
  const now = nowTimestamp === null ? null : new Date(nowTimestamp);
  const orderedDays = orderCampProgramDays(program, now);

  if (orderedDays.length === 0) {
    return <p className={styles.empty}>Программа сбора пока не опубликована.</p>;
  }

  if (variant === 'aside') {
    return (
      <nav className={styles.aside} aria-label="Все дни программы">
        <ol className={styles.asideList}>
          {orderedDays.map((day) => {
            const state = now ? getCampDayState(day.dateISO, now) : null;
            const isActive = activeDayNumber === day.dayNumber;

            return (
              <li key={day.dayNumber}>
                <Link
                  href={`/camps/${campUrlSlug}/days/${day.dayNumber}`}
                  aria-current={isActive ? 'page' : undefined}
                  className={cx('asideLink', {
                    asideLinkActive: isActive,
                    asideLinkCompleted: state === 'completed',
                  })}
                >
                  <span className={styles.asideTop}>
                    <span className={styles.asideDay}>День {day.dayNumber}</span>
                    {state === 'today' && (
                      <span className={styles.badgeToday}>Сегодня</span>
                    )}
                    {state === 'completed' && (
                      <span className={styles.badgeCompleted}>Завершён</span>
                    )}
                  </span>
                  <span className={styles.asideDate}>{day.dateLabel}</span>
                  <span className={styles.asideTitle}>{day.title}</span>
                </Link>
              </li>
            );
          })}
        </ol>
      </nav>
    );
  }

  return (
    <div className={styles.list}>
      {orderedDays.map((day) => {
        const state = now ? getCampDayState(day.dateISO, now) : null;
        const firstTrack = day.tracks[0];

        return (
          <article
            key={day.dayNumber}
            className={cx('day', {
              dayToday: state === 'today',
              dayCompleted: state === 'completed',
              dayNoImage: day.images.length === 0,
            })}
          >
            {day.images.length > 0 && (
              <div className={styles.dayImageWrap}>
                <CampDayImageSlider
                  images={day.images}
                  alt={`День ${day.dayNumber}: ${day.title}`}
                  sizes="(max-width: 640px) 100vw, 200px"
                  imageClassName={styles.dayImage}
                  showTrackTitles={day.tracks.length > 1}
                />
              </div>
            )}

            <div className={styles.dayContent}>
            <div className={styles.dayHeader}>
              <div className={styles.dayMeta}>
                <span className={styles.dayNumber}>День {day.dayNumber}</span>
                <span>{day.dateLabel}</span>
              </div>
              <div className={styles.dayBadges}>
                {state === 'today' && (
                  <span className={styles.badgeToday}>Сегодня</span>
                )}
                {state === 'completed' && (
                  <span className={styles.badgeCompleted}>Завершён</span>
                )}
              </div>
            </div>

            <h3 className={styles.dayTitle}>{day.title}</h3>

            <div className={styles.daySummary}>
              {day.cityName && <span>{day.cityName}</span>}
              {day.tracks.length > 1 ? (
                day.tracks.map((track, index) => (
                  <span key={`${track.title}-${index}`}>
                    <strong className={styles.trackSummaryTitle}>{track.title}</strong>
                    {track.distance !== null && ` — ${track.distance} км`}
                    {track.ascent !== null && ` · ${track.ascent} м набора`}
                  </span>
                ))
              ) : firstTrack ? (
                <>
                  {firstTrack.distance !== null && (
                    <span>{firstTrack.distance} км</span>
                  )}
                  {firstTrack.ascent !== null && (
                    <span>{firstTrack.ascent} м набора</span>
                  )}
                </>
              ) : null}
            </div>

            <div className={styles.dayFooter}>
              <Link
                href={`/camps/${campUrlSlug}/days/${day.dayNumber}`}
                className={styles.dayLink}
              >
                Подробнее о дне <span aria-hidden="true">→</span>
              </Link>
            </div>
            </div>
          </article>
        );
      })}
    </div>
  );
}
