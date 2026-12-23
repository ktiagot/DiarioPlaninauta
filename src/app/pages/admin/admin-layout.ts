import { Component } from '@angular/core';
import { RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';

@Component({
  selector: 'app-admin-layout',
  imports: [RouterOutlet, RouterLink, RouterLinkActive],
  template: `
    <div class="admin-layout">
      <h1 class="admin-layout__title">Painel Administrativo</h1>
      <nav class="admin-layout__nav">
        <a
          routerLink="/admin/campeonato"
          routerLinkActive="admin-layout__nav-link--active"
          class="admin-layout__nav-link"
        >
          Campeonato
        </a>
        <a
          routerLink="/admin/comunidade"
          routerLinkActive="admin-layout__nav-link--active"
          class="admin-layout__nav-link"
        >
          Comunidade
        </a>
        <a
          routerLink="/admin/tema"
          routerLinkActive="admin-layout__nav-link--active"
          class="admin-layout__nav-link"
        >
          Tema
        </a>
        <a
          routerLink="/admin/parceiros"
          routerLinkActive="admin-layout__nav-link--active"
          class="admin-layout__nav-link"
        >
          Parceiros
        </a>
        <a
          routerLink="/admin/analises"
          routerLinkActive="admin-layout__nav-link--active"
          class="admin-layout__nav-link"
        >
          Análises
        </a>
        <a
          routerLink="/admin/feira-do-rolo"
          routerLinkActive="admin-layout__nav-link--active"
          class="admin-layout__nav-link"
        >
          Feira do Rolo
        </a>
        <a
          routerLink="/admin/denuncias"
          routerLinkActive="admin-layout__nav-link--active"
          class="admin-layout__nav-link"
        >
          Denúncias
        </a>
        <a
          routerLink="/admin/mesao-live"
          routerLinkActive="admin-layout__nav-link--active"
          class="admin-layout__nav-link"
        >
          Mesão ao Vivo
        </a>
      </nav>
      <div class="admin-layout__content">
        <router-outlet />
      </div>
    </div>
  `,
  styles: [`
    .admin-layout {
      width: 100%;
      max-width: 1800px;
      margin: 0 auto;
      padding: 2rem clamp(1rem, 3vw, 3rem);

      &__title {
        font-size: var(--fs-3xl);
        font-weight: 800;
        color: var(--text-1);
        margin-bottom: 1.5rem;
      }

      &__nav {
        display: flex;
        gap: 0;
        margin-bottom: 1.5rem;
        // com 7 abas o menu passa da largura no celular: rola na horizontal
        overflow-x: auto;
        scrollbar-width: none;
        // linha de base desenhada por dentro, para o overflow não cortar o sublinhado da aba ativa
        box-shadow: inset 0 -2px 0 var(--border-1);
      }

      &__nav-link {
        padding: 0.75rem 1.5rem;
        font-size: var(--fs-base);
        font-weight: 600;
        color: var(--text-3);
        text-decoration: none;
        border-bottom: 2px solid transparent;
        flex: none;
        white-space: nowrap;
        transition: color 0.2s, border-color 0.2s;

        &:hover {
          color: var(--text-1);
        }

        &--active {
          color: #f58220;
          border-bottom-color: #f58220;
        }
      }

      &__content {
        min-height: calc(100vh - 16rem);
      }
    }
  `],
})
export class AdminLayoutComponent {}
