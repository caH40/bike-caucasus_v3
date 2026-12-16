import { User } from '../../../../database/mongodb/Models/User';
import { getAuth } from '@/lib/auth';

type Params = {
  username: string;
  email: string;
  password: string;
};

/**
 * Регистрация пользователя через Better Auth.
 *
 * Учётная запись создаётся Better Auth (пароль хешируется bcrypt в src/lib/auth.ts),
 * письмо подтверждения отправляется автоматически через sendVerificationEmail.
 * Запись приложения (User с публичным id и ролью) создаётся в databaseHooks после
 * создания пользователя Better Auth.
 */
export async function postRegistrationService({
  username,
  email,
  password,
  }: Params, headers?: Headers): Promise<void> {
  const emailLower = email.toLowerCase();
  const usernameLower = username.toLowerCase();

  // Проверка существующего пользователя (для понятного сообщения об ошибке).
  const candidate = await User.findOne({
    $or: [{ email: emailLower }, { 'credentials.username': usernameLower }],
  });

  if (candidate) {
    throw new Error('Ошибка при регистрации. Такой username или email уже зарегистрирован.');
  }

  const auth = await getAuth();
  const created = await auth.api.signUpEmail({
    body: {
      email: emailLower,
      password,
      name: usernameLower,
      username: usernameLower,
      displayUsername: username,
    },
    headers: headers ?? new Headers(),
    asResponse: true,
  });

  if (!created.ok) {
    const errorBody = await created.text().catch(() => '');
    throw new Error(
      `Ошибка при регистрации. Возможно, такой username или email уже зарегистрирован. ${errorBody}`
    );
  }
}
