'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { toast } from 'sonner';

import { deleteLogError } from '@/actions/logs';
import IconDelete from '@/components/Icons/IconDelete';

type Props = {
  logId: string;
};

/**
 * Кнопка удаления лога ошибки.
 */
export default function LogErrorDeleteButton({ logId }: Props) {
  const router = useRouter();
  const [isLoading, setIsLoading] = useState(false);

  const handleDelete = async () => {
    if (isLoading) {
      return;
    }

    const isConfirmed = window.confirm(
      'Удалить выбранный лог ошибки? Действие необратимо.'
    );

    if (!isConfirmed) {
      toast.warning('Удаление лога отменено.');
      return;
    }

    setIsLoading(true);

    try {
      const response = await deleteLogError({ id: logId });

      if (!response.ok) {
        throw new Error(response.message);
      }

      toast.success(response.message);
      router.refresh();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Не удалось удалить лог ошибки.');
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <IconDelete
      squareSize={20}
      colors={{ default: 'red', hover: '#ec9c07' }}
      tooltip={{
        text: isLoading ? 'Удаление...' : 'Удалить лог',
        id: `log-error-delete-${logId}`,
      }}
      getClick={isLoading ? undefined : handleDelete}
    />
  );
}
