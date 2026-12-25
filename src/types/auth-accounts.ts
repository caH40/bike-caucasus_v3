/**
 * Привязанный к аккаунту способ входа Better Auth без токенов и прочих приватных данных.
 */
export type TAuthAccountLink = {
  id: string;
  providerId: string;
  createdAt: string;
};
