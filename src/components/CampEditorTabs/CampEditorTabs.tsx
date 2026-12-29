'use client';

import { useState } from 'react';

import CampRegistrationsPanel from '@/components/CampRegistrationsPanel/CampRegistrationsPanel';
import TabLabels from '@/components/UI/TabLabels/TabLabels';
import FormCamp from '@/components/UI/Forms/FormCamp/FormCamp';
import FormCampLegalDocuments from '@/components/UI/Forms/FormCampLegalDocuments/FormCampLegalDocuments';
import FormCampProgram from '@/components/UI/Forms/FormCampProgram/FormCampProgram';
import type { TDtoCampForEdit } from '@/types/camp-form';
import type { TDtoCampRegistration } from '@/types/camp-registration';
import type { TOptions } from '@/types/index.interface';
import styles from './CampEditorTabs.module.css';

type TCampEditorTab =
  | 'camp'
  | 'program'
  | 'trainers'
  | 'transfers'
  | 'legal'
  | 'registrations';

type Props = {
  camp: TDtoCampForEdit;
  registrations: TDtoCampRegistration[] | null;
  registrationsMessage: string | null;
};

const CAMP_EDITOR_TABS: TOptions<TCampEditorTab>[] = [
  { id: 0, name: 'camp', translation: 'Сбор' },
  { id: 1, name: 'program', translation: 'Программа по дням', shortTranslation: 'Программа' },
  { id: 2, name: 'trainers', translation: 'Тренеры' },
  { id: 3, name: 'transfers', translation: 'Трансфер' },
  { id: 4, name: 'legal', translation: 'Документы' },
  { id: 5, name: 'registrations', translation: 'Участники' },
];

/**
 * Вкладки редактирования сбора: основные данные, программа по дням,
 * тренеры, трансфер, документы и участники.
 */
export default function CampEditorTabs({
  camp,
  registrations,
  registrationsMessage,
}: Props) {
  const [activeTabId, setActiveTabId] = useState(0);
  const activeTab = CAMP_EDITOR_TABS[activeTabId]?.name ?? 'camp';

  return (
    <div className={styles.wrapper}>
      <TabLabels
        activeIdBtn={activeTabId}
        setActiveIdBtn={setActiveTabId}
        buttons={CAMP_EDITOR_TABS}
        ariaLabel="Разделы редактирования сбора"
        idPrefix="camp-editor"
      >
        <div
          className={styles.panel}
          id="camp-editor-panel-camp"
          role="tabpanel"
          aria-labelledby="camp-editor-tab-camp"
          hidden={activeTab !== 'camp'}
        >
          <FormCamp mode="edit" initialValues={camp} />
        </div>

        <div
          className={styles.panel}
          id="camp-editor-panel-program"
          role="tabpanel"
          aria-labelledby="camp-editor-tab-program"
          hidden={activeTab !== 'program'}
        >
          <FormCampProgram
            urlSlug={camp.urlSlug}
            initialProgram={camp.program}
            startDate={camp.startDate}
            endDate={camp.endDate}
            sameCityForAllDays={camp.sameCityForAllDays}
            sameOvernightForAllDays={camp.sameOvernightForAllDays}
          />
        </div>

        <div
          className={styles.panel}
          id="camp-editor-panel-trainers"
          role="tabpanel"
          aria-labelledby="camp-editor-tab-trainers"
          hidden={activeTab !== 'trainers'}
        >
          <section className={styles.stub}>
            <h2 className={styles.stubTitle}>Тренеры</h2>
            <p className={styles.stubText}>
              Выбор тренеров из пользователей появится после запуска сервиса тренеров.
            </p>
          </section>
        </div>

        <div
          className={styles.panel}
          id="camp-editor-panel-transfers"
          role="tabpanel"
          aria-labelledby="camp-editor-tab-transfers"
          hidden={activeTab !== 'transfers'}
        >
          <section className={styles.stub}>
            <h2 className={styles.stubTitle}>Трансфер</h2>
            <p className={styles.stubText}>
              Выбор трансферов появится после запуска сервиса трансферов.
            </p>
          </section>
        </div>

        <div
          className={styles.panel}
          id="camp-editor-panel-legal"
          role="tabpanel"
          aria-labelledby="camp-editor-tab-legal"
          hidden={activeTab !== 'legal'}
        >
          <FormCampLegalDocuments
            urlSlug={camp.urlSlug}
            initialDocuments={camp.legalDocuments}
          />
        </div>

        <div
          className={styles.panel}
          id="camp-editor-panel-registrations"
          role="tabpanel"
          aria-labelledby="camp-editor-tab-registrations"
          hidden={activeTab !== 'registrations'}
        >
          {registrations ? (
            <CampRegistrationsPanel
              urlSlug={camp.urlSlug}
              initialRegistrations={registrations}
            />
          ) : (
            <p className={styles.stubText}>
              {registrationsMessage ?? 'Не удалось загрузить заявки на сбор.'}
            </p>
          )}
        </div>
      </TabLabels>
    </div>
  );
}
