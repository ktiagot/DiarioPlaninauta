import { Directive, ElementRef, HostListener, inject } from '@angular/core';

/**
 * Teclado das abas no padrão WAI-ARIA: no elemento `role="tablist"`, as setas
 * (esquerda/direita e cima/baixo), Home e End movem o foco entre as abas e já
 * ativam a aba focada (clique). O tabindex "roving" (0 só na aba ativa, -1 nas
 * outras) fica no template de quem usa.
 */
@Directive({
  selector: '[appAbasTeclado]',
})
export class AbasTecladoDirective {
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);

  @HostListener('keydown', ['$event'])
  protected onKeydown(event: KeyboardEvent): void {
    const abas = Array.from(
      this.host.nativeElement.querySelectorAll<HTMLElement>('[role="tab"]:not([disabled])'),
    );
    const atual = abas.indexOf(event.target as HTMLElement);
    if (atual < 0) return;

    let destino: number;
    switch (event.key) {
      case 'ArrowRight':
      case 'ArrowDown':
        destino = (atual + 1) % abas.length;
        break;
      case 'ArrowLeft':
      case 'ArrowUp':
        destino = (atual - 1 + abas.length) % abas.length;
        break;
      case 'Home':
        destino = 0;
        break;
      case 'End':
        destino = abas.length - 1;
        break;
      default:
        return;
    }

    event.preventDefault();
    abas[destino].focus();
    abas[destino].click();
  }
}
