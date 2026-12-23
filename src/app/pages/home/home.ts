import { DatePipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { RouterLink } from '@angular/router';
import { MatIconModule } from '@angular/material/icon';
import { catchError, of } from 'rxjs';

import { SessionService } from '../../core/auth/session.service';
import { MesasService } from '../../core/mesas/mesas.service';
import { Mesa } from '../../core/mesas/mesas.models';
import { Notificacao } from '../../core/notificacoes/notificacoes.models';
import { NotificacoesService } from '../../core/notificacoes/notificacoes.service';
import { MinhasMesa } from '../../core/precompeonato/minhas-mesas.models';
import { MinhasMesasService } from '../../core/precompeonato/minhas-mesas.service';
import { ProximaRodada } from '../../core/rodadas/rodadas.models';
import { RodadasService } from '../../core/rodadas/rodadas.service';
import { User } from '../../core/users/users.models';
import { UsersService } from '../../core/users/users.service';

interface ProximaMesa {
  id: string;
  tipo: 'Torneio' | 'Casual';
  titulo: string;
  quando: string | null;
  link: string | null;
}

interface Atalho {
  label: string;
  descricao: string;
  icon: string;
  path: string;
}

/** Painel do jogador: responde "o que eu faço agora?" logo após o login. */
@Component({
  selector: 'app-home',
  imports: [RouterLink, DatePipe, MatIconModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './home.html',
  styleUrl: './home.scss',
})
export class HomeComponent {
  private readonly session = inject(SessionService);
  private readonly users = inject(UsersService);
  private readonly rodadas = inject(RodadasService);
  private readonly minhasMesasService = inject(MinhasMesasService);
  private readonly mesasService = inject(MesasService);
  private readonly notificacoesService = inject(NotificacoesService);

  protected readonly perfil = signal<User | null>(null);
  protected readonly proximaRodada = signal<ProximaRodada | null>(null);
  protected readonly mesasTorneio = signal<MinhasMesa[]>([]);
  protected readonly mesasCasuais = signal<Mesa[]>([]);
  protected readonly notificacoes = signal<Notificacao[]>([]);
  protected readonly carregando = signal(true);

  protected readonly atalhos: Atalho[] = [
    { label: 'Precompeonato', descricao: 'Tabela, mesas e mata-mata', icon: 'emoji_events', path: '/precompeonato' },
    { label: 'Mesões', descricao: 'Marque ou entre numa mesa casual', icon: 'table_restaurant', path: '/mesoes' },
    { label: 'Mesão ao Vivo', descricao: 'Jogue com o Thiago na live', icon: 'live_tv', path: '/mesao-live' },
    { label: 'Análise de Deck', descricao: 'Inscreva seu deck numa data', icon: 'query_stats', path: '/analises' },
    { label: 'Apoiadores', descricao: 'Encontre jogadores da comunidade', icon: 'groups', path: '/comunidade' },
    { label: 'Feira do Rolo', descricao: 'Compre e venda decks e cartas da comunidade', icon: 'storefront', path: '/feira-do-rolo' },
  ];

  protected readonly nick = computed(() => this.perfil()?.nick ?? '');
  protected readonly pontos = computed(() => this.perfil()?.pontosTotais ?? 0);

  protected readonly avisoRodada = computed(() => {
    const p = this.proximaRodada();
    if (!p) return null;
    const nome = p.titulo ?? `Rodada ${p.numero}`;
    if (p.diasRestantes === 0) return { nome, quando: 'É hoje!' };
    if (p.diasRestantes === 1) return { nome, quando: 'Amanhã' };
    return { nome, quando: `Em ${p.diasRestantes} dias` };
  });

  protected readonly proximasMesas = computed<ProximaMesa[]>(() => {
    const torneio: ProximaMesa[] = this.mesasTorneio()
      .filter((m) => !m.finalizada)
      .map((m) => ({
        id: m.id,
        tipo: 'Torneio',
        titulo: `Rodada ${m.rodadaNumero} · Mesa ${m.numeroMesa}`,
        quando: null,
        link: null,
      }));
    const casuais: ProximaMesa[] = this.mesasCasuais()
      .filter((m) => !m.finalizada)
      .map((m) => ({
        id: m.id,
        tipo: 'Casual',
        titulo: m.nome,
        quando: m.dataHora,
        link: m.linkPartida,
      }));
    return [...torneio, ...casuais].slice(0, 3);
  });

  protected readonly recentes = computed(() => {
    const todas = this.notificacoes();
    const naoLidas = todas.filter((n) => !n.lida);
    return (naoLidas.length ? naoLidas : todas).slice(0, 3);
  });

  protected readonly naoLidas = computed(() => this.notificacoes().filter((n) => !n.lida).length);

  constructor() {
    const userId = this.session.getUserId();
    if (userId) {
      this.users
        .findById(userId)
        .pipe(catchError(() => of(null)), takeUntilDestroyed())
        .subscribe((u) => this.perfil.set(u));
    }
    this.rodadas
      .getProximaRodada()
      .pipe(catchError(() => of(null)), takeUntilDestroyed())
      .subscribe((p) => this.proximaRodada.set(p));
    this.minhasMesasService
      .getMinhasMesas()
      .pipe(catchError(() => of({ mesas: [] })), takeUntilDestroyed())
      .subscribe((r) => this.mesasTorneio.set(r.mesas));
    this.mesasService
      .minhas()
      .pipe(catchError(() => of([] as Mesa[])), takeUntilDestroyed())
      .subscribe((m) => {
        this.mesasCasuais.set(m);
        this.carregando.set(false);
      });
    this.notificacoesService
      .listar()
      .pipe(catchError(() => of([] as Notificacao[])), takeUntilDestroyed())
      .subscribe((n) => this.notificacoes.set(n));
  }
}
