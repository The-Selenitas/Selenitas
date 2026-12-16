import { DataSourceOptions } from 'typeorm';
import { ConfigService } from '@nestjs/config';

export function typeormConfig(configService: ConfigService): DataSourceOptions {
  return {
    type: 'postgres',
    host: configService.get('database.host'),
    port: configService.get('database.port'),
    username: configService.get('database.username'),
    password: configService.get('database.password'),
    database: configService.get('database.database'),
    entities: ['dist/**/*.entity{.ts,.js}'],
    migrations: ['dist/migrations/*{.ts,.js}'],
    synchronize: configService.get('typeorm.synchronize'),
    logging: configService.get('typeorm.logging'),
    migrationsRun: configService.get('typeorm.migrationsRun'),
  };
}
