import { ServiceUnavailableException } from '@nestjs/common';
import { HealthController } from './health.controller.js';
import { ErrorCodes } from '../common/constants/error-codes.constant.js';

describe('HealthController (en-002)', () => {
  it('reporta ok cuando PostgreSQL responde', async () => {
    const dataSource = { query: vi.fn().mockResolvedValue([{ '?column?': 1 }]) };
    const controller = new HealthController(dataSource as any);
    const result = await controller.check();
    expect(result.status).toBe('ok');
    expect(result.database).toBe('up');
    expect(dataSource.query).toHaveBeenCalledWith('SELECT 1');
  });

  it('responde 503 INTERNAL_ERROR cuando PostgreSQL falla', async () => {
    const dataSource = { query: vi.fn().mockRejectedValue(new Error('ECONNREFUSED')) };
    const controller = new HealthController(dataSource as any);
    await expect(controller.check()).rejects.toBeInstanceOf(
      ServiceUnavailableException,
    );
    await expect(controller.check()).rejects.toMatchObject({
      response: expect.objectContaining({ code: ErrorCodes.INTERNAL_ERROR }),
    });
  });
});
