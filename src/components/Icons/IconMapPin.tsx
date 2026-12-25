import type { TIconProps } from '@/types/index.interface';

/**
 * Контурная иконка метки на карте.
 */
export default function IconMapPin({ squareSize = 24 }: TIconProps) {
  return (
    <svg
      width={squareSize}
      height={squareSize}
      viewBox="0 0 24 24"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
    >
      <path
        d="M12 21s7-5.25 7-11a7 7 0 1 0-14 0c0 5.75 7 11 7 11Z"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <circle cx="12" cy="10" r="2.5" stroke="currentColor" strokeWidth="1.8" />
    </svg>
  );
}
