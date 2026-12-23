import { BadRequestException, Injectable } from '@nestjs/common';
import { randomUUID } from 'crypto';
import { promises as fs } from 'fs';
import { join, normalize } from 'path';

const MAX_SIZE = 2 * 1024 * 1024;

const MIME_TO_EXT: Record<string, string> = {
  'image/jpeg': '.jpg',
  'image/png': '.png',
  'image/webp': '.webp',
};

const PREFIXO_URL = '/api/uploads/bazar/';

export type ArquivoUpload = { mimetype: string; buffer: Buffer; size: number };

/** Fotos dos anúncios do Bazar em disco (mesmo padrão do BannerStorage). */
@Injectable()
export class BazarFotosStorage {
  private readonly dir = join(process.cwd(), 'uploads', 'bazar');

  validar(file: ArquivoUpload): void {
    if (!MIME_TO_EXT[file.mimetype]) {
      throw new BadRequestException('Formato de imagem inválido. Use JPEG, PNG ou WebP.');
    }
    if (file.size > MAX_SIZE) {
      throw new BadRequestException('Cada foto deve ter no máximo 2 MB.');
    }
  }

  async salvar(anuncioId: string, file: ArquivoUpload): Promise<string> {
    this.validar(file);
    const pasta = join(this.dir, anuncioId);
    await fs.mkdir(pasta, { recursive: true });
    const nome = `${randomUUID()}${MIME_TO_EXT[file.mimetype]}`;
    await fs.writeFile(join(pasta, nome), file.buffer);
    return `${PREFIXO_URL}${anuncioId}/${nome}`;
  }

  /** Apaga o arquivo de uma URL salva por este storage (ignora URLs de fora). */
  async apagar(url: string): Promise<void> {
    if (!url.startsWith(PREFIXO_URL)) return;
    const relativo = normalize(url.slice(PREFIXO_URL.length));
    if (relativo.startsWith('..')) return;
    try {
      await fs.unlink(join(this.dir, relativo));
    } catch {
      // arquivo já removido
    }
  }
}
