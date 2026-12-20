import { getNewsOne, putNewsOne } from '@/actions/news';
import FormNews from '@/components/UI/Forms/FormNews/FormNews';
import TitleAndLine from '@/components/TitleAndLine/TitleAndLine';
import type { TNewsGetOneDto } from '@/types/dto.types';

type Props = {
  params: Promise<{ urlSlug: string }>;
};

/**
 * Страница редактирования новости.
 */
export default async function NewsEditCurrentPage(props: Props) {
  const params = await props.params;

  const { urlSlug } = params;
  const news: TNewsGetOneDto | null | undefined = await getNewsOne({ urlSlug });

  return (
    <>
      <TitleAndLine title="Редактирование новости" hSize={1} />
      {news ? (
        <FormNews putNewsOne={putNewsOne} newsForEdit={news} />
      ) : (
        <span>Не получены данные Новости для редактирования</span>
      )}
    </>
  );
}
