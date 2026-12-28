# Arkad / Selenitas — Backend (`selenitas-back`)

API REST multi-tenant del SaaS **Arkad** (SaaS de inventario y finanzas para micro-PYMEs).

- **Stack:** Node.js (LTS 24 en `.nvmrc`), NestJS 11, TypeScript `strict` (**ESM**: `"type": "module"`), TypeORM, PostgreSQL 16 (Docker local o **Amazon RDS/Aurora PostgreSQL** en AWS), JWT + Passport, `@nestjs/swagger` (Code-First), `class-validator`, Vitest + Supertest, Oxlint.
- **Despliegue objetivo en AWS:** `selenitas-front` (Next.js) en **AWS Amplify Hosting**, `selenitas-back` (este servicio NestJS) en **AWS App Runner** como contenedor Docker y base de datos en **Amazon RDS/Aurora PostgreSQL** (cumple el Enunciado: plataforma Cloud pública AWS con URL HTTPS pública).
- **Convenciones oficiales:** repositorio [`selenitas-docs`](https://github.com/The-Selenitas/selenitas-docs):
  - `01_planificacion/workflow_estandares.md` — GitFlow, Conventional Commits, PRs, merge.
  - `03_diseno/contratos_api.md` — prefijo `/api/v1`, DTOs, catálogo de errores HTTP, OpenAPI.
  - `03_diseno/ADR-001.md` — multi-tenancy, `synchronize: false`, límites de capas.

---

## 1. Puesta en marcha rápida

```bash
# 1) Instalar dependencias (misma versión que usa CI)
npm ci --legacy-peer-deps

# 2) Crear tu archivo de entorno local (nunca se sube .env a git)
#    Windows PowerShell: Copy-Item .env.example .env
#    Linux/macOS:        cp .env.example .env

# 3) Levantar PostgreSQL local (opcional si apuntas a una BD remota en RDS; requiere Docker)
docker compose up -d

# 4) Aplicar migraciones versionadas (synchronize está prohibido)
npm run migration:run

# 5) Arrancar en modo watch
npm run start:dev
```

Al arrancar en desarrollo (`PORT=3001` por defecto):

| Recurso | URL |
| --- | --- |
| Health check público | `http://localhost:3001/api/v1/health` |
| Swagger UI | `http://localhost:3001/api/docs` |
| OpenAPI JSON | `http://localhost:3001/api/docs-json` |
| OpenAPI YAML | `http://localhost:3001/api/docs-yaml` |

> **Puertos y despliegue en AWS:** NestJS usa `3001` por defecto en local para no chocar con Next.js (`3000`).
> En producción no se usa EC2 ni Nginx manual: el frontend Next.js se sirve desde **AWS Amplify Hosting** y este backend corre como contenedor en **AWS App Runner**, que termina TLS y enruta el tráfico HTTPS al puerto del contenedor (`PORT` inyectado por la plataforma; la app escucha en `0.0.0.0`). Ver `workflow_estandares.md` §4.

Si no tienes PostgreSQL corriendo puedes **igual correr todas las pruebas** (unitarias y e2e) sin base de datos: los e2e usan un `DataSource` simulado inyectado por Nest (`test/utils/test-app.ts`).

---

## 2. Variables de entorno y validación al arrancar

`AppConfigModule` valida el entorno **antes** de inicializar la aplicación (`src/config/env.validation.ts`, función `validate` de `@nestjs/config`).

En **`NODE_ENV=production`** el proceso aborta con código de salida `1` (fail-fast) si falta alguna variable crítica o tiene valores inseguros; no arranca con secretos por defecto.

| Variable | Default | Reglas / notas |
| --- | --- | --- |
| `NODE_ENV` | `development` | `development`, `test` o `production`. En producción no se lee `.env` (`ignoreEnvFile`). |
| `PORT` | `3001` | Entero `1..65535`. Se escucha en `0.0.0.0`. En App Runner la plataforma inyecta `PORT` (por defecto `8080`) y el puerto del servicio debe coincidir con él. |
| `DATABASE_HOST` / `DATABASE_PORT` | `localhost` / `5432` | Conexión a PostgreSQL por campos. |
| `DATABASE_USERNAME` / `DATABASE_PASSWORD` / `DATABASE_DATABASE` | `postgres` / `postgres` / `arkad` | En producción `DATABASE_PASSWORD` (o `DATABASE_URL`) es obligatorio. |
| `DATABASE_URL` | _(vacío)_ | Cadena `postgresql://...` o `postgres://...` completa; tiene prioridad sobre `host/port/username/password/database`. Recomendada para apuntar al endpoint de Amazon RDS/Aurora (`...rds.amazonaws.com:5432/...`). |
| `DATABASE_SSL` | `false` | Poner `true` para conectar a Amazon RDS/Aurora PostgreSQL con TLS. |
| `TYPEORM_SYNCHRONIZE` | `false` | **Cualquier valor `true` aborta el arranque** en todos los entornos (ADR-001 §3). Además el código lo fuerza a `false`. |
| `TYPEORM_MIGRATIONS_RUN` | `false` | Si es `true`, Nest ejecuta migraciones pendientes al arrancar. En normal se corren con `npm run migration:run`. |
| `TYPEORM_LOGGING` | `false` | `true` registra queries SQL en consola. |
| `JWT_SECRET` / `JWT_REFRESH_SECRET` | solo valores dev locales | Mínimo **32 caracteres**. En producción son obligatorios, distintos entre sí y no pueden ser valores de `.env.example` ni defaults. |
| `JWT_EXPIRES_IN` / `JWT_REFRESH_EXPIRES_IN` | `7d` / `30d` | Formato `<número><s\|m\|h\|d>` o segundos numéricos. |
| `BCRYPT_SALT_ROUNDS` | `12` | Entero `4..14`. |
| `CORS_ORIGIN` | `http://localhost:3000` | Lista de orígenes separados por coma. Si es `*`, se deshabilitan credenciales CORS; en producción `*` está **prohibido**. En AWS debe ser el dominio HTTPS de Amplify (ej. `https://<rama>.<app-id>.amplifyapp.com` o dominio propio). |
| `SWAGGER_ENABLED` | `true` | `false` desactiva Swagger UI y endpoints JSON/YAML de documentación. |
| `LLM_PROVIDER_URL` / `LLM_API_KEY` | _(vacío)_ | Integración LLM opcional (existe respaldo determinista). |
| `OBSERVE_APP_KEY` / `OBSERVE_APP_SECRET` | _(vacío)_ | Telemetría NestJS Observe (opcional en local; ver sección Observe). |

### Topología de despliegue en AWS (sin EC2 ni Supabase)

```
Navegador → AWS Amplify Hosting (Next.js, selenitas-front)
              │  HTTPS → https://<servicio>.<region>.awsapprunner.com (o dominio propio)
              ▼
          AWS App Runner (contenedor Docker de selenitas-back, NestJS en 0.0.0.0:$PORT)
              │  conexión privada vía VPC Connector + Security Group (puerto 5432)
              ▼
          Amazon RDS / Aurora PostgreSQL (backups/snapshots gestionados por AWS)
```

- **Por qué App Runner y no dentro de Amplify:** AWS Amplify Hosting ejecuta aplicaciones web (Next.js SSR/estático), no procesos de servidor NestJS de larga duración (`app.listen`). App Runner aloja el contenedor HTTP de NestJS con HTTPS público gestionado, escalado y health checks sin administrar VMs ni Nginx.
- **Empaquetado para App Runner:** el repo no incluye hoy un `Dockerfile` de producción; debe definirse en `task-011`/`en-005` (p. ej. `Dockerfile` multi-stage en `selenitas-back` publicado a **Amazon ECR**, usando `npm ci --legacy-peer-deps`, `npm run build` y arranque `npm run start:prod`, que ejecuta `node dist/main.js`).
- **Red y BD:** para que App Runner alcance un RDS en subredes privadas hay que adjuntar un **VPC Connector** al servicio y abrir el puerto `5432` en el Security Group de RDS solo hacia el Security Group del conector. `CORS_ORIGIN` debe apuntar al dominio público de Amplify; la URL base del backend se configura en el frontend mediante variable pública de entorno de Amplify (convención propuesta: `NEXT_PUBLIC_API_URL=https://<url-app-runner>/api/v1` — el frontend aún está en scaffold inicial y la consumirá en `task-007`/`P6`).
- **Migraciones y secretos:** mantener `TYPEORM_SYNCHRONIZE=false` y `TYPEORM_MIGRATIONS_RUN=false`; ejecutar `npm run migration:run` como paso explícito desde un entorno con acceso de red a RDS (Security Group permitiendo el origen) antes de promover la nueva revisión. Inyectar `JWT_SECRET`, `JWT_REFRESH_SECRET` y credenciales de BD en App Runner (idealmente referenciando AWS Secrets Manager; en producción `ignoreEnvFile=true` ignora `.env`).
- **Health check y rollback:** health check HTTP de App Runner en `GET /api/v1/health` (devuelve `200` con BD sana y `503` si la BD no responde). Rollback sin contenedor manual: App Runner redespliega la imagen/revisión anterior y Amplify hace *Redeploy* del build anterior.

---

## 3. Base de datos, TypeORM y migraciones

Fuente única de opciones: **`src/database/typeorm.config.ts`** (`buildTypeOrmOptions`), reutilizada por `DatabaseModule` (NestJS) y `data-source.ts` (CLI de migraciones). Ya no hay diferencias de configuración entre ambos.

- **Registro de entidades y migraciones (explícito):** TypeORM recibe las clases listadas en `APP_ENTITIES` y `APP_MIGRATIONS` de `src/database/typeorm.config.ts`.
  - Por qué explícito y no glob `dist/**`: funciona idéntico en `dist` (Node ESM compilado) y en `src` (Vitest sin compilar) y evita problemas de separadores `\` vs `/` en Windows/Linux.
  - **Cuando crees una entidad o migración nueva, añádela a esos arrays.**
- `BaseEntity` es abstracto **sin** `@Entity()` (solo aporta `id`, `tenant_id`, `created_at`, `updated_at`, `deleted_at` `timestamptz`).

Comandos disponibles:

```bash
npm run migration:run       # compila y aplica migraciones pendientes
npm run migration:show      # lista migraciones aplicadas y pendientes
npm run migration:revert    # revierte la última migración aplicada
# Generar migración a partir de diferencias con la BD (revisar SIEMPRE el SQL):
npm run migration:generate -- src/migrations/NombreDescriptivo
```

---

## 4. Pruebas, lint y build

```bash
npm test              # tests unitarios (*.spec.ts) con Vitest
npm run test:watch    # watch mode
npm run test:cov      # cobertura
npm run test:e2e      # tests e2e HTTP en test/ (NO requieren PostgreSQL)
npm run lint          # oxlint con type-aware sobre src/ y test/
npm run build         # compila a dist/ con nest build
npm run start:prod    # ejecuta node dist/main.js (requiere haber corrido build)
npm audit --audit-level=critical
```

- Los tests unitarios viven junto al código (`*.spec.ts`) y usan `vi.fn()`, **no** `jest.fn()` (Vitest globals activados).
- Para e2e de endpoints HTTP usa `createTestApp()` de `test/utils/test-app.ts`: levanta `AppModule` completo con guards, interceptor de tenant, filtro global de errores, `/api/v1` y Swagger, sustituyendo `DataSource` por un stub. Para simular fallo de BD: `ctx.dataSource.query.mockRejectedValueOnce(...)`.
- `tsconfig.build.json` guarda el caché incremental dentro de `dist/` (`dist/tsconfig.tsbuildinfo`): así, cuando `nest build` limpia `dist`, también borra el caché y nunca deja un `dist` vacío por compilación incremental.
- CI (`.github/workflows/ci.yml`) ejecuta en `selenitas-back`: `lint` → `build` → `test` → `test:e2e`, además de Gitleaks y `npm audit --audit-level=critical`.

---

## 5. Contratos OpenAPI (Swagger Code-First)

El contrato se genera desde los decoradores de controllers y DTOs (`@ApiTags`, `@ApiOperation`, `@ApiResponse`, `@ApiProperty`, etc.). **No se mantiene un `openapi.yaml` escrito a mano** (regla DRY de `workflow_estandares.md` y `contratos_api.md`).

Para exportar el artefacto `openapi.generated.json` a `selenitas-docs` (sin levantar PostgreSQL):

```bash
# Opción 1: ruta explícita (recomendada). Desde selenitas-back/, si selenitas-docs
# está clonado junto a la carpeta raíz del monorepo:
npm run openapi:export -- ../../selenitas-docs/03_diseno/openapi.generated.json

# Opción 2: sin argumentos; escribe por defecto en esa misma ubicación relativa:
npm run openapi:export
```

Luego abre PR en `selenitas-docs` (prefijo de rama `contract/` o `docs/`, GitHub Flow de ese repo) para que el frontend consuma el esquema actualizado.

---

## 6. Guía rápida para añadir código (compañeros)

1. **Rama y commits:**
   - Ramas `feature/<id>-<desc>` o `fix/<id>-<desc>` (por ejemplo `feature/hu-007-inventory-entry`). Mientras la pila inicial de PRs no se mergee a `develop`, revisa en Trello `[P11]` de qué rama base debes salir para no pisar otros PRs.
   - Conventional Commits **en inglés**: `<type>(<scope>): <imperative description> [<id>]` (ej. `feat(inventory): register stock entry [hu-007]`).
   - Merge en `develop` solo por **Pull Request con Merge Commit** (sin squash ni rebase, sin autoaprobación).
2. **Capas (ADR-001 §4):** `Controller → Service → Repository/Port`.
   - **Controller:** rutas, HTTP status, Swagger, `@Body()`/`@Param()`/`@Query()` con DTOs validados, `@CurrentUser()`, delega al service. Sin SQL ni reglas de negocio.
   - **Service:** reglas de negocio (100% en backend), transacciones y casos de uso. Reutilizable desde REST y futuras Tools IA.
   - **Módulo Nest:** cada dominio vive en `src/modules/<dominio>/` con `*.module.ts`, `*.controller.ts`, `*.service.ts`, `entities/` y `dto/`. Se importa en `src/app.module.ts` (`imports`).
3. **Seguridad y multi-tenancy:**
   - Por defecto `JwtAuthGuard` y `RolesGuard` son **globales** (`APP_GUARD`). Un endpoint solo queda abierto si lleva `@Public()` (`src/common/decorators/public.decorator.ts`).
   - Restringe por rol con `@Roles(RolesConstant.TENANT_ADMIN, ...)` (`src/common/constants/roles.constant.ts`).
   - Obtén identidad y tenant desde el JWT (`@CurrentUser()`), nunca de `tenantId` ni de un nombre de esquema enviado por el cliente.
   - Para operar dentro de un esquema de tenant con `SET LOCAL search_path`, inyecta `TenantSchemaContext` (ya provisto y exportado globalmente por `DatabaseModule`). Los nombres de esquema se validan con `deriveTenantSchema` / `quoteTenantSchema` (`src/database/tenant-schema.util.ts`).
4. **DTOs y errores:**
   - Todo DTO de entrada usa `class-validator` y `@ApiProperty()` / `@ApiPropertyOptional()` de Swagger. El `ValidationPipe` global usa `whitelist`, `forbidNonWhitelisted` y `transform`.
   - Lanza errores con el catálogo `ErrorCodes` (`src/common/constants/error-codes.constant.ts`):
     `throw new ConflictException({ code: ErrorCodes.BRANCH_LIMIT_REACHED, message: '...' });`
     El `HttpExceptionFilter` global ya devuelve `{ statusCode, error, message, code, path, timestamp, details? }` sin filtrar stack traces.
5. **TypeScript ESM:** imports relativos **con extensión `.js`** (ej. `import { FooService } from './foo.service.js'`). `__dirname` no existe en ESM (usa `import.meta.dirname` si lo necesitas). Evita `any`; tipa con interfaces/types.

---

## 7. Observabilidad (NestJS Observe)

`AppModule` ya incluye `ObserveModule.forRoot(...)` y `ObserveInstrument` en `src/main.ts`. Mientras `OBSERVE_APP_KEY` / `OBSERVE_APP_SECRET` no estén configurados (o sigan con placeholders), la instrumentación queda en no-op y no envía telemetría externa.

Para conectar tu entorno local a NestJS Observe (opcional):

```bash
npx @nestjs/observe link
```

Aprueba el código que muestre en el navegador; el comando escribe el par de claves en tu `.env` local.
