'use client';

import { useState } from 'react';
import { toast } from 'sonner';

import { updateCampRegistrationStatus } from '@/actions/camps';
import {
  CAMP_PAYMENT_STATUS_LABELS,
  CAMP_REGISTRATION_STATUS_LABELS,
} from '@/constants/camps';
import type {
  TCampRegistrationStatus,
  TDtoCampRegistration,
} from '@/types/camp-registration';
import styles from './CampRegistrationsPanel.module.css';

type Props = {
  urlSlug: string;
  initialRegistrations: TDtoCampRegistration[];
};

/**
 * Список участников сбора в кабинете организатора.
 */
export default function CampRegistrationsPanel({
  urlSlug,
  initialRegistrations,
}: Props) {
  const [registrations, setRegistrations] =
    useState<TDtoCampRegistration[]>(initialRegistrations);
  const [busyId, setBusyId] = useState<string | null>(null);
  const activeCount = registrations.filter(
    (registration) =>
      registration.status === 'registered' || registration.status === 'pending'
  ).length;

  const updateStatus = async (
    registrationId: string,
    status: TCampRegistrationStatus
  ) => {
    setBusyId(registrationId);

    try {
      const response = await updateCampRegistrationStatus({
        urlSlug,
        registrationId,
        status,
      });

      if (!response.ok || !response.data) {
        toast.error(response.message);
        return;
      }

      setRegistrations((current) =>
        current.map((registration) =>
          registration._id === registrationId
            ? { ...registration, status: response.data!.status }
            : registration
        )
      );
      toast.success(response.message);
    } finally {
      setBusyId(null);
    }
  };

  return (
    <section className={styles.panel}>
      <div className={styles.header}>
        <h2 className={styles.title}>Участники сбора</h2>
        <span className={styles.count}>Активных: {activeCount}</span>
      </div>

      {registrations.length === 0 ? (
        <p className={styles.empty}>Заявок на участие пока нет.</p>
      ) : (
        <ul className={styles.list}>
          {registrations.map((registration) => (
            <li key={registration._id} className={styles.item}>
              <div className={styles.main}>
                <strong>{registration.name}</strong>
                <div className={styles.contacts}>
                  {registration.email && <span>{registration.email}</span>}
                  {registration.phone && <span>{registration.phone}</span>}
                </div>
                <div className={styles.meta}>
                  <span>{CAMP_REGISTRATION_STATUS_LABELS[registration.status]}</span>
                  <span>{CAMP_PAYMENT_STATUS_LABELS[registration.paymentStatus]}</span>
                  <span>
                    {new Date(registration.createdAt).toLocaleDateString('ru-RU')}
                  </span>
                </div>
              </div>

              <div className={styles.actions}>
                {registration.status === 'pending' && (
                  <>
                    <button
                      type="button"
                      className={styles.confirmButton}
                      disabled={busyId === registration._id}
                      onClick={() =>
                        updateStatus(registration._id, 'registered')
                      }
                    >
                      Подтвердить
                    </button>
                    <button
                      type="button"
                      className={styles.rejectButton}
                      disabled={busyId === registration._id}
                      onClick={() => updateStatus(registration._id, 'rejected')}
                    >
                      Отклонить
                    </button>
                  </>
                )}

                {registration.status === 'registered' && (
                  <button
                    type="button"
                    className={styles.rejectButton}
                    disabled={busyId === registration._id}
                    onClick={() => updateStatus(registration._id, 'canceled')}
                  >
                    Отменить
                  </button>
                )}
              </div>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
