import { Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { NestFactory } from '@nestjs/core';
import { AppModule, ObserveInstrument } from './app.module.js';
import { configureHttpApp } from './config/app-setup.js';

async function bootstrap(): Promise<void> {
  const app = await NestFactory.create(AppModule, {
    instrument: ObserveInstrument,
  });

  configureHttpApp(app);
  // Cierre ordenado de conexiones (TypeORM / Observe) ante SIGTERM/SIGINT en contenedores (Docker o AWS App Runner).
  app.enableShutdownHooks();

  const configService = app.get(ConfigService);
  const port = configService.get<number>('port', 3001);
  // 0.0.0.0 permite recibir tráfico en contenedores (AWS App Runner / Docker) sin proxy local.
  await app.listen(port, '0.0.0.0');
  Logger.log(
    `Arkad API escuchando en http://localhost:${port}/api/v1 (Swagger en /api/docs)`,
    'Bootstrap',
  );
}

try {
  await bootstrap();
} catch (error) {
  new Logger('Bootstrap').error(
    'No se pudo iniciar Arkad API (revisar variables de entorno y conexión).',
    error instanceof Error ? error.stack : String(error),
  );
  process.exit(1);
}
