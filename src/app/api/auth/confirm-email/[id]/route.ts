import { errorRouteHandler } from '@/errors/error-controler';
import { confirmEmailService } from './service';
import { errorLogger } from '@/errors/error';
import { logAuthError } from '@/services/auth-error-logger';

type Params = {
  params: Promise<{ id: string }>;
};

export async function GET(request: Request, props: Params) {
  const params = await props.params;
  try {
    const messageRes = await confirmEmailService(params.id, new Headers(request.headers));

    return Response.json({ message: messageRes });
  } catch (error) {
    errorLogger(error);
    await logAuthError({
      type: 'email-verification',
      stage: 'confirm-email',
      message: error instanceof Error ? error.message : 'Ошибка подтверждения email',
      stack: error instanceof Error ? error.stack : undefined,
    });
    return errorRouteHandler(error, 'error on server');
  }
}
