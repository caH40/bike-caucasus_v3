'use client';

import type { Dispatch, ReactNode, SetStateAction } from 'react';
import cn from 'classnames/bind';

import type { TOptions } from '@/types/index.interface';
import styles from './TabLabels.module.css';

const cx = cn.bind(styles);

type Props = {
  buttons: TOptions[];
  activeIdBtn: number;
  setActiveIdBtn: Dispatch<SetStateAction<number>>;
  ariaLabel: string;
  idPrefix: string;
  invalidIds?: number[];
  children: ReactNode;
};

/**
 * Прямоугольные вкладки-этикетки над содержимым. Активная вкладка визуально
 * продолжается в панель под ней.
 */
export default function TabLabels({
  buttons,
  activeIdBtn,
  setActiveIdBtn,
  ariaLabel,
  idPrefix,
  invalidIds = [],
  children,
}: Props) {
  return (
    <div className={styles.root}>
      <div className={styles.tabList} role="tablist" aria-label={ariaLabel}>
        {buttons.map((button) => {
          const isActive = button.id === activeIdBtn;
          const isInvalid = invalidIds.includes(button.id);

          return (
            <button
              key={button.id}
              type="button"
              role="tab"
              id={`${idPrefix}-tab-${button.name}`}
              aria-controls={`${idPrefix}-panel-${button.name}`}
              aria-selected={isActive}
              aria-label={isInvalid ? `${button.translation}: есть ошибки` : undefined}
              className={cx('tab', { tabActive: isActive, tabError: isInvalid })}
              onClick={() => setActiveIdBtn(button.id)}
            >
              <span className={styles.labelFull}>{button.translation}</span>
              <span className={styles.labelShort}>
                {button.shortTranslation ?? button.translation}
              </span>
            </button>
          );
        })}
      </div>

      <div className={styles.panels}>{children}</div>
    </div>
  );
}
