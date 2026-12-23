import { Component, computed, inject } from '@angular/core';
import { RouterLink, RouterOutlet } from '@angular/router';

import { SessionService } from '../core/auth/session.service';
import {
  APOIA_SE_URL,
  DISCORD_URL,
} from '../shared/portal-header/portal-header.constants';
import { PortalHeaderComponent } from '../shared/portal-header/portal-header';

@Component({
  selector: 'app-portal-layout',
  imports: [RouterOutlet, RouterLink, PortalHeaderComponent],
  template: `
    <a class="skip-link" href="#conteudo">Pular para o conteúdo</a>
    <div class="portal-layout" [class.portal-layout--tabbed]="isAuthenticated()">
      <app-portal-header />
      <main id="conteudo" class="portal-layout__main" tabindex="-1">
        <router-outlet />
      </main>
      <footer class="portal-footer">
        <nav class="portal-footer__links" aria-label="Rodapé">
          <a routerLink="/regras">Regras</a>
          <a routerLink="/sugestoes">Sugestões</a>
          <a [href]="discordUrl" target="_blank" rel="noopener noreferrer">Discord</a>
          <a [href]="apoiaUrl" target="_blank" rel="noopener noreferrer">Apoie no APOIA.se</a>
        </nav>
        <p class="portal-footer__note">Diário Planinauta · Commander feito no Brasil</p>
      </footer>
    </div>
  `,
  styles: `
    .skip-link {
      position: fixed;
      top: 0.5rem;
      left: 0.5rem;
      z-index: 200;
      padding: 0.5rem 1rem;
      border-radius: var(--radius-sm);
      background: var(--sys-color-primary);
      color: var(--sys-color-on-primary);
      font-weight: 500;
      text-decoration: none;
      transform: translateY(-200%);
    }

    .skip-link:focus {
      transform: translateY(0);
    }

    .portal-layout {
      display: flex;
      min-height: 100vh;
      flex-direction: column;
    }

    .portal-layout__main {
      flex: 1;
      padding-top: 4rem;
    }

    .portal-layout__main:focus {
      outline: none;
    }

    .portal-footer {
      display: flex;
      flex-direction: column;
      align-items: center;
      gap: var(--space-2);
      margin-top: var(--space-8);
      padding: var(--space-6) var(--space-4);
      border-top: 1px solid var(--border-1);
      text-align: center;
    }

    .portal-footer__links {
      display: flex;
      flex-wrap: wrap;
      justify-content: center;
      gap: var(--space-1) var(--space-6);
    }

    .portal-footer__links a {
      padding: var(--space-2) 0;
      color: var(--text-2);
      font-size: var(--fs-sm);
      text-decoration: none;
      transition: color var(--dur-fast) var(--ease-out);
    }

    .portal-footer__links a:hover {
      color: var(--sys-color-primary);
    }

    .portal-footer__note {
      margin: 0;
      color: var(--text-3);
      font-size: var(--fs-xs);
    }

    /* Espaço para a barra inferior fixa (jogador logado, mobile). */
    @media (max-width: 959px) {
      .portal-layout--tabbed {
        padding-bottom: calc(3.5rem + env(safe-area-inset-bottom));
      }
    }
  `,
})
export class PortalLayoutComponent {
  private readonly session = inject(SessionService);

  protected readonly discordUrl = DISCORD_URL;
  protected readonly apoiaUrl = APOIA_SE_URL;
  protected readonly isAuthenticated = computed(() => {
    this.session.authRevision();
    return this.session.isAuthenticated();
  });
}
