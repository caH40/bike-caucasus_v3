import { getUserFullName } from '@/libs/utils/profile';
import type { IUserModel } from '@/types/models.interface';
import type {
  TCampRegistration,
  TDtoCampRegistration,
} from '@/types/camp-registration';

type TParticipantUser = Pick<
  IUserModel,
  '_id' | 'id' | 'person' | 'email' | 'phone' | 'preferences'
>;

type TPopulatedCampRegistration = Omit<TCampRegistration, 'user'> & {
  user: TParticipantUser | null;
};

/**
 * Преобразует регистрацию на сбор в данные для кабинета организатора.
 */
export function dtoCampRegistration(
  registration: TPopulatedCampRegistration
): TDtoCampRegistration {
  const user = registration.user;

  return {
    _id: registration._id.toString(),
    userId: user?._id.toString() ?? '',
    name: user
      ? getUserFullName({
          person: user.person,
          showPatronymic: user.preferences?.showPatronymic ?? false,
        })
      : 'Пользователь удалён',
    email: user?.email ?? '',
    phone: user?.phone ?? null,
    status: registration.status,
    paymentStatus: registration.paymentStatus,
    createdAt: registration.createdAt.toISOString(),
  };
}
