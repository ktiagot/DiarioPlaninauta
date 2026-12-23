# Design system — Diário Planinauta

Estado após a Fase 1 (tokens). Fonte da verdade: `src/styles/_tokens.scss` e `src/styles.scss`.
Direção de marca escolhida: **diário de bordo** (laranja de assinatura, neutros quentes, cor de apoio fria, cores de mana como categorias). Só tema escuro. Ainda **não aplicada** visualmente; as fases 2 a 5 aplicam.

## Tema editável (admin)

`--sys-color-primary` `#f58220` · `--sys-color-primary-strong` `#ff6b00` · `--sys-color-on-primary` · `--sys-color-bg` `#000` · `--sys-color-surface` · `--sys-color-border` (0.18) · `--sys-color-text` · `--sys-color-text-muted` (0.6). O `ThemeService` (`core/tema`) sobrescreve em tempo de execução. Tokens novos devem derivar destes.

## Tokens (usar sempre, nunca rgba/hex solto)

| Grupo | Tokens |
| --- | --- |
| Texto | `--text-1` (títulos) · `--text-2` (corpo, 0.75) · `--text-3` (meta, 0.6) |
| Superfície | `--surface-1` (0.05) · `--surface-2` (0.10) · `--surface-3` (0.16) |
| Borda | `--border-1` (0.10) · `--border-2` (0.18) · `--border-accent` |
| Estado | `--color-success` · `--color-warning` · `--color-danger` · `--color-gold` |
| Tipo | `--fs-xs` .75 · `sm` .875 · `base` 1 · `lg` 1.125 · `xl` 1.25 · `2xl` 1.5 · `3xl` 1.75 (rem) |
| Raio | `--radius-sm` 8 · `md` 12 · `lg` 16 · `pill` |
| Espaço | `--space-1..8` (base 4px) |
| Movimento | `--ease-out` · `--ease-in-out` · `--dur-press` 140 · `--dur-fast` 180 · `--dur-base` 240 |
| Toque | `--target-min` 44px |

Breakpoints (SCSS): `$bp-sm` 480 · `$bp-md` 768 · `$bp-lg` 1024 · `$bp-xl` 1280.

## Regras globais já ativas

- `:focus-visible` com contorno laranja; `::selection` com a cor primária.
- Controles clicáveis: `scale(0.97)` no `:active`.
- `prefers-reduced-motion: reduce` zera animações e transições.

## Dívida conhecida (fases seguintes)

- Fonte única (Roboto) e duas bibliotecas de ícones (Material em 25 templates, Font Awesome em 7), ambas por CDN.
- Inputs em pílula 36px (abaixo de 44px), 56 `!important`, ~28 breakpoints soltos, ~60 `rgba` ainda não migrados (sombras, gradientes, verde/vermelho de status).
- `app-page-header` usado em 9 de ~20 páginas.
