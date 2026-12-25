export type TAuthSecurityMailEvent =
  | 'oauthRegistration'
  | 'accountLinked'
  | 'accountUnlinked';

type Props = {
  event: TAuthSecurityMailEvent;
  providerName: string;
  email: string;
  username?: string;
  server: string;
  date: string;
};

function escapeHtml(value: string): string {
  return value.replace(
    /[&<>"']/g,
    (character) =>
      ({
        '&': '&amp;',
        '<': '&lt;',
        '>': '&gt;',
        '"': '&quot;',
        "'": '&#39;',
      })[character] ?? character
  );
}

/**
 * Письмо о регистрации через внешний сервис, привязке или отвязке способа входа.
 */
export function htmlAuthSecurity({
  event,
  providerName,
  email,
  username,
  server,
  date,
}: Props): string {
  const safeProvider = escapeHtml(providerName);
  const safeEmail = escapeHtml(email);
  const safeUsername = username ? escapeHtml(username) : '';
  const settingsUrl = `${server}/account/details`;

  const content = {
    oauthRegistration: {
      title: 'Добро пожаловать на Bike-Caucasus!',
      paragraphs: [
        `${date} вы зарегистрировались на сайте <a href="${server}" target="_blank">bike-caucasus.ru</a> через сервис <strong>${safeProvider}</strong>.`,
        `Основной email аккаунта: <strong>${safeEmail}</strong>.`,
        ...(safeUsername ? [`Ваш логин для входа по паролю: <strong>${safeUsername}</strong>.`] : []),
        `Управлять способами входа можно в <a href="${settingsUrl}" target="_blank">настройках аккаунта</a>.`,
      ],
      warning:
        'Если вы не регистрировались на сайте, пожалуйста, напишите нам на support@bike-caucasus.ru.',
    },
    accountLinked: {
      title: 'Новый способ входа',
      paragraphs: [
        `${date} к аккаунту <strong>${safeEmail}</strong> привязан новый способ входа — <strong>${safeProvider}</strong>.`,
        'Теперь этот сервис можно использовать для входа в аккаунт.',
        `Проверить привязанные способы входа можно в <a href="${settingsUrl}" target="_blank">настройках аккаунта</a>.`,
      ],
      warning:
        'Если вы не привязывали этот способ входа, немедленно напишите нам на support@bike-caucasus.ru.',
    },
    accountUnlinked: {
      title: 'Способ входа отвязан',
      paragraphs: [
        `${date} от аккаунта <strong>${safeEmail}</strong> отвязан способ входа — <strong>${safeProvider}</strong>.`,
        'Использовать этот сервис для входа в данный аккаунт больше нельзя. Остальные привязанные способы входа продолжат работать.',
        `Проверить привязанные способы входа можно в <a href="${settingsUrl}" target="_blank">настройках аккаунта</a>.`,
      ],
      warning:
        'Если вы не отвязывали этот способ входа, немедленно напишите нам на support@bike-caucasus.ru.',
    },
  }[event];

  return `
  <!DOCTYPE html PUBLIC "-//W3C//DTD XHTML 1.0 Transitional//EN" "http://www.w3.org/TR/xhtml1/DTD/xhtml1-transitional.dtd">
  <html lang="ru">
    <head>
      <meta http-equiv="Content-Type" content="text/html; charset=utf-8" />
      <meta name="viewport" content="width=device-width, initial-scale=1.0" />
      <title>${content.title}</title>
    </head>
    <body style="margin: 0; padding: 0; min-width: 100%; background-color: #f5f5f5">
      <center style="width: 100%; table-layout: fixed; background-color: #f5f5f5; padding: 40px 0">
        <div style="max-width: 600px; background-color: #ffffff; box-shadow: 0 0 10px #00000020">
          <table
            align="center"
            border="0"
            cellspacing="0"
            cellpadding="0"
            role="presentation"
            style="color: #000000; font-family: Poppins, Arial, Helvetica, sans-serif; background-color: #ffffff; width: 100%; max-width: 600px"
          >
            <tr style="background: linear-gradient(90.53deg, #0d2e4d 38.84%, #174413 99.76%)">
              <td style="padding: 20px 0 20px 30px">
                <a href="${server}" target="_blank">
                  <img src="${server}/images/icons/Logo.png" alt="logo bike-caucasus" border="0" width="160" />
                </a>
              </td>
            </tr>
            <tr>
              <td style="padding: 20px 30px; font-family: Roboto, Arial, Helvetica, sans-serif; font-size: 15px; letter-spacing: 0.03em">
                <h1 style="margin: 0 0 20px; font-family: Montserrat, sans-serif; font-size: 22px; font-weight: 700">
                  ${content.title}
                </h1>
                <p style="margin: 0 0 20px">Здравствуйте!</p>
                ${content.paragraphs
                  .map((paragraph) => `<p style="margin: 0 0 15px">${paragraph}</p>`)
                  .join('')}
                <p style="margin: 20px 0 0"><strong>Внимание!</strong> ${content.warning}</p>
                <p style="margin: 20px 0 0">С уважением, команда Bike-Caucasus.</p>
              </td>
            </tr>
            <tr>
              <td align="center" style="padding: 0 0 20px">
                <a href="https://t.me/velokmv" target="_blank">
                  <img src="${server}/images/icons/telegram.png" alt="Группа в Телеграм" border="0" width="30" />
                </a>
              </td>
            </tr>
          </table>
        </div>
      </center>
    </body>
  </html>
  `;
}
