import { Component } from '@angular/core';
import { RouterLink } from '@angular/router';
import { MatIconModule } from '@angular/material/icon';

import { APOIA_SE_URL } from '../../shared/portal-header/portal-header.constants';

@Component({
  selector: 'app-landing',
  imports: [RouterLink, MatIconModule],
  templateUrl: './landing.html',
  styleUrl: './landing.scss',
})
export class LandingComponent {
  protected readonly apoiaUrl = APOIA_SE_URL;

  protected readonly beneficios = [
    { icone: 'emoji_events', titulo: 'Precompeonato', texto: 'Um dos maiores torneios de Commander Precon online do Brasil, com etapas ao longo do ano e grande final. Apoiadores a partir do tier de R$15.' },
    { icone: 'table_restaurant', titulo: 'Mesões', texto: 'Crie e participe de mesas casuais de Commander a qualquer hora com a comunidade.' },
    { icone: 'groups', titulo: 'Comunidade', texto: 'Grupo exclusivo no WhatsApp para trocar ideias e cartas e achar gente para jogar quase 24h por dia.' },
    { icone: 'live_tv', titulo: 'Commander ao Vivo', texto: 'Entre na planilha mensal e jogue em live com o canal e outros apoiadores.' },
    { icone: 'search', titulo: 'Análise de Deck', texto: 'Toda semana um deck de apoiador é analisado ao vivo, com ajuda do canal e dos seguidores.' },
    { icone: 'auto_awesome', titulo: 'E mais', texto: 'Papo Planinauta com outros criadores e, no tier mais alto, convites para gravações, torneios e eventos especiais.' },
  ];

  protected readonly passos = [
    { titulo: 'Apoie no APOIA.se', texto: 'Escolha um plano a partir de R$5/mês e torne-se apoiador.' },
    { titulo: 'Faça login com seu e-mail', texto: 'Use o mesmo e-mail do APOIA.se para acessar o portal.' },
    { titulo: 'Jogue com a comunidade', texto: 'Participe de torneios, mesas casuais e conheça os outros jogadores.' },
  ];
}
