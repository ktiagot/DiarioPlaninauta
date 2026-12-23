# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

Jogadores brasileiros de Commander (Magic: The Gathering), em sua maioria apoiadores do Diário Planinauta no APOIA.se. Usam o portal pelo celular e pelo computador para se inscrever no Precompeonato, marcar mesas casuais (Mesões), entrar no Mesão ao Vivo, acompanhar ranking e encontrar outros jogadores. Um admin (organização) gerencia campeonato, rodadas, resultados e conteúdo.
*(Inferido do repositório; confirmar.)*

## Product Purpose

Portal da comunidade do Diário Planinauta: reúne o torneio Precompeonato (Commander com precons oficiais), mesas casuais, mesões ao vivo com o criador do canal, análise de decks, ranking/estatísticas e perfil de jogador. Sucesso é o jogador voltar toda semana, saber o que fazer agora (próxima rodada, mesa) e apoiar o projeto.

## Positioning

A comunidade e o torneio de Commander do Diário Planinauta, feitos no Brasil e em português, com acesso ligado ao apoio no APOIA.se.
*(Inferido; confirmar.)*

## Operating Context

Login por e-mail do APOIA.se. Torneio em rodadas com mesas de 4 jogadores via Spelltable e Discord. Notificações no portal (sino) e por e-mail. Dados de cartas e comandantes vêm do Scryfall. Tema (cores) editável pelo admin.

## Capabilities and Constraints

- Stack: Angular 21 + Angular Material, NestJS, Prisma/PostgreSQL.
- Rotas jogador: perfil, precompeonato (inscrição, tabela, mesas, mata-mata), mesões, mesão ao vivo, análises, comunidade, estatísticas, hall da fama, loja de pontos, parceiros, sugestões, regras.
- Em breve (sem conteúdo): Loja de Pontos, Hall da Fama, Parceiros.
- Painel admin com abas: campeonato, comunidade, tema, parceiros, análises, mesão.
- O tema editável do admin sobrescreve as variáveis `--sys-*` em tempo de execução e deve continuar funcionando.

## Brand Commitments

Nome "Diário Planinauta"; logo "PL" laranja (`/assets/images/logo-minimalista-laranja.png`); laranja `#f58220` como cor de assinatura; português do Brasil. Tom de comunidade, não de ferramenta corporativa.

## Evidence on Hand

Dados reais de um campeonato anterior (52 jogadores, 32 decks, 33 comandantes). Sem depoimentos nem métricas de uso no repositório: não inventar.

## Product Principles

1. O jogador abre o portal e sabe a próxima ação em segundos.
2. Português claro e rótulos consistentes; nomes diferentes para coisas diferentes.
3. Mobile primeiro: a maior parte da comunidade chega pelo celular.
4. Funcionalidade pronta antes de promessa: o que está "em breve" não disputa espaço com o que funciona.
5. A marca está nos detalhes consistentes, não em efeitos.

## Accessibility & Inclusion

Contraste mínimo WCAG AA (4.5:1 texto, 3:1 texto grande), foco visível, alvos de toque de 44px, respeito a `prefers-reduced-motion`.
