/**
 * Привязанный к аккаунту способ входа Better Auth без токенов и прочих приватных данных.
 */
export type TAuthAccountLink = {
  id: string;
  providerId: string;
  createdAt: string;
};

/**
 * Способы входа аккаунта и логин для входа по паролю.
 */
export type TAuthAccountsData = {
  accounts: TAuthAccountLink[];
  username: string | null;
};
