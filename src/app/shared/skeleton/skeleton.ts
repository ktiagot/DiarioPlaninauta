import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';

/**
 * Placeholder de carregamento (substitui spinner solto). `forma="card"` imita um
 * card de lista; `forma="linha"` imita uma linha de tabela/lista.
 */
@Component({
  selector: 'app-skeleton',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="skeleton" [class.skeleton--grid]="forma() === 'card'" role="status" aria-live="polite">
      <span class="sr-only">{{ rotulo() }}</span>
      @for (i of itens(); track i) {
        <div class="skeleton__item" [class.skeleton__item--card]="forma() === 'card'" aria-hidden="true">
          <span class="skeleton__bloco skeleton__bloco--titulo"></span>
          <span class="skeleton__bloco"></span>
          @if (forma() === 'card') {
            <span class="skeleton__bloco skeleton__bloco--curto"></span>
          }
        </div>
      }
    </div>
  `,
  styles: `
    :host {
      display: block;
      width: 100%;
    }

    .skeleton {
      display: flex;
      flex-direction: column;
      gap: var(--space-3);
    }

    .skeleton--grid {
      display: grid;
      grid-template-columns: repeat(auto-fill, minmax(15rem, 1fr));
      gap: var(--space-4);
    }

    .skeleton__item {
      display: flex;
      flex-direction: column;
      gap: var(--space-2);
      padding: var(--space-4);
      border: 1px solid var(--border-1);
      border-radius: var(--radius-md);
      background: var(--surface-1);
    }

    .skeleton__item--card {
      min-height: 9rem;
    }

    .skeleton__bloco {
      display: block;
      height: 0.75rem;
      border-radius: var(--radius-sm);
      background: linear-gradient(90deg, var(--surface-2) 25%, var(--surface-3) 50%, var(--surface-2) 75%);
      background-size: 200% 100%;
      animation: skeleton-brilho 1.4s linear infinite;
    }

    .skeleton__bloco--titulo {
      width: 55%;
      height: 1rem;
    }

    .skeleton__bloco--curto {
      width: 35%;
    }

    .sr-only {
      position: absolute;
      width: 1px;
      height: 1px;
      overflow: hidden;
      clip: rect(0 0 0 0);
      white-space: nowrap;
    }

    @keyframes skeleton-brilho {
      to {
        background-position: -200% 0;
      }
    }
  `,
})
export class SkeletonComponent {
  readonly forma = input<'card' | 'linha'>('card');
  readonly quantidade = input(6);
  readonly rotulo = input('Carregando…');
  protected readonly itens = computed(() => Array.from({ length: this.quantidade() }, (_, i) => i));
}
