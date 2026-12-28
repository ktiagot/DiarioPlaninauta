import { Injectable, Logger } from '@nestjs/common';
import { Cron } from '@nestjs/schedule';

import { BazarService } from './bazar.service';

/** Lembretes e prazo da confirmação de compra da Feira do Rolo. */
@Injectable()
export class BazarSchedulerService {
  private readonly logger = new Logger(BazarSchedulerService.name);

  constructor(private readonly bazar: BazarService) {}

  // Todo dia às 10h: lembrete no 3º dia, fim do prazo no 7º.
  @Cron('0 0 10 * * *', { timeZone: 'America/Sao_Paulo' })
  async handleConfirmacoes(): Promise<void> {
    try {
      const { lembretes, expiradas } = await this.bazar.processarConfirmacoesPendentes();
      if (lembretes || expiradas) {
        this.logger.log(`Confirmações de compra: ${lembretes} lembrete(s), ${expiradas} prazo(s) encerrado(s).`);
      }
    } catch (err) {
      this.logger.error('Falha ao processar confirmações de compra.', err as Error);
    }
  }
}
