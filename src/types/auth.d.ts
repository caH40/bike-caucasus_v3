export type TSessionUser = {
  role: {
    name: string;
    description: string;
    permissions: string[];
  };
  id: number; // числовой id, присваиваемый при регистрации
  provider: string; // название провайдера (например, 'google', 'credentials')
  idDB: string; // строка MongoDB _id
  authUserId?: string; // id пользователя в Better Auth
  name?: string | null;
  email?: string | null;
  image?: string | null;
};
