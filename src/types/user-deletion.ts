/**
 * Связанные с пользователем данные, которые проверяются перед удалением аккаунта.
 */
export type TUserDeletionDependency = {
  key: string;
  title: string;
  count: number;
  action: string;
};

/**
 * Предварительная проверка удаления учётной записи пользователя.
 */
export type TUserDeletionPreview = {
  user: {
    id: number;
    name: string;
    email: string;
    username: string | null;
  };
  dependencies: TUserDeletionDependency[];
  blockers: string[];
  canDelete: boolean;
};

/**
 * Результат удаления учётной записи пользователя.
 */
export type TUserDeletionResult = {
  id: number;
  dependencies: TUserDeletionDependency[];
};
