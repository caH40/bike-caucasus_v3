import { getServerSession } from '@/lib/auth-session';

import UnderConstruction from '@/components/UnderConstruction/UnderConstruction';

export default async function TeamPage() {
  const session = await getServerSession();
  if (!session || !session.user.idDB) {
    return <h1>Не получен id пользователя</h1>;
  }

  return (
    <div>
      <h1>Team</h1>
      <UnderConstruction />
    </div>
  );
}
