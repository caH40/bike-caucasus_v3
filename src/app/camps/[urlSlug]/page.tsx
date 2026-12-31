import type { Metadata } from 'next';
import Image from 'next/image';
import { notFound } from 'next/navigation';
import { cache } from 'react';

import {
  getCampParticipants,
  getCampRegistrationState,
  getPublishedCampByUrlSlug,
} from '@/actions/camps';
import Link from '@/components/RouteLoading/NavigationLink';
import CampParticipants from '@/components/CampParticipants/CampParticipants';
import CampRegistrationPopup from '@/components/CampRegistrationPopup/CampRegistrationPopup';
import TitleAndLine from '@/components/TitleAndLine/TitleAndLine';
import CampProgram from '@/components/CampProgram/CampProgram';
import CampContacts from '@/components/CampContacts/CampContacts';
import MenuEllipsisControl from '@/components/UI/Menu/MenuControl/MenuEllipsisControl';
import PermissionCheck from '@/hoc/permission-check';
import {
  CAMP_COMMERCIAL_LABELS,
  CAMP_LEGAL_DOCUMENT_LABELS,
  CAMP_PAYMENT_STATUS_LABELS,
} from '@/constants/camps';
import { getNavLinksCampPopup } from '@/constants/navigation';
import { RECOMMENDATION_TAGS } from '@/constants/recommendations';
import { bikeTypesMap } from '@/constants/trail';
import { formatDateInterval, getFullDaysFromDates } from '@/libs/utils/calendar';
import { getCampPlaceLabel } from '@/libs/utils/camps';
import { toCampProgramDaySummaryWithStats } from '@/libs/utils/camp-track';
import { declineDays } from '@/libs/utils/decline';
import { blurBase64 } from '@/libs/image';
import styles from './CampPage.module.css';

export const dynamic = 'force-dynamic';

type Props = {
  params: Promise<{ urlSlug: string }>;
};

const getCampBySlug = cache((urlSlug: string) =>
  getPublishedCampByUrlSlug({ urlSlug })
);

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { urlSlug } = await params;
  const campRes = await getCampBySlug(urlSlug);
  const camp = campRes.data;

  if (!camp) {
    return { title: 'Сбор не найден' };
  }

  return {
    title: `${camp.name} — велосипедный сбор`,
    description: camp.shortDescription,
    other: {
      yandex_recommendations_tag: RECOMMENDATION_TAGS.archive,
    },
    openGraph: {
      title: camp.name,
      description: camp.shortDescription,
      url: './',
      images: [camp.posterUrl ?? '/images/og/main.jpg'],
      type: 'website',
    },
  };
}

/**
 * Публичная страница многодневного велосипедного сбора.
 * Источник данных пока мок-массив.
 */
export default async function CampPage({ params }: Props) {
  const { urlSlug } = await params;
  const campRes = await getCampBySlug(urlSlug);
  const camp = campRes.data;

  if (!camp) {
    notFound();
  }

  const [registrationStateRes, participantsRes] = await Promise.all([
    getCampRegistrationState({ urlSlug }),
    getCampParticipants({ urlSlug }),
  ]);
  const registrationState = registrationStateRes.data;
  const registeredParticipants = participantsRes.data ?? [];
  const durationDays =
    getFullDaysFromDates({ startDate: camp.startDate, endDate: camp.endDate }) + 1;
  const period = formatDateInterval({
    startDate: camp.startDate,
    endDate: camp.endDate,
  });
  const bikeTypeLabels = camp.bikeTypes.map(
    (bikeType) => bikeTypesMap.get(bikeType)?.translation ?? 'Велосипед'
  );
  const participants = camp.maxParticipants
    ? `${camp.minParticipants ? `от ${camp.minParticipants} до ` : 'до '}${camp.maxParticipants}`
    : 'без ограничения';
  const registrationDeadline = camp.registrationDeadline
    ? formatDateInterval({
        startDate: camp.registrationDeadline,
        endDate: camp.registrationDeadline,
      })
    : 'до старта';
  const program = await Promise.all(
    camp.program.map(toCampProgramDaySummaryWithStats)
  );

  return (
    <article className={styles.page}>
      <nav className={styles.breadcrumbs} aria-label="Навигационная цепочка">
        <Link href="/camps">← Все сборы</Link>
        <span aria-hidden="true">/</span>
        <span>{camp.name}</span>
      </nav>

      <header
        className={`${styles.hero}${
          camp.posterUrl ? '' : ` ${styles.heroWithoutPoster}`
        }`}
      >
        {camp.posterUrl && (
          <div className={styles.poster}>
            <Image
              src={camp.posterUrl}
              alt={`Постер сбора «${camp.name}»`}
              fill
              sizes="(max-width: 1000px) 100vw, 55vw"
              className={styles.posterImage}
              placeholder="blur"
              blurDataURL={blurBase64}
              priority
            />
          </div>
        )}

        <div className={styles.heroInfo}>
          <div className={styles.heroTop}>
            <p className={styles.date}>{period}</p>
            <PermissionCheck
              permission={'moderation.organizer'}
              moderatorIds={camp.moderatorIds}
            >
              <div className={styles.ellipsis} id="popup-control-menu-camp">
                <MenuEllipsisControl
                  urlSlug={camp.urlSlug}
                  id="#popup-control-menu-camp"
                  getMenuItems={getNavLinksCampPopup}
                  messageTooltip="Управление сбором"
                />
              </div>
            </PermissionCheck>
          </div>
          <h1 className={styles.title}>{camp.name}</h1>
          <p className={styles.lead}>{camp.shortDescription}</p>

          <div className={styles.badges}>
            <span className={styles.badge}>{declineDays(durationDays)}</span>
            <span className={styles.badge}>
              {camp.isCommercial
                ? CAMP_COMMERCIAL_LABELS.commercial
                : CAMP_COMMERCIAL_LABELS.nonCommercial}
            </span>
            {bikeTypeLabels.map((label) => (
              <span key={label} className={styles.badge}>
                {label}
              </span>
            ))}
            <span className={styles.badge}>{camp.difficultyLevel}</span>
            {camp.minParticipants !== null && (
              <span
                className={`${styles.badge} ${
                  registeredParticipants.length >= camp.minParticipants
                    ? styles.badgeSuccess
                    : styles.badgeWarning
                }`}
              >
                {registeredParticipants.length >= camp.minParticipants
                  ? 'Минимум участников набран'
                  : 'Минимум участников не набран'}
              </span>
            )}
          </div>

          <dl className={styles.heroFacts}>
            <div>
              <dt>Место</dt>
              <dd>
                {getCampPlaceLabel(camp.meetingPlaceData, camp.meetingPlace) ||
                  'Не указано'}
              </dd>
            </div>
            <div>
              <dt>Организатор</dt>
              <dd>
                {camp.organizerUrlSlug ? (
                  <Link
                    href={`/camp-organizers/${camp.organizerUrlSlug}`}
                    className={styles.organizerLink}
                  >
                    {camp.organizerName}
                  </Link>
                ) : (
                  camp.organizerName
                )}
              </dd>
            </div>
            <div>
              <dt>Участников</dt>
              <dd>{registeredParticipants.length}</dd>
            </div>
          </dl>

          <div className={styles.heroActions}>
            <a href="#program" className={styles.programLink}>
              Смотреть программу <span aria-hidden="true">↓</span>
            </a>
            {registrationState && (
              <CampRegistrationPopup
                urlSlug={camp.urlSlug}
                isAuthenticated={registrationState.isAuthenticated}
                initialStatus={registrationState.registrationStatus}
                initialParticipantsCount={registrationState.participantsCount}
                blockReason={registrationState.blockReason}
                requiresApproval={camp.requiresApproval}
                maxParticipants={camp.maxParticipants}
                minParticipants={camp.minParticipants}
              />
            )}
          </div>
        </div>
      </header>

      <div className={styles.layout}>
        <div className={styles.content}>
          <section>
            <TitleAndLine hSize={2} title="О сборе" />
            <p className={styles.description}>{camp.description}</p>
          </section>

          {camp.gallery.length > 0 && (
            <section>
              <TitleAndLine hSize={2} title="Галерея" />
              <div className={styles.gallery}>
                {camp.gallery.map((url, index) => (
                  <div key={url} className={styles.galleryItem}>
                    <Image
                      src={url}
                      alt={`${camp.name} — фото ${index + 1}`}
                      fill
                      sizes="(max-width: 760px) 100vw, 33vw"
                      className={styles.galleryImage}
                    />
                  </div>
                ))}
              </div>
            </section>
          )}

          <section id="program">
            <TitleAndLine hSize={2} title="Программа по дням" />
            <CampProgram
              program={program}
              campUrlSlug={camp.urlSlug}
            />
          </section>

          {camp.legalDocuments.length > 0 && (
            <section>
              <TitleAndLine hSize={2} title="Правовая информация" />
              <ul className={styles.legalList}>
                {camp.legalDocuments.map((document) => (
                  <li key={document._id.toString()} className={styles.legalItem}>
                    <div>
                      <span className={styles.legalType}>
                        {CAMP_LEGAL_DOCUMENT_LABELS[document.type]}
                      </span>
                      <a
                        href={document.url}
                        className={styles.legalLink}
                        target={document.url.startsWith('http') ? '_blank' : undefined}
                        rel={document.url.startsWith('http') ? 'noopener noreferrer' : undefined}
                      >
                        {document.title}
                      </a>
                      {document.description && (
                        <p className={styles.legalDescription}>{document.description}</p>
                      )}
                    </div>
                    {document.version && (
                      <span className={styles.legalVersion}>ред. {document.version}</span>
                    )}
                  </li>
                ))}
              </ul>
            </section>
          )}

          <CampContacts
            organizer={camp.organizerContact}
            trainers={[]}
            transfers={[]}
          />
        </div>

        <aside className={styles.aside}>
          <section className={styles.summary}>
            <h2 className={styles.summaryTitle}>Условия участия</h2>

            <dl className={styles.summaryList}>
              <div className={styles.summaryRow}>
                <dt>Даты</dt>
                <dd>{period}</dd>
              </div>
              <div className={styles.summaryRow}>
                <dt>Стоимость</dt>
                <dd className={styles.price}>
                  {camp.isCommercial
                    ? `${camp.price.toLocaleString('ru-RU')} ₽`
                    : CAMP_PAYMENT_STATUS_LABELS.free}
                </dd>
              </div>
              {camp.isCommercial && (
                <div className={styles.summaryRow}>
                  <dt>Предоплата</dt>
                  <dd>{camp.prepayment.toLocaleString('ru-RU')} ₽</dd>
                </div>
              )}
              <div className={styles.summaryRow}>
                <dt>Регистрация до</dt>
                <dd>{registrationDeadline}</dd>
              </div>
              <div className={styles.summaryRow}>
                <dt>Участники</dt>
                <dd>{participants}</dd>
              </div>
              <div className={styles.summaryRow}>
                <dt>Организатор</dt>
                <dd>{camp.organizerName}</dd>
              </div>
            </dl>

            {camp.priceIncludes.length > 0 && (
              <div className={styles.listBlock}>
                <h3>В стоимость входит</h3>
                <ul className={styles.includedList}>
                  {camp.priceIncludes.map((item) => (
                    <li key={item}>{item}</li>
                  ))}
                </ul>
              </div>
            )}

            {camp.priceExcludes.length > 0 && (
              <div className={styles.listBlock}>
                <h3>Не входит</h3>
                <ul className={styles.excludedList}>
                  {camp.priceExcludes.map((item) => (
                    <li key={item}>{item}</li>
                  ))}
                </ul>
              </div>
            )}

          </section>

          <CampParticipants participants={registeredParticipants} />
        </aside>
      </div>
    </article>
  );
}
