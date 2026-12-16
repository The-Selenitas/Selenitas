import {
  BadRequestException,
  BadRequestExceptionOptions,
} from '@nestjs/common';

/**
 * Excepción de reglas de negocio del dominio (400 Bad Request).
 *
 * Se usa para validaciones de dominio como:
 * - Stock insuficiente por sede.
 * - Cupo de crédito excedido.
 * - Cliente en mora.
 * - Tenant o sede no encontrada / no autorizada.
 */
export class BusinessException extends BadRequestException {
  constructor(message: string, options?: BadRequestExceptionOptions) {
    super(message, options);
  }
}
