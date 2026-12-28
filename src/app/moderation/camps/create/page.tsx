import Link from '@/components/RouteLoading/NavigationLink';
import IconCreate from '@/components/Icons/IconCreate';
import TitleAndLine from '@/components/TitleAndLine/TitleAndLine';
import FormCamp from '@/components/UI/Forms/FormCamp/FormCamp';
import { getCampOrganizer } from '@/actions/camps';
import styles from '../ModerationCamps.module.css';

export const dynamic = 'force-dynamic';

/**
 * Страница создания сбора.
 */
export default async function CampCreatePage() {
  const organizerRes = await getCampOrganizer();

  if (!organizerRes.ok || !organizerRes.data) {
    return (
      <div className={styles.page}>
        <TitleAndLine hSize={1} title="Создание сбора" Icon={IconCreate} />
        <p className={styles.missing}>
          Для создания сбора сначала создайте организатора в{' '}
          <Link href="/moderation/organizer/create">настройках организатора</Link>.
        </p>
      </div>
    );
  }

  return (
    <div className={styles.page}>
      <TitleAndLine hSize={1} title="Создание сбора" Icon={IconCreate} />
      <p className={styles.lead}>
        Организатор: <strong>{organizerRes.data.name}</strong>. После создания
        страница сбора станет доступна для редактирования, а также откроются вкладки
        программы по дням, тренеров и трансфера.
      </p>
      <FormCamp mode="create" />
    </div>
  );
}
