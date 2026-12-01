import {
  ChangeDetectionStrategy,
  Component,
  OnInit,
  computed,
  inject,
  input,
  output,
  signal,
} from '@angular/core';
import { FormsModule } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { MatSnackBar } from '@angular/material/snack-bar';

import { ChaveMataMata, FaseChave, FaseDaChave } from '../../../core/mata-mata/mata-mata.models';
import { MataMataService } from '../../../core/mata-mata/mata-mata.service';
import { mensagemErro } from '../../../core/util/data-hora';

const ROTULO_ACAO: Record<FaseChave, string> = {
  REPESCAGEM: 'Gerar repescagem e mesa de consolação',
  SEMIFINAL: 'Gerar semifinais',
  FINAL: 'Gerar final',
};

@Component({
  selector: 'app-chave-mata-mata',
  imports: [FormsModule, MatButtonModule, MatIconModule, MatProgressSpinnerModule],
  templateUrl: './chave-mata-mata.html',
  styleUrl: './chave-mata-mata.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ChaveMataMataComponent implements OnInit {
  private readonly service = inject(MataMataService);
  private readonly snackBar = inject(MatSnackBar);

  /** Mostra o painel para criar a próxima fase. */
  readonly admin = input(false);
  /** Emitido após criar uma fase (o admin recarrega rodadas). */
  readonly alterado = output<void>();

  protected readonly loading = signal(true);
  protected readonly erro = signal<string | null>(null);
  protected readonly chave = signal<ChaveMataMata | null>(null);
  protected readonly enviando = signal(false);
  protected readonly dataRodada = signal(new Date().toISOString().slice(0, 10));

  /** Chave em colunas (repescagem → semifinais → final) e consolação à parte. */
  protected readonly colunas = computed(() =>
    (this.chave()?.fases ?? []).filter((f) => f.fase !== 'CONSOLACAO'),
  );
  protected readonly consolacao = computed(
    () => this.chave()?.fases.find((f) => f.fase === 'CONSOLACAO') ?? null,
  );
  protected readonly rotuloAcao = computed(() => {
    const fase = this.chave()?.proximaFase;
    return fase ? ROTULO_ACAO[fase] : null;
  });

  ngOnInit(): void {
    this.carregar();
  }

  private carregar(): void {
    this.service.getChave().subscribe({
      next: (c) => {
        this.chave.set(c);
        this.loading.set(false);
      },
      error: (err: unknown) => {
        this.erro.set(mensagemErro(err, 'Não foi possível carregar a chave do mata-mata.'));
        this.loading.set(false);
      },
    });
  }

  protected avancar(): void {
    const rotulo = this.rotuloAcao();
    if (!rotulo || this.enviando() || !this.dataRodada()) return;
    if (!confirm(`${rotulo} para ${this.dataRodada().split('-').reverse().join('/')}?`)) return;

    this.enviando.set(true);
    this.service.avancar(this.dataRodada()).subscribe({
      next: (c) => {
        this.chave.set(c);
        this.enviando.set(false);
        this.snackBar.open('Fase criada. Os jogadores foram notificados.', 'OK', { duration: 4000 });
        this.alterado.emit();
      },
      error: (err: unknown) => {
        this.enviando.set(false);
        this.snackBar.open(mensagemErro(err, 'Não foi possível criar a fase.'), 'OK', { duration: 6000 });
      },
    });
  }

  protected statusFase(f: FaseDaChave): string {
    if (f.prevista) return 'Prevista';
    return f.finalizada ? 'Finalizada' : 'Em andamento';
  }

  protected dataBr(iso: string | null): string {
    return iso ? iso.split('-').reverse().slice(0, 2).join('/') : '';
  }
}