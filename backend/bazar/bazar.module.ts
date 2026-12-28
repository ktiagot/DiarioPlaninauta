import { Module } from '@nestjs/common';

import { NotificacoesModule } from '../notificacoes/notificacoes.module';
import { PrismaModule } from '../prisma/prisma.module';
import { BazarAdminController } from './bazar-admin.controller';
import { BazarDenunciasService } from './bazar-denuncias.service';
import { BazarFotosStorage } from './bazar-fotos.storage';
import { BazarSchedulerService } from './bazar-scheduler.service';
import { BazarController } from './bazar.controller';
import { BazarService } from './bazar.service';

@Module({
  imports: [PrismaModule, NotificacoesModule],
  controllers: [BazarController, BazarAdminController],
  providers: [BazarService, BazarDenunciasService, BazarFotosStorage, BazarSchedulerService],
})
export class BazarModule {}
