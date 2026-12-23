import { ChangeDetectionStrategy, Component, effect, inject, input, signal } from '@angular/core';
import { RouterLink } from '@angular/router';

import { formatarPreco, PaginaVendedor } from '../../../core/bazar/bazar.models';
import { BazarService } from '../../../core/bazar/bazar.service';

/** Vendas do jogador no Bazar, para a tela de perfil. Some se ele nunca anunciou. */
@Component({
  selector: 'app-vendas-perfil',
  imports: [RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (pagina(); as p) {
      @if (p.vendasConfirmadas || p.anunciosAtivos || p.vendidos.length) {
        <section class="vendas" aria-labelledby="vendas-titulo">
          <div class="vendas__topo">
            <h2 id="vendas-titulo">Vendas no Empório Planinauta</h2>
            <a [routerLink]="['/emporio/vendedor', p.id]">Ver no Empório Planinauta</a>
          </div>
          <dl class="vendas__numeros">
            <div>
              <dt>Vendas confirmadas</dt>
              <dd>{{ p.vendasConfirmadas }}</dd>
            </div>
            <div>
              <dt>À venda agora</dt>
              <dd>{{ p.anunciosAtivos }}</dd>
            </div>
          </dl>
          @if (p.vendidos.length) {
            <ul class="vendas__lista" aria-label="Decks vendidos">
              @for (a of p.vendidos.slice(0, 5); track a.id) {
                <li>
                  <span class="vendas__deck">{{ a.titulo }}</span>
                  <span class="vendas__meta">
                    {{ preco(a.preco) }}@if (a.vendidoEm) {, {{ data(a.vendidoEm) }}}
                  </span>
                </li>
              }
            </ul>
          }
        </section>
      }
    }
  `,
  styles: `
    :host {
      display: block;
    }

    .vendas {
      display: flex;
      flex-direction: column;
      gap: var(--space-3);
    }

    .vendas__topo {
      display: flex;
      align-items: baseline;
      justify-content: space-between;
      gap: var(--space-3);

      h2 {
        margin: 0;
        font-size: var(--fs-lg);
      }

      a {
        color: var(--sys-color-primary);
        font-size: var(--fs-sm);
        font-weight: 700;
        text-decoration: none;
      }
    }

    .vendas__numeros {
      display: flex;
      gap: var(--space-6);
      margin: 0;

      dt {
        color: var(--text-3);
        font-size: var(--fs-xs);
      }

      dd {
        margin: 0;
        font-size: var(--fs-xl);
        font-weight: 800;
        font-variant-numeric: tabular-nums;
      }
    }

    .vendas__lista {
      margin: 0;
      padding: 0;
      list-style: none;

      li {
        display: flex;
        justify-content: space-between;
        gap: var(--space-3);
        padding: var(--space-2) 0;
        border-top: 1px solid var(--border-1);
        font-size: var(--fs-sm);
      }
    }

    .vendas__meta {
      flex: none;
      color: var(--text-3);
      font-variant-numeric: tabular-nums;
    }
  `,
})
export class VendasPerfilComponent {
  readonly userId = input.required<string>();

  private readonly bazar = inject(BazarService);
  protected readonly pagina = signal<PaginaVendedor | null>(null);

  constructor() {
    effect((onCleanup) => {
      const id = this.userId();
      if (!id) return;
      // Sem vendas ou com erro, a seção só não aparece: o resto do perfil não depende dela.
      const sub = this.bazar.vendedor(id).subscribe({
        next: (p) => this.pagina.set(p),
        error: () => this.pagina.set(null),
      });
      onCleanup(() => sub.unsubscribe());
    });
  }

  protected preco = formatarPreco;
  protected data = (iso: string) => new Date(iso).toLocaleDateString('pt-BR');
}
