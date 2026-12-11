import { MiddlewareConsumer, Module, NestModule } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { AppController } from './app.controller';
import { AppService } from './app.service';
import { AuthModule } from './auth/auth.module';
import { CatalogProxyController } from './catalog/catalog-proxy.controller';
import { CorrelationIdMiddleware } from './common/middleware/correlation-id.middleware';
import { GatewayController } from './gateway/gateway.controller';
import { HealthController } from './health/health.controller';
import { InventoryProxyController } from './inventory/inventory-proxy.controller';
import { VendorProxyController } from './vendors/vendor-proxy.controller';

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      envFilePath: ['../../.env', '.env'],
    }),
    AuthModule,
  ],
  controllers: [
    AppController,
    HealthController,
    GatewayController,
    VendorProxyController,
    CatalogProxyController,
    InventoryProxyController,
  ],
  providers: [AppService],
})
export class AppModule implements NestModule {
  configure(consumer: MiddlewareConsumer): void {
    consumer.apply(CorrelationIdMiddleware).forRoutes('*');
  }
}
