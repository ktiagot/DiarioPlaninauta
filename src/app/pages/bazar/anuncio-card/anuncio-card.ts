import { ChangeDetectionStrategy, Component, computed, input, signal } from '@angular/core';
import { MatIconModule } from '@angular/material/icon';
import { RouterLink } from '@angular/router';

import {
  AnuncioResumo,
  ROTULO_CONDICAO,
  ROTULO_DETALHE,
  formatarPreco,
  subtituloAnuncio,
} from '../../../core/bazar/bazar.models';
import { bannerSrc } from '../../../core/config/api.config';
import { artUrl, degradeIdentidade } from '../../../core/scryfall/scryfall-art';
import { ManaPipsComponent } from '../../../shared/mana-pips/mana-pips';

/** Card da vitrine do Bazar. Sem `vendedor` (visitante), o rodapé convida a entrar. */
@Component({
  selector: 'app-anuncio-card',
  imports: [RouterLink, MatIconModule, ManaPipsComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './anuncio-card.html',
  styleUrl: './anuncio-card.scss',
})
export class AnuncioCardComponent {
  readonly anuncio = input.required<AnuncioResumo>();
  /** Esconde o rodapé do vendedor (ex.: na página do próprio vendedor). */
  readonly semVendedor = input(false);
  /** Liga o morph card → galeria (View Transitions). Desligue em cards secundários, onde o mesmo anúncio não é o destino. */
  readonly transicao = input(true);

  protected readonly preco = computed(() => formatarPreco(this.anuncio().preco));
  protected readonly subtitulo = computed(() => subtituloAnuncio(this.anuncio()));
  protected readonly condicao = computed(() => ROTULO_CONDICAO[this.anuncio().condicao]);
  protected readonly vendido = computed(() => this.anuncio().status === 'VENDIDO');
  protected readonly degrade = computed(() => degradeIdentidade(this.anuncio().cores));

  protected readonly falhouArte = signal(false);

  /** Arte do comandante; se o Scryfall falhar, a 1ª foto do vendedor; senão, o vazio. */
  protected readonly capa = computed(() => {
    const a = this.anuncio();
    if (a.comandante && !this.falhouArte()) return artUrl(a.comandante.nome);
    return bannerSrc(a.capaUrl);
  });

  protected readonly chips = computed(() => this.anuncio().detalhes.slice(0, 2).map((d) => ROTULO_DETALHE[d] ?? d));
  protected readonly chipsExtras = computed(() => Math.max(0, this.anuncio().detalhes.length - 2));

  protected readonly fotoVendedor = computed(() => bannerSrc(this.anuncio().vendedor?.foto));
  protected readonly local = computed(() => {
    const a = this.anuncio();
    return [a.cidade, a.estado].filter(Boolean).join(' - ');
  });

  /** Spotlight: posição do cursor direto no estilo (sem re-render). */
  protected mover(ev: PointerEvent): void {
    if (ev.pointerType !== 'mouse') return;
    const el = ev.currentTarget as HTMLElement;
    const r = el.getBoundingClientRect();
    el.style.setProperty('--mx', `${ev.clientX - r.left}px`);
    el.style.setProperty('--my', `${ev.clientY - r.top}px`);
  }

  protected inicial(nick: string): string {
    return nick.charAt(0).toUpperCase();
  }
}
