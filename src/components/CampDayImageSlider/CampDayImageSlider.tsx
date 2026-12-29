'use client';

import Image from 'next/image';
import { useEffect, useState } from 'react';

import type { TCampProgramDayImage } from '@/types/camp-view';
import styles from './CampDayImageSlider.module.css';

type Props = {
  images: TCampProgramDayImage[];
  alt: string;
  sizes: string;
  imageClassName?: string;
  trackTitlePrefix?: string;
  priority?: boolean;
};

const SLIDE_INTERVAL_MS = 4000;

/**
 * Автоматически переключает изображения дня без элементов управления.
 */
export default function CampDayImageSlider({
  images,
  alt,
  sizes,
  imageClassName,
  trackTitlePrefix,
  priority = false,
}: Props) {
  const [activeIndex, setActiveIndex] = useState(0);

  useEffect(() => {
    if (images.length <= 1) {
      return;
    }

    const timer = window.setInterval(() => {
      setActiveIndex((index) => (index + 1) % images.length);
    }, SLIDE_INTERVAL_MS);

    return () => window.clearInterval(timer);
  }, [images.length]);

  if (images.length === 0) {
    return null;
  }

  const currentIndex = activeIndex % images.length;
  const currentImage = images[currentIndex];

  return (
    <>
      {images.map((image, index) => (
        <Image
          key={`${image.url}-${index}`}
          src={image.url}
          alt={image.trackTitle ? `${alt}: ${image.trackTitle}` : alt}
          fill
          sizes={sizes}
          priority={priority && index === 0}
          className={`${styles.image}${imageClassName ? ` ${imageClassName}` : ''}${
            index === currentIndex ? ` ${styles.imageActive}` : ''
          }`}
        />
      ))}

      {trackTitlePrefix && currentImage.trackTitle && (
        <span className={styles.trackTitle}>
          {trackTitlePrefix}
          {currentImage.trackTitle}
        </span>
      )}
    </>
  );
}
