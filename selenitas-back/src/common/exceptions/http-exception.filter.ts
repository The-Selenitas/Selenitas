import {
  ArgumentsHost,
  Catch,
  ExceptionFilter,
  HttpException,
  HttpStatus,
  Logger,
} from '@nestjs/common';
import type { Request, Response } from 'express';
import { ErrorCodes, type ErrorCode } from '../constants/error-codes.constant.js';

/** Fitxes HTTP estándar (03_diseno/contratos_api.md §3). */
const HTTP_STATUS_PHRASES: Record<number, string> = {
  400: 'Bad Request',
  401: 'Unauthorized',
  403: 'Forbidden',
  404: 'Not Found',
  409: 'Conflict',
  422: 'Unprocessable Entity',
  429: 'Too Many Requests',
  500: 'Internal Server Error',
  503: 'Service Unavailable',
};

interface ValidationDetail {
  field: string;
  constraints: string[];
}

interface ErrorBody {
  statusCode: number;
  error: string;
  message: string;
  code: ErrorCode;
  path: string;
  timestamp: string;
  details?: ValidationDetail[];
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}

function resolveErrorCode(
  status: number,
  body: unknown,
): ErrorCode {
  if (isRecord(body) && typeof body.code === 'string') {
    const known = Object.values(ErrorCodes) as string[];
    if (known.includes(body.code)) {
      return body.code as ErrorCode;
    }
  }
  switch (status) {
    case HttpStatus.BAD_REQUEST:
      return ErrorCodes.VALIDATION_ERROR;
    case HttpStatus.UNAUTHORIZED:
      return ErrorCodes.UNAUTHORIZED;
    case HttpStatus.FORBIDDEN:
      return ErrorCodes.FORBIDDEN;
    case HttpStatus.NOT_FOUND:
      return ErrorCodes.RESOURCE_NOT_FOUND;
    case HttpStatus.CONFLICT:
      return ErrorCodes.BUSINESS_RULE_VIOLATION;
    case HttpStatus.UNPROCESSABLE_ENTITY:
      return ErrorCodes.BUSINESS_RULE_VIOLATION;
    case HttpStatus.TOO_MANY_REQUESTS:
      return ErrorCodes.RATE_LIMITED;
    default:
      return ErrorCodes.INTERNAL_ERROR;
  }
}

/**
 * Filtro global de excepciones HTTP (03_diseno/contratos_api.md §3).
 *
 * Estandariza `statusCode`, `error`, `message`, `code`, `path` y `timestamp`,
 * añade `details` en errores de validación y nunca expone stack traces ni PII.
 */
@Catch()
export class HttpExceptionFilter implements ExceptionFilter {
  private readonly logger = new Logger(HttpExceptionFilter.name);

  catch(exception: unknown, host: ArgumentsHost): void {
    const ctx = host.switchToHttp();
    const response = ctx.getResponse<Response>();
    const request = ctx.getRequest<Request>();

    const isHttp = exception instanceof HttpException;
    const status = isHttp
      ? exception.getStatus()
      : HttpStatus.INTERNAL_SERVER_ERROR;
    const rawBody: unknown = isHttp ? exception.getResponse() : undefined;

    const code = resolveErrorCode(status, rawBody);
    let message =
      status === HttpStatus.INTERNAL_SERVER_ERROR
        ? 'Internal server error.'
        : isHttp
          ? exception.message
          : 'Internal server error.';
    let details: ValidationDetail[] | undefined;

    if (isRecord(rawBody)) {
      if (typeof rawBody.message === 'string') {
        message = rawBody.message;
      } else if (Array.isArray(rawBody.message)) {
        message = 'Validation failed.';
        details = rawBody.message
          .filter((entry): entry is string => typeof entry === 'string')
          .map((entry) => {
            const separator = entry.indexOf(' ');
            return {
              field: separator > 0 ? entry.slice(0, separator) : entry,
              constraints: [entry],
            };
          });
      }
    }

    const body: ErrorBody = {
      statusCode: status,
      error: HTTP_STATUS_PHRASES[status] ?? 'Error',
      message,
      code,
      path: request.url,
      timestamp: new Date().toISOString(),
      ...(details ? { details } : {}),
    };

    if (!isHttp) {
      this.logger.error(
        `${request.method} ${request.url} -> ${status} ${code}`,
        exception instanceof Error ? exception.stack : String(exception),
      );
    } else {
      this.logger.warn(`${request.method} ${request.url} -> ${status} ${code}`);
    }

    response.status(status).json(body);
  }
}
