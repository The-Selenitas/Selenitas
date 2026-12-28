import { Module, Global } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { typeormConfig } from './typeorm.config.js';
import { TenantSchemaContext } from './tenant-schema.util.js';

@Global()
@Module({
  imports: [
    TypeOrmModule.forRootAsync({
      imports: [ConfigModule],
      inject: [ConfigService],
      useFactory: typeormConfig,
    }),
  ],
  providers: [TenantSchemaContext],
  exports: [TypeOrmModule, TenantSchemaContext],
})
export class DatabaseModule {}
