'use client';

import { useEffect, useRef, useState } from 'react';
import Image from 'next/image';

import TitleAndLine from '@/components/TitleAndLine/TitleAndLine';
import type {
  TCampContactView,
  TCampTransferView,
  TCampTrainerView,
} from '@/types/camp-view';
import styles from './CampContacts.module.css';

type Props = {
  organizer: TCampContactView;
  trainers: TCampTrainerView[];
  transfers: TCampTransferView[];
};

type TContactModal = 'organizer' | 'trainers' | 'transfers';

function getTelegramUrl(value: string): string {
  return value.startsWith('http') ? value : `https://t.me/${value.replace(/^@/, '')}`;
}

function getPhoneUrl(value: string): string {
  return `tel:${value.replace(/[^\d+]/g, '')}`;
}

function getPeopleSummary(people: { name: string }[]): string {
  if (people.length === 0) {
    return 'Не указаны';
  }
  if (people.length <= 2) {
    return people.map((person) => person.name).join(', ');
  }
  return `${people[0].name} и ещё ${people.length - 1}`;
}

function ButtonLogo({ src }: { src: string | null }) {
  if (!src) {
    return null;
  }

  return (
    <span className={styles.buttonLogo} aria-hidden="true">
      <Image src={src} alt="" fill sizes="26px" className={styles.buttonLogoImage} />
    </span>
  );
}

function ContactLinks({ contact }: { contact: TCampContactView }) {
  const links = [
    contact.phone && (
      <a key="phone" href={getPhoneUrl(contact.phone)}>
        {contact.phone}
      </a>
    ),
    contact.telegram && (
      <a
        key="telegram"
        href={getTelegramUrl(contact.telegram)}
        target="_blank"
        rel="noopener noreferrer"
      >
        Telegram
      </a>
    ),
  ].filter(Boolean);

  if (links.length === 0) {
    return <p className={styles.contactEmpty}>Контакты не указаны.</p>;
  }

  return <ul className={styles.contactList}>{links}</ul>;
}

function PersonHeader({
  role,
  name,
  image,
}: {
  role: string;
  name: string;
  image: string | null;
}) {
  return (
    <div className={styles.personHeader}>
      {image && (
        <div className={styles.avatar}>
          <Image src={image} alt={name} fill sizes="48px" className={styles.avatarImage} />
        </div>
      )}
      <div>
        <span className={styles.role}>{role}</span>
        <h3 className={styles.name}>{name}</h3>
      </div>
    </div>
  );
}

function VehicleInfo({ transfer }: { transfer: TCampTransferView }) {
  return (
    <div className={styles.vehicle}>
      <span className={styles.vehicleTitle}>Автомобиль</span>
      <dl className={styles.vehicleInfo}>
        <div className={styles.vehicleRow}>
          <dt>Модель</dt>
          <dd>{transfer.vehicle.model}</dd>
        </div>
        <div className={styles.vehicleRow}>
          <dt>Цвет</dt>
          <dd>{transfer.vehicle.color}</dd>
        </div>
        <div className={styles.vehicleRow}>
          <dt>Госномер</dt>
          <dd>{transfer.vehicle.plateNumber}</dd>
        </div>
      </dl>
    </div>
  );
}

/**
 * Компактный блок контактов. Подробности открываются в модальном окне.
 */
export default function CampContacts({ organizer, trainers, transfers }: Props) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const [activeModal, setActiveModal] = useState<TContactModal | null>(null);

  useEffect(() => {
    const dialog = dialogRef.current;

    if (!dialog) {
      return;
    }

    if (activeModal && !dialog.open) {
      dialog.showModal();
    } else if (!activeModal && dialog.open) {
      dialog.close();
    }
  }, [activeModal]);

  const modalTitle =
    activeModal === 'organizer'
      ? 'Организатор'
      : activeModal === 'trainers'
        ? 'Тренеры'
        : 'Трансфер';

  return (
    <section>
      <TitleAndLine hSize={2} title="Контакты" />

      <div className={styles.contactBar}>
        <button
          type="button"
          className={styles.contactButton}
          aria-haspopup="dialog"
          onClick={() => setActiveModal('organizer')}
        >
          <span className={styles.contactButtonTitle}>Организатор</span>
          <span className={styles.contactButtonSummary}>{organizer.name}</span>
        </button>
        {trainers.length > 0 && (
          <button
            type="button"
            className={styles.contactButton}
            aria-haspopup="dialog"
            onClick={() => setActiveModal('trainers')}
          >
            <span className={styles.contactButtonTitleRow}>
              <span className={styles.contactButtonTitleGroup}>
                <ButtonLogo src={trainers[0]?.image ?? null} />
                <span className={styles.contactButtonTitle}>Тренеры</span>
              </span>
              <span className={styles.contactCount}>{trainers.length}</span>
            </span>
            <span className={styles.contactButtonSummary}>
              {getPeopleSummary(trainers)}
            </span>
          </button>
        )}
        {transfers.length > 0 && (
          <button
            type="button"
            className={styles.contactButton}
            aria-haspopup="dialog"
            onClick={() => setActiveModal('transfers')}
          >
            <span className={styles.contactButtonTitleRow}>
              <span className={styles.contactButtonTitleGroup}>
                <ButtonLogo src={transfers[0]?.image ?? null} />
                <span className={styles.contactButtonTitle}>Трансфер</span>
              </span>
              <span className={styles.contactCount}>{transfers.length}</span>
            </span>
            <span className={styles.contactButtonSummary}>
              {getPeopleSummary(transfers)}
            </span>
          </button>
        )}
      </div>

      <dialog
        ref={dialogRef}
        className={styles.dialog}
        aria-labelledby="camp-contacts-dialog-title"
        onClose={() => setActiveModal(null)}
        onClick={(event) => {
          if (event.target === event.currentTarget) {
            setActiveModal(null);
          }
        }}
      >
        <div className={styles.dialogContent}>
          <div className={styles.dialogHeader}>
            <h2 id="camp-contacts-dialog-title" className={styles.dialogTitle}>
              {modalTitle}
            </h2>
            <button
              type="button"
              className={styles.closeButton}
              aria-label="Закрыть окно"
              onClick={() => setActiveModal(null)}
            >
              ×
            </button>
          </div>

          {activeModal === 'organizer' && (
            <div className={styles.modalItem}>
              <PersonHeader role="Организатор" name={organizer.name} image={null} />
              <ContactLinks contact={organizer} />
            </div>
          )}

          {activeModal === 'trainers' && (
            <ul className={styles.modalList}>
              {trainers.map((trainer) => (
                <li key={trainer._id} className={styles.modalItem}>
                  <PersonHeader
                    role="Тренер"
                    name={trainer.name}
                    image={trainer.image}
                  />
                  <ContactLinks contact={trainer} />
                </li>
              ))}
            </ul>
          )}

          {activeModal === 'transfers' && (
            <ul className={styles.transferList}>
              {transfers.map((transfer) => (
                <li key={transfer._id} className={styles.transferItem}>
                  <PersonHeader
                    role="Трансфер"
                    name={transfer.name}
                    image={transfer.image}
                  />
                  <ContactLinks contact={transfer} />
                  <VehicleInfo transfer={transfer} />
                </li>
              ))}
            </ul>
          )}

          {activeModal === 'trainers' && trainers.length === 0 && (
            <p className={styles.contactEmpty}>Тренеры не указаны.</p>
          )}

          {activeModal === 'transfers' && transfers.length === 0 && (
            <p className={styles.contactEmpty}>Трансферы не указаны.</p>
          )}
        </div>
      </dialog>
    </section>
  );
}
