import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { MatIconModule } from '@angular/material/icon';

import { ICONE_TAG, TagUsuario } from '../../../core/bazar/bazar.models';

/** Selos do histórico do jogador (Precompeonato, Mesão, apoio). */
@Component({
  selector: 'app-tags-usuario',
  imports: [MatIconModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (tags().length) {
      <ul class="tags" aria-label="Histórico na comunidade">
        @for (t of tags(); track t.tipo) {
          <li [class]="'tag tag--' + t.tipo" [attr.title]="t.detalhe || null">
            <mat-icon aria-hidden="true">{{ icone[t.tipo] }}</mat-icon>
            <span>{{ t.rotulo }}</span>
            @if (t.detalhe) {
              <span class="sr-only">: {{ t.detalhe }}</span>
            }
          </li>
        }
      </ul>
    }
  `,
  styles: `
    :host {
      display: block;
    }

    .tags {
      display: flex;
      flex-wrap: wrap;
      gap: var(--space-2);
      margin: 0;
      padding: 0;
      list-style: none;
    }

    .tag {
      display: inline-flex;
      align-items: center;
      gap: 6px;
      min-height: 1.75rem;
      padding: 2px var(--space-3) 2px var(--space-2);
      border: 1px solid var(--border-1);
      border-radius: var(--radius-pill);
      background: var(--surface-1);
      color: var(--text-2);
      font-size: var(--fs-xs);
      font-weight: 600;
      cursor: default;

      mat-icon {
        width: 16px;
        height: 16px;
        font-size: 16px;
        color: var(--text-3);
      }
    }

    /* Título é o que mais pesa: único selo com o acento cheio. */
    .tag--CAMPEAO {
      border-color: var(--border-accent);
      background: color-mix(in srgb, var(--sys-color-primary) 18%, transparent);
      color: var(--text-1);

      mat-icon {
        color: var(--sys-color-primary);
      }
    }

    .tag--PODIO mat-icon {
      color: var(--sys-color-primary);
    }

    .sr-only {
      position: absolute;
      width: 1px;
      height: 1px;
      overflow: hidden;
      clip: rect(0 0 0 0);
      white-space: nowrap;
    }
  `,
})
export class TagsUsuarioComponent {
  readonly tags = input<TagUsuario[]>([]);
  protected readonly icone = ICONE_TAG;
}
