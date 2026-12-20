'use client';

import Link from '@/components/RouteLoading/NavigationLink';
import { useAppSession as useSession } from '@/hooks/useAppSession';

import { TMenuPopup } from '@/types/index.interface';
import PermissionCheck from '@/hoc/permission-check';
import styles from './PopupMenu.module.css';

type Props = {
   
  navLinks: (userId: number | undefined) => TMenuPopup[];
};

/**
 * Popup меню у профиля пользователя.
 */
export default function PopupMenu({ navLinks }: Props) {
  const { data: session } = useSession();

  return (
    <div className={styles.popup}>
      <ul className={styles.list}>
        {navLinks(session?.user.id).map((link) => (
          <PermissionCheck permission={link.permission} key={link.id}>
            <li className={styles.item} key={link.id}>
              <Link href={link.href} className={styles.link}>
                {link.icon && <link.icon squareSize={22} />}

                {link.name}
              </Link>
            </li>
          </PermissionCheck>
        ))}
      </ul>
    </div>
  );
}
