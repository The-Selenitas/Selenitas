import {
  ExceptionFilter,
  Catch,
  ArgumentsHost,
  HttpException,
  HttpStatus,
  Logger,
} from '@nestjs/common';

/**
 * Filtro global de excepciones HTTP.
 *
 * Estandariza el cuerpo de las respuestas de error sin exponer detalles
 * internos (stack traces, secretos ni PII) al cliente. Registra los errores
 * en el servidor para trazabilidad operativa.
 */
@Catch()
export class HttpExceptionFilter implements ExceptionFilter {
  private readonly logger = new Logger(HttpExceptionFilter.name);

  catch(exception: unknown, host: ArgumentsHost): void {
    const ctx = host.switchToHttp();
    const response = ctx.getResponse();
    const request = ctx.getRequest();

    const isHttp = exception instanceof HttpException;
    const status = isHttp
      ? exception.getStatus()
      : HttpStatus.INTERNAL_SERVER_ERROR;

    const message = isHttp
      ? exception.message
      : 'Error interno del servidor.';

    const errorResponse = {
      statusCode: status,
      timestamp: new Date().toISOString(),
      path: request.url,
      method: request.method,
      message,
    };

    // Log estructurado del error (sin PII ni secretos).
    this.logger.error(
      `${request.method} ${request.url} -> ${status} ${message}`,
      isHttp ? (exception as any).stack ?? '' : (exception as Error)?.stack ?? '',
    );

    response.status(status).json(errorResponse);
  }
}
