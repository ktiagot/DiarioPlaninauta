import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';

import { MOTIVOS_RECUSA_COMPRA, MotivoRecusaCompra } from '../../../core/bazar/bazar.models';

/** Segundo passo do "Não comprei": motivo opcional, que vai para o rastro do admin. */
@Component({
  selector: 'app-motivo-recusa',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="motivo" role="group" aria-label="Por que você não comprou?">
      <p class="motivo__pergunta">Por que você não comprou? <span>(opcional)</span></p>
      <div class="motivo__opcoes">
        @for (m of motivos; track m.valor) {
          <button type="button" class="motivo__btn" [disabled]="ocupado()" (click)="escolher.emit(m.valor)">{{ m.rotulo }}</button>
        }
        <button type="button" class="motivo__btn motivo__btn--neutro" [disabled]="ocupado()" (click)="escolher.emit(undefined)">
          Prefiro não dizer
        </button>
      </div>
      <button type="button" class="motivo__voltar" [disabled]="ocupado()" (click)="voltar.emit()">Voltar</button>
    </div>
  `,
  styles: `
    .motivo { display: grid; gap: var(--space-2); }
    .motivo__pergunta { margin: 0; font-size: var(--fs-sm); font-weight: 600; }
    .motivo__pergunta span { color: var(--text-3); font-weight: 400; }
    .motivo__opcoes { display: flex; flex-wrap: wrap; gap: var(--space-2); }
    .motivo__btn {
      padding: 6px 12px;
      border: 1px solid var(--border-2);
      border-radius: 999px;
      background: var(--surface-1);
      color: var(--text-1);
      font: inherit;
      font-size: var(--fs-sm);
      cursor: pointer;
      transition: border-color 150ms ease, transform 120ms ease-out;
    }
    .motivo__btn:hover:not(:disabled) { border-color: var(--sys-color-primary); }
    .motivo__btn:active:not(:disabled) { transform: scale(0.97); }
    .motivo__btn--neutro { color: var(--text-2); }
    .motivo__btn:disabled { opacity: 0.5; cursor: default; }
    .motivo__voltar {
      justify-self: start;
      padding: 0;
      border: 0;
      background: none;
      color: var(--text-2);
      font: inherit;
      font-size: var(--fs-sm);
      text-decoration: underline;
      cursor: pointer;
    }
  `,
})
export class MotivoRecusaComponent {
  readonly ocupado = input(false);
  readonly escolher = output<MotivoRecusaCompra | undefined>();
  readonly voltar = output<void>();
  protected readonly motivos = MOTIVOS_RECUSA_COMPRA;
}
