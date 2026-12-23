import { Injectable } from '@angular/core';
import { NativeDateAdapter } from '@angular/material/core';

/**
 * Adaptador de datas em português do Brasil: lê "dd/mm/aaaa" digitado no campo.
 * O adaptador nativo usa Date.parse, que entende mês/dia/ano e rejeita "26/12/2026".
 */
@Injectable()
export class BrDateAdapter extends NativeDateAdapter {
  override parse(value: unknown): Date | null {
    if (typeof value === 'string') {
      const texto = value.trim();
      if (!texto) return null;

      const br = /^(\d{1,2})[/.-](\d{1,2})[/.-](\d{4})$/.exec(texto);
      if (br) {
        const dia = Number(br[1]);
        const mes = Number(br[2]);
        const ano = Number(br[3]);
        const data = new Date(ano, mes - 1, dia);
        // Rejeita datas que o JS "corrige" sozinho (ex.: 31/02).
        const valida =
          data.getFullYear() === ano && data.getMonth() === mes - 1 && data.getDate() === dia;
        return valida ? data : this.invalid();
      }

      // Formato ISO (aaaa-mm-dd), útil para colar de outros sistemas.
      const iso = /^(\d{4})-(\d{2})-(\d{2})$/.exec(texto);
      if (iso) return new Date(Number(iso[1]), Number(iso[2]) - 1, Number(iso[3]));

      return this.invalid();
    }
    return super.parse(value);
  }
}
