/* eslint-disable @next/next/no-img-element */
'use client';

import { useWebcamIndex } from '@/hooks/local_storage/useWebcamIndex';
import ArrowsWebcam from '../UI/ArrowWebcam/ArrowsWebcam';
import styles from './Webcam.module.css';
import Pagination from '../UI/Pagination/Pagination';

type Props = {
  forFullScr?: boolean;
};
// const noImage = '/images/transparent800.png';

// Номера камер на сайтеgw.cmo.sai.msu.ru
const webcams = [1, 5, 6, 7, 8];

 
export default function Webcam({ forFullScr }: Props) {
  const [webcamIndex, setWebcamIndex] = useWebcamIndex(webcams.length);

  return (
    <div className={styles.wrapper}>
      {!forFullScr && <h2 className={styles.title}>Вебкамеры на горе Шаджатмаз</h2>}

      <div className={styles.webcam}>
        <ArrowsWebcam
          webcamIndex={webcamIndex}
          setWebcamIndex={setWebcamIndex}
          webcams={webcams}
        />
        <div className={styles.box__img}>
          <img
            className={styles.img}
            src={`https://gw.cmo.sai.msu.ru/webcam${webcams[webcamIndex]}.jpg`}
            alt={`Вебкамера на горе Шаджатмаз webcam${webcams[webcamIndex]}`}
          />
        </div>
      </div>

      <Pagination
        quantityPages={webcams.length}
        page={webcamIndex}
        setPage={setWebcamIndex}
        isFirstPage={webcamIndex === 0}
        isLastPage={webcamIndex === webcams.length - 1}
      />
    </div>
  );
}
