import { ValidationPipe, type INestApplication } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import {
  DocumentBuilder,
  SwaggerModule,
  type OpenAPIObject,
} from '@nestjs/swagger';

export const API_GLOBAL_PREFIX = 'api/v1';
export const SWAGGER_UI_PATH = 'api/docs';
export const SWAGGER_JSON_PATH = 'api/docs-json';
export const SWAGGER_YAML_PATH = 'api/docs-yaml';
/** Nombre por defecto del esquema Bearer que referencian `@ApiBearerAuth()` y los DTOs. */
export const SWAGGER_BEARER_SCHEME = 'bearer';

/** Documento OpenAPI Code-First (03_diseno/contratos_api.md §2, DRY). */
export function buildSwaggerConfig(): Omit<OpenAPIObject, 'paths'> {
  return new DocumentBuilder()
    .setTitle('Arkad API')
    .setDescription('API multi-tenant de Arkad / Selenitas')
    .setVersion('1.0')
    .addBearerAuth(
      {
        type: 'http',
        scheme: 'bearer',
        bearerFormat: 'JWT',
        in: 'header',
      },
      SWAGGER_BEARER_SCHEME,
    )
    .build();
}

/**
 * Configuración HTTP compartida entre `main.ts`, pruebas e2e y exportación OpenAPI.
 *
 * Centralizar aquí el prefijo `/api/v1`, `ValidationPipe`, CORS y Swagger evita
 * que los tests corran contra una app distinta a la que se despliega.
 */
export function configureHttpApp(app: INestApplication): void {
  const configService = app.get(ConfigService);

  app.setGlobalPrefix(API_GLOBAL_PREFIX);

  const corsOrigins = configService.get<string[]>('cors.origin') ?? [
    'http://localhost:3000',
  ];
  const isWildcard = corsOrigins.length === 1 && corsOrigins[0] === '*';

  app.enableCors({
    origin: isWildcard ? '*' : corsOrigins,
    credentials: !isWildcard,
  });

  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
    }),
  );

  if (configService.get<boolean>('swagger.enabled', true)) {
    const document = SwaggerModule.createDocument(app, buildSwaggerConfig());
    SwaggerModule.setup(SWAGGER_UI_PATH, app, document, {
      jsonDocumentUrl: SWAGGER_JSON_PATH,
      yamlDocumentUrl: SWAGGER_YAML_PATH,
      swaggerOptions: { persistAuthorization: true },
    });
  }
}
