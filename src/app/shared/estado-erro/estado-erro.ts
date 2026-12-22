import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';

/** Erro de carregamento com saída: mensagem clara + botão "Tentar de novo". */
@Component({
  selector: 'app-estado-erro',
  imports: [MatIconModule, MatButtonModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="estado-erro" role="alert">
      <mat-icon aria-hidden="true">cloud_off</mat-icon>
      <h2>{{ titulo() }}</h2>
      <p>{{ mensagem() }}</p>
      <button mat-stroked-button type="button" (click)="tentar.emit()">Tentar de novo</button>
    </div>
  `,
  styles: `
    :host {
      display: block;
      width: 100%;
    }

    .estado-erro {
      display: flex;
      flex-direction: column;
      align-items: center;
      gap: var(--space-2);
      padding: var(--space-8) var(--space-4);
      border: 1px solid var(--border-2);
      border-radius: var(--radius-lg);
      background: var(--surface-1);
      text-align: center;
    }

    mat-icon {
      width: 2.5rem;
      height: 2.5rem;
      color: var(--color-danger);
      font-size: 2.5rem;
    }

    h2 {
      margin: var(--space-2) 0 0;
      color: var(--text-1);
      font-size: var(--fs-lg);
      font-weight: 700;
    }

    p {
      max-width: 28rem;
      margin: 0 0 var(--space-3);
      color: var(--text-2);
      font-size: var(--fs-sm);
    }

    button {
      min-height: var(--target-min);
    }
  `,
})
export class EstadoErroComponent {
  readonly titulo = input('Não foi possível carregar');
  readonly mensagem = input('Tente de novo em instantes.');
  readonly tentar = output<void>();
}
