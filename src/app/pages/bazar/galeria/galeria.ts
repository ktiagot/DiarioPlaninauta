import {
  AfterViewInit,
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  OnDestroy,
  effect,
  input,
  signal,
  viewChild,
  viewChildren,
} from '@angular/core';
import { MatIconModule } from '@angular/material/icon';

export interface FotoGaleria {
  url: string;
  legenda: string;
}

/**
 * Galeria do anúncio: deslizar nativo (scroll-snap), miniaturas, setas no desktop
 * e tela cheia num <dialog>. A primeira foto carrega o view-transition-name do card.
 */
@Component({
  selector: 'app-galeria',
  imports: [MatIconModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './galeria.html',
  styleUrl: './galeria.scss',
})
export class GaleriaComponent implements AfterViewInit, OnDestroy {
  readonly fotos = input.required<FotoGaleria[]>();
  readonly transicao = input<string | null>(null);
  readonly vendido = input(false);

  protected readonly atual = signal(0);
  protected readonly ampliada = signal(false);

  private readonly trilho = viewChild<ElementRef<HTMLElement>>('trilho');
  private readonly slides = viewChildren<ElementRef<HTMLElement>>('slide');
  private readonly dialogo = viewChild<ElementRef<HTMLDialogElement>>('dialogo');
  private observador?: IntersectionObserver;

  constructor() {
    // Reobserva quando as fotos mudam (ex.: dono removeu uma).
    effect(() => {
      const slides = this.slides();
      if (!this.observador) return;
      this.observador.disconnect();
      slides.forEach((s) => this.observador!.observe(s.nativeElement));
    });
  }

  ngAfterViewInit(): void {
    const raiz = this.trilho()?.nativeElement;
    if (!raiz || typeof IntersectionObserver === 'undefined') return;
    this.observador = new IntersectionObserver(
      (entradas) => {
        for (const e of entradas) {
          if (e.isIntersecting) this.atual.set(Number((e.target as HTMLElement).dataset['indice']));
        }
      },
      { root: raiz, threshold: 0.6 },
    );
    this.slides().forEach((s) => this.observador!.observe(s.nativeElement));
  }

  ngOnDestroy(): void {
    this.observador?.disconnect();
  }

  protected ir(indice: number): void {
    const total = this.fotos().length;
    const alvo = (indice + total) % total;
    const slide = this.slides()[alvo]?.nativeElement;
    const trilho = this.trilho()?.nativeElement;
    if (!slide || !trilho) return;
    const reduzir = matchMedia('(prefers-reduced-motion: reduce)').matches;
    trilho.scrollTo({ left: slide.offsetLeft, behavior: reduzir ? 'auto' : 'smooth' });
    this.atual.set(alvo);
  }

  protected teclas(ev: KeyboardEvent): void {
    if (ev.key === 'ArrowRight') {
      ev.preventDefault();
      this.ir(this.atual() + 1);
    } else if (ev.key === 'ArrowLeft') {
      ev.preventDefault();
      this.ir(this.atual() - 1);
    }
  }

  protected abrir(): void {
    this.dialogo()?.nativeElement.showModal();
    this.ampliada.set(true);
  }

  protected fechar(): void {
    this.dialogo()?.nativeElement.close();
  }

  protected aoFechar(): void {
    this.ampliada.set(false);
  }

  protected cliqueFundo(ev: MouseEvent): void {
    if (ev.target === ev.currentTarget) this.fechar();
  }
}
