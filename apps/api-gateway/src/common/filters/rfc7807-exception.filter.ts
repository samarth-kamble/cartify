import {
  ArgumentsHost,
  Catch,
  ExceptionFilter,
  HttpException,
  HttpStatus,
} from '@nestjs/common';
import type { Response } from 'express';
import {
  CORRELATION_ID_HEADER,
  type CorrelatedRequest,
} from '../middleware/correlation-id.middleware';

interface ProblemDetails {
  type: string;
  title: string;
  status: number;
  detail: string;
  instance: string;
  correlationId?: string;
  timestamp: string;
}

@Catch()
export class Rfc7807ExceptionFilter implements ExceptionFilter {
  catch(exception: unknown, host: ArgumentsHost): void {
    const ctx = host.switchToHttp();
    const req = ctx.getRequest<CorrelatedRequest>();
    const res = ctx.getResponse<Response>();

    const status =
      exception instanceof HttpException
        ? exception.getStatus()
        : HttpStatus.INTERNAL_SERVER_ERROR;

    const { title, detail } = this.extractTitleAndDetail(exception, status);
    const slug = title.toLowerCase().replace(/[^a-z0-9]+/g, '-');

    const body: ProblemDetails = {
      type: `https://cartify.dev/errors/${slug}`,
      title,
      status,
      detail,
      instance: req.originalUrl,
      correlationId: req.correlationId ?? req.header(CORRELATION_ID_HEADER),
      timestamp: new Date().toISOString(),
    };

    res.status(status).type('application/problem+json').json(body);
  }

  private extractTitleAndDetail(
    exception: unknown,
    status: number,
  ): { title: string; detail: string } {
    const defaultTitle = HttpStatus[status]
      ? HttpStatus[status].replace(/_/g, ' ')
      : 'Internal Server Error';

    if (!(exception instanceof HttpException)) {
      return {
        title: 'Internal Server Error',
        detail:
          exception instanceof Error
            ? exception.message
            : 'An unexpected error occurred',
      };
    }

    const response = exception.getResponse();
    if (typeof response === 'string') {
      return { title: defaultTitle, detail: response };
    }

    if (typeof response === 'object' && response !== null) {
      const record = response as Record<string, unknown>;
      const rawMsg = record.message;
      const detail = Array.isArray(rawMsg)
        ? rawMsg.join('; ')
        : typeof rawMsg === 'string'
          ? rawMsg
          : exception.message;
      const title =
        typeof record.error === 'string' ? record.error : defaultTitle;
      return { title, detail };
    }

    return { title: defaultTitle, detail: exception.message };
  }
}
