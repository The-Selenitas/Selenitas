import 'reflect-metadata';
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

/**
 * Exporta el contrato OpenAPI Code-First generado por `@nestjs/swagger` sin
 * necesidad de levantar PostgreSQL ni un servidor HTTP.
 *
 * Uso:
 *   npm run openapi:export -- <ruta-a-selenitas-docs>/03_diseno/openapi.generated.json
 *
 * Por defecto escribe en `../../../selenitas-docs/03_diseno/openapi.generated.json`
 * respecto a `selenitas-back/scripts` (es decir, `selenitas-docs` clonado junto a
 * la carpeta raíz del monorepo). Pasa la ruta como argumento si la tienes en otra carpeta.
 * Es un artefacto GENERADO: nunca editarlo a mano (DRY, contratos_api.md §2).
 */
async function main() {
  process.env.NODE_ENV = 'development';
  process.env.JWT_SECRET = 'openapi-export-dev-secret-0123456789abcdef';
  process.env.JWT_REFRESH_SECRET = 'openapi-export-refresh-secret-9876543210';
  process.env.DATABASE_URL = '';
  process.env.SWAGGER_ENABLED = 'true';

  const scriptDir = dirname(fileURLToPath(import.meta.url));
  const defaultOut = resolve(
    scriptDir,
    '../../../selenitas-docs/03_diseno/openapi.generated.json',
  );
  const outPath = resolve(process.argv[2] ?? defaultOut);

  const [{ Test }, { DataSource }, { SwaggerModule }, appModule, appSetup] =
    await Promise.all([
      import('@nestjs/testing'),
      import('typeorm'),
      import('@nestjs/swagger'),
      import('../dist/app.module.js'),
      import('../dist/config/app-setup.js'),
    ]);

  const repositories = new Map();
  const stubDataSource = {
    isInitialized: false,
    options: { type: 'postgres' },
    entityMetadatas: [],
    manager: { query: async () => [] },
    query: async () => [{ '?column?': 1 }],
    getRepository: (target) => {
      if (!repositories.has(target)) {
        repositories.set(target, {
          find: async () => [],
          findOne: async () => null,
          create: (x) => x,
          save: async (x) => x,
        });
      }
      return repositories.get(target);
    },
    transaction: async (cb) => cb(stubDataSource.manager),
    destroy: async () => undefined,
  };

  const moduleRef = await Test.createTestingModule({
    imports: [appModule.AppModule],
  })
    .overrideProvider(DataSource)
    .useValue(stubDataSource)
    .compile();

  const app = moduleRef.createNestApplication({ logger: false });
  appSetup.configureHttpApp(app);
  await app.init();

  try {
    const document = SwaggerModule.createDocument(
      app,
      appSetup.buildSwaggerConfig(),
    );
    mkdirSync(dirname(outPath), { recursive: true });
    writeFileSync(outPath, `${JSON.stringify(document, null, 2)}\n`, 'utf8');
    console.log(`OpenAPI exportado correctamente a: ${outPath}`);
  } finally {
    await app.close();
  }
}

main().catch((error) => {
  console.error('Error exportando OpenAPI:', error);
  process.exit(1);
});
