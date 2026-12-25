import { headers } from 'next/headers';

import FormAccount from '@/components/UI/FormAccaunt/FormAccount';
import AccountAuthMethods from '@/components/AccountAuthMethods/AccountAuthMethods';
import DeleteOwnAccount from '@/components/DeleteUserAccount/DeleteOwnAccount';
import type { ServerResponse, TFormAccount } from '@/types/index.interface';
import styles from './AccountDetailsPage.module.css';
import { UserService } from '@/services/user';
import { authAccountService } from '@/services/AuthAccount';
import { getServerSession } from '@/lib/auth-session';
import { TUserDto } from '@/types/dto.types';

const userService = new UserService();

type Props = {
  searchParams: Promise<{ error?: string }>;
};

export default async function AccountDetailsPage({ searchParams }: Props) {
  const session = await getServerSession();

  if (!session || !session.user.idDB || !session.user.id) {
    return <h1>Не получен id пользователя</h1>;
  }

  const profile = (await userService.getProfile({
    idDB: session.user.idDB,
    isPrivate: true,
  })) as ServerResponse<TUserDto | null>; // запрос идет isPrivate:true, поэтому TUserDto
  const accounts = await authAccountService.getAccounts(await headers());
  const { error } = await searchParams;

  // обновление данных аккаунта в БД
  const putAccount = async (dataForm: TFormAccount): Promise<ServerResponse<any>> => {
    'use server';

    const response = await userService.putAccount(dataForm);

    return response;
  };
  return (
    <div className={styles.wrapper}>
      {profile?.data && <FormAccount putAccount={putAccount} profile={profile.data} />}
      {profile?.data && accounts.ok && (
        <AccountAuthMethods
          accounts={accounts.data?.accounts ?? []}
          username={accounts.data?.username ?? null}
          email={profile.data.email}
          initialError={error}
        />
      )}
      {profile?.data && (
        <DeleteOwnAccount
          username={accounts.data?.username ?? profile.data.credentials?.username ?? null}
        />
      )}
      {!accounts.ok && <p>Не удалось загрузить способы входа. Обновите страницу.</p>}
    </div>
  );
}
