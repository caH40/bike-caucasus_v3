import type { Metadata } from 'next';
import { notFound } from 'next/navigation';

import { getPublishedCampByUrlSlug } from '@/actions/camps';
import CampDayImageSlider from '@/components/CampDayImageSlider/CampDayImageSlider';
import Link from '@/components/RouteLoading/NavigationLink';
import CampDayDetails from '@/components/CampDayDetails/CampDayDetails';
import CampProgram from '@/components/CampProgram/CampProgram';
import { RECOMMENDATION_TAGS } from '@/constants/recommendations';
import { getCampDayImageSlides, toCampProgramDayView } from '@/libs/utils/camps';
import {
  getCampTrackStats,
  toCampProgramDaySummaryWithStats,
} from '@/libs/utils/camp-track';
import styles from './CampDayPage.module.css';

export const dynamic = 'force-dynamic';

type Props = {
  params: Promise<{ urlSlug: string; dayNumber: string }>;
};

async function findCampDay(urlSlug: string, rawDayNumber: string) {
  const campRes = await getPublishedCampByUrlSlug({ urlSlug });
  const camp = campRes.data;
  const dayNumber = Number(rawDayNumber);
  const day = camp?.program.find((item) => item.dayNumber === dayNumber);

  return camp && day ? { camp, day } : null;
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { urlSlug, dayNumber } = await params;
  const found = await findCampDay(urlSlug, dayNumber);

  if (!found) {
    return { title: 'День сбора не найден' };
  }

  const { camp, day } = found;

  return {
    title: `${day.title} — ${camp.name}`,
    description: day.description,
    other: {
      yandex_recommendations_tag: RECOMMENDATION_TAGS.archive,
    },
    openGraph: {
      title: day.title,
      description: day.description,
      url: './',
      images: [camp.posterUrl ?? '/images/og/main.jpg'],
      type: 'website',
    },
  };
}

/**
 * Подробная страница одного дня программы велосипедного сбора.
 */
export default async function CampDayPage({ params }: Props) {
  const { urlSlug, dayNumber } = await params;
  const found = await findCampDay(urlSlug, dayNumber);

  if (!found) {
    notFound();
  }

  const { camp, day } = found;
  const view = toCampProgramDayView(day);
  const program = await Promise.all(
    camp.program.map(toCampProgramDaySummaryWithStats)
  );
  const trackStats = await Promise.all(
    view.tracks.map((track) => getCampTrackStats(track.trackGPX))
  );
  const dayImages = getCampDayImageSlides(day);
  const heroImages =
    dayImages.length > 0
      ? dayImages
      : [{ url: camp.posterUrl ?? '/images/og/main.jpg', trackTitle: null }];

  return (
    <article className={styles.page}>
      <nav className={styles.breadcrumbs} aria-label="Навигационная цепочка">
        <Link href="/camps">← Все сборы</Link>
        <span aria-hidden="true">/</span>
        <Link href={`/camps/${camp.urlSlug}`}>{camp.name}</Link>
        <span aria-hidden="true">/</span>
        <span>День {day.dayNumber}</span>
      </nav>

      <header className={styles.hero}>
        <div className={styles.heroImage}>
          <CampDayImageSlider
            images={heroImages}
            alt={
              view.cityInfo
                ? `${view.cityInfo.name} — день сбора`
                : camp.name
            }
            sizes="(max-width: 900px) 100vw, 50vw"
            imageClassName={styles.heroImageImg}
            showTrackTitles={day.tracks.length > 1}
            priority
          />
        </div>
        <div className={styles.heroContent}>
          <p className={styles.eyebrow}>
            День {day.dayNumber} · {view.dateLabel}
          </p>
          <h1 className={styles.title}>{day.title}</h1>

          <div className={styles.meta}>
            {view.cityInfo && <span>{view.cityInfo.name}</span>}
            {view.tracks.map((track, index) => {
              const stats = trackStats[index];

              if (!stats) {
                return null;
              }

              return (
                <span key={track._id}>
                  {view.tracks.length > 1 && (
                    <strong className={styles.trackMetaTitle}>{track.title}: </strong>
                  )}
                  {Math.round(stats.distanceInMeter / 100) / 10} км ·{' '}
                  {stats.ascentInMeter} м набора
                </span>
              );
            })}
          </div>

          <p className={styles.campLink}>
            <Link href={`/camps/${camp.urlSlug}#program`}>← К программе сбора</Link>
          </p>
        </div>
      </header>

      <div className={styles.layout}>
        <div className={styles.content}>
          <CampDayDetails
            day={view}
            organizer={camp.organizerContact}
            trainers={camp.trainerContacts}
            transfers={camp.transferContacts}
          />
        </div>

        <aside className={styles.aside}>
          <h2 className={styles.asideTitle}>Все дни сбора</h2>
          <CampProgram
            program={program}
            campUrlSlug={camp.urlSlug}
            variant="aside"
            activeDayNumber={day.dayNumber}
          />
        </aside>
      </div>

    </article>
  );
}
