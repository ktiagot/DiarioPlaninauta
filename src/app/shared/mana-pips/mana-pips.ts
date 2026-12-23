import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';

import { manaSymbolUrl } from '../../core/scryfall/scryfall-art';

const NOME_COR: Record<string, string> = {
  W: 'branco',
  U: 'azul',
  B: 'preto',
  R: 'vermelho',
  G: 'verde',
  C: 'incolor',
};

/** Símbolos de mana a partir de uma identidade de cor ("WUB"; vazio = incolor). */
@Component({
  selector: 'app-mana-pips',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <span class="pips" role="img" [attr.aria-label]="rotulo()">
      @for (s of simbolos(); track s) {
        <img class="pip" [src]="url(s)" alt="" aria-hidden="true" width="18" height="18" loading="lazy" />
      }
    </span>
  `,
  styles: `
    :host { display: inline-flex; }
    .pips { display: inline-flex; gap: 3px; align-items: center; }
    .pip {
      width: var(--pip-size, 18px);
      height: var(--pip-size, 18px);
      border-radius: 50%;
      box-shadow: 0 1px 0 rgba(0, 0, 0, 0.45);
    }
  `,
})
export class ManaPipsComponent {
  readonly cores = input<string>('');

  protected readonly simbolos = computed(() => {
    const c = (this.cores() || '').toUpperCase().split('').filter((x) => 'WUBRG'.includes(x));
    return c.length ? c : ['C'];
  });

  protected readonly rotulo = computed(() => `Cores: ${this.simbolos().map((s) => NOME_COR[s]).join(', ')}`);

  protected url(s: string): string {
    return manaSymbolUrl(s);
  }
}
