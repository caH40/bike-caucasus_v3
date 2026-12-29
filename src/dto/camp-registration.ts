import { getLogoProfile, getUserFullName } from '@/libs/utils/profile';
import type { IUserModel } from '@/types/models.interface';
import type {
  TCampRegistration,
  TDtoCampParticipant,
  TDtoCampRegistration,
} from '@/types/camp-registration';

type TParticipantUser = Pick<
  IUserModel,
  '_id' | 'id' | 'person' | 'email' | 'phone' | 'preferences'
>;

type TPopulatedCampRegistration = Omit<TCampRegistration, 'user'> & {
  user: TParticipantUser | null;
};

type TPublicParticipantUser = Pick<
  IUserModel,
  'id' | 'person' | 'preferences' | 'image' | 'imageFromProvider' | 'provider'
>;

export type TPopulatedPublicCampRegistration = Omit<TCampRegistration, 'user'> & {
  user: TPublicParticipantUser | null;
};

/**
 * Преобразует регистрацию в публичные данные участника без контактов.
 */
export function dtoCampParticipant(
  registration: TPopulatedPublicCampRegistration
): TDtoCampParticipant | null {
  const user = registration.user;

  if (!user?.person?.firstName || !user?.person?.lastName) {
    return null;
  }

  return {
    _id: registration._id.toString(),
    name: getUserFullName({
      person: user.person,
      showPatronymic: user.preferences?.showPatronymic ?? false,
    }),
    image: getLogoProfile(
      user.imageFromProvider,
      user.provider?.image,
      user.image
    ),
    profileId: user.id ?? null,
  };
}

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
