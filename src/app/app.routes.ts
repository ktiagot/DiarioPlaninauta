import { Routes } from '@angular/router';

import { authGuard } from './core/auth/auth.guard';
import { adminGuard } from './core/auth/admin.guard';

export const routes: Routes = [
  {
    path: 'landing',
    loadComponent: () =>
      import('./pages/landing/landing').then((m) => m.LandingComponent),
    data: { title: 'Diário Planinauta' },
  },
  {
    path: '',
    loadComponent: () =>
      import('./layout/portal-layout').then((m) => m.PortalLayoutComponent),
    children: [
      {
        path: '',
        canActivate: [authGuard],
        loadComponent: () => import('./pages/home/home').then((m) => m.HomeComponent),
        data: { title: 'Início' },
      },
      {
        path: 'perfil',
        canActivate: [authGuard],
        loadComponent: () => import('./pages/perfil/perfil').then((m) => m.PerfilComponent),
        data: { title: 'Meu perfil' },
      },
      {
        path: 'perfil/editar',
        canActivate: [authGuard],
        loadComponent: () =>
          import('./pages/perfil-editar/perfil-editar').then((m) => m.PerfilEditarComponent),
        data: { title: 'Editar perfil' },
      },
      {
        path: 'perfil/senha',
        canActivate: [authGuard],
        loadComponent: () =>
          import('./pages/perfil-senha/perfil-senha').then((m) => m.PerfilSenhaComponent),
        data: { title: 'Alterar senha' },
      },
      {
        path: 'login',
        loadComponent: () => import('./pages/login/login').then((m) => m.LoginComponent),
      },
      {
        path: 'recuperar-senha',
        loadComponent: () =>
          import('./pages/recuperar-senha/recuperar-senha').then(
            (m) => m.RecuperarSenhaComponent,
          ),
        data: { title: 'Recuperar senha' },
      },
      {
        path: 'cadastro',
        loadComponent: () => import('./pages/cadastro/cadastro').then((m) => m.CadastroComponent),
      },
      {
        path: 'mesas',
        redirectTo: 'precompeonato',
        pathMatch: 'full',
      },
      {
        path: 'comunidade',
        canActivate: [authGuard],
        loadComponent: () =>
          import('./pages/comunidade/comunidade').then(
            (m) => m.ComunidadeComponent,
          ),
        data: { title: 'Apoiadores' },
      },
      {
        path: 'precompeonato',
        canActivate: [authGuard],
        loadComponent: () =>
          import('./pages/precompeonato/precompeonato').then((m) => m.PrecompeonatoComponent),
        data: { title: 'Precompeonato' },
      },
      {
        path: 'estatisticas',
        canActivate: [authGuard],
        loadComponent: () =>
          import('./pages/estatisticas/estatisticas').then(
            (m) => m.EstatisticasComponent,
          ),
        data: { title: 'Estatísticas' },
      },
      // ── Empório Planinauta: vitrine e detalhe públicos; o resto exige login ──
      // Endereços antigos do Bazar (links já compartilhados) levam ao Empório.
      { path: 'bazar', redirectTo: 'emporio', pathMatch: 'full' },
      { path: 'bazar/anuncio/:id', redirectTo: 'emporio/anuncio/:id', pathMatch: 'full' },
      { path: 'bazar/anuncio/:id/editar', redirectTo: 'emporio/anuncio/:id/editar', pathMatch: 'full' },
      { path: 'bazar/anunciar', redirectTo: 'emporio/anunciar', pathMatch: 'full' },
      { path: 'bazar/meus', redirectTo: 'emporio/meus', pathMatch: 'full' },
      { path: 'bazar/vendedor/:userId', redirectTo: 'emporio/vendedor/:userId', pathMatch: 'full' },
      {
        path: 'emporio',
        loadComponent: () => import('./pages/bazar/vitrine/vitrine').then((m) => m.BazarVitrineComponent),
        data: { title: 'Empório Planinauta' },
      },
      {
        path: 'emporio/anuncio/:id',
        loadComponent: () => import('./pages/bazar/detalhe/detalhe').then((m) => m.BazarDetalheComponent),
        data: { title: 'Anúncio do Empório Planinauta' },
      },
      {
        path: 'emporio/anunciar',
        canActivate: [authGuard],
        loadComponent: () => import('./pages/bazar/anunciar/anunciar').then((m) => m.BazarAnunciarComponent),
        data: { title: 'Anunciar deck' },
      },
      {
        path: 'emporio/anuncio/:id/editar',
        canActivate: [authGuard],
        loadComponent: () => import('./pages/bazar/anunciar/anunciar').then((m) => m.BazarAnunciarComponent),
        data: { title: 'Editar anúncio' },
      },
      {
        path: 'emporio/meus',
        canActivate: [authGuard],
        loadComponent: () => import('./pages/bazar/meus/meus').then((m) => m.BazarMeusComponent),
        data: { title: 'Meus anúncios' },
      },
      {
        path: 'emporio/vendedor/:userId',
        canActivate: [authGuard],
        loadComponent: () => import('./pages/bazar/vendedor/vendedor').then((m) => m.BazarVendedorComponent),
        data: { title: 'Vendedor do Empório Planinauta' },
      },
      {
        path: 'mesoes',
        canActivate: [authGuard],
        loadComponent: () =>
          import('./pages/mesoes/mesoes').then(
            (m) => m.MesoesComponent,
          ),
        data: { title: 'Mesões' },
      },
      {
        path: 'analises',
        canActivate: [authGuard],
        loadComponent: () => import('./pages/analises/analises').then((m) => m.AnalisesComponent),
        data: { title: 'Análise de Commander' },
      },
      {
        path: 'mesao-live',
        canActivate: [authGuard],
        loadComponent: () =>
          import('./pages/mesao-live/mesao-live').then((m) => m.MesaoLiveComponent),
        data: { title: 'Mesão ao Vivo' },
      },
      {
        path: 'loja',
        canActivate: [authGuard],
        loadComponent: () =>
          import('./pages/loja/loja').then(
            (m) => m.LojaComponent,
          ),
        data: { title: 'Loja de Pontos' },
      },
      {
        path: 'hall-da-fama',
        loadComponent: () =>
          import('./pages/hall-da-fama/hall-da-fama').then((m) => m.HallDaFamaComponent),
        data: { title: 'Hall da Fama' },
      },
      {
        path: 'parceiros',
        loadComponent: () =>
          import('./pages/parceiros/parceiros').then((m) => m.ParceirosComponent),
        data: { title: 'Parceiros' },
      },
      {
        path: 'regras',
        loadComponent: () =>
          import('./pages/regras/regras').then((m) => m.RegrasComponent),
        data: { title: 'Regras' },
      },
      {
        path: 'sugestoes',
        loadComponent: () =>
          import('./pages/sugestoes/sugestoes').then((m) => m.SugestoesComponent),
        data: { title: 'Sugestões' },
      },
      {
        path: 'admin',
        canActivate: [adminGuard],
        loadComponent: () =>
          import('./pages/admin/admin-layout').then((m) => m.AdminLayoutComponent),
        children: [
          { path: '', redirectTo: 'campeonato', pathMatch: 'full' },
          {
            path: 'campeonato',
            loadComponent: () =>
              import('./pages/admin/campeonato/admin-campeonato').then((m) => m.AdminCampeonatoComponent),
            data: { title: 'Admin — Campeonato' },
          },
          {
            path: 'comunidade',
            loadComponent: () =>
              import('./pages/admin/comunidade/admin-comunidade').then((m) => m.AdminComunidadeComponent),
            data: { title: 'Admin — Comunidade' },
          },
          {
            path: 'tema',
            loadComponent: () =>
              import('./pages/admin/tema/admin-tema').then((m) => m.AdminTemaComponent),
            data: { title: 'Admin — Tema' },
          },
          {
            path: 'analises',
            loadComponent: () =>
              import('./pages/admin/analises/admin-analises').then((m) => m.AdminAnalisesComponent),
            data: { title: 'Admin — Análises' },
          },
          {
            path: 'mesao-live',
            loadComponent: () =>
              import('./pages/admin/mesao-live/admin-mesao-live').then(
                (m) => m.AdminMesaoLiveComponent,
              ),
            data: { title: 'Admin — Mesão ao Vivo' },
          },
          { path: 'bazar', redirectTo: 'emporio', pathMatch: 'full' },
          {
            path: 'emporio',
            loadComponent: () => import('./pages/admin/bazar/admin-bazar').then((m) => m.AdminBazarComponent),
            data: { title: 'Admin — Empório Planinauta' },
          },
          {
            path: 'denuncias',
            loadComponent: () =>
              import('./pages/admin/denuncias/admin-denuncias').then((m) => m.AdminDenunciasComponent),
            data: { title: 'Admin — Denúncias' },
          },
          {
            path: 'parceiros',
            loadComponent: () =>
              import('./pages/admin/parceiros/admin-parceiros').then(
                (m) => m.AdminParceirosComponent,
              ),
            data: { title: 'Admin — Parceiros' },
          },
        ],
      },
      {
        path: 'perfil/:userId',
        canActivate: [authGuard],
        loadComponent: () =>
          import('./pages/perfil-publico/perfil-publico').then(
            (m) => m.PerfilPublicoComponent,
          ),
        data: { title: 'Perfil' },
      },
      { path: 'perfil', redirectTo: '', pathMatch: 'full' },
    ],
  },
  {
    path: 'auth/callback',
    loadComponent: () =>
      import('./pages/auth/callback/callback').then((m) => m.AuthCallbackComponent),
  },
  { path: '**', redirectTo: '' },
];
