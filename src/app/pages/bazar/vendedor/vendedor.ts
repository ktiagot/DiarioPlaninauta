import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { MatIconModule } from '@angular/material/icon';
import { ActivatedRoute, RouterLink } from '@angular/router';

import { PaginaVendedor, formatarMesAno } from '../../../core/bazar/bazar.models';
import { BazarService } from '../../../core/bazar/bazar.service';
import { bannerSrc } from '../../../core/config/api.config';
import { mensagemErro } from '../../../core/util/data-hora';
import { EstadoErroComponent } from '../../../shared/estado-erro/estado-erro';
import { AnuncioCardComponent } from '../anuncio-card/anuncio-card';
import { TagsUsuarioComponent } from '../tags-usuario/tags-usuario';

type Aba = 'venda' | 'vendidos';

@Component({
  selector: 'app-bazar-vendedor',
  imports: [RouterLink, MatIconModule, AnuncioCardComponent, EstadoErroComponent, TagsUsuarioComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './vendedor.html',
  styleUrl: './vendedor.scss',
})
export class BazarVendedorComponent {
  private readonly bazar = inject(BazarService);
  private readonly route = inject(ActivatedRoute);

  protected readonly pagina = signal<PaginaVendedor | null>(null);
  protected readonly carregando = signal(true);
  protected readonly erro = signal<string | null>(null);
  protected readonly aba = signal<Aba>('venda');
  private userId = '';

  protected readonly foto = computed(() => bannerSrc(this.pagina()?.foto));
  protected readonly lista = computed(() => {
    const p = this.pagina();
    if (!p) return [];
    return this.aba() === 'venda' ? p.aVenda : p.vendidos;
  });

  constructor() {
    this.route.paramMap.pipe(takeUntilDestroyed()).subscribe((p) => {
      this.userId = p.get('userId') ?? '';
      this.carregar();
    });
  }

  protected mesAno(iso: string): string {
    return formatarMesAno(iso, "long");
  }

  protected carregar(): void {
    this.carregando.set(true);
    this.erro.set(null);
    this.bazar.vendedor(this.userId).subscribe({
      next: (p) => {
        this.pagina.set(p);
        this.carregando.set(false);
      },
      error: (err) => {
        this.erro.set(mensagemErro(err, 'Não foi possível abrir a página do vendedor.'));
        this.carregando.set(false);
      },
    });
  }
}
