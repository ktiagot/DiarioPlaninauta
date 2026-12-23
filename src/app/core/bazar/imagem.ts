const LADO_MAX = 1600;
const QUALIDADE = 0.82;
const LIMITE_BYTES = 2 * 1024 * 1024;

/**
 * Reduz a foto para no máximo 1600px no maior lado e reexporta em WebP (JPEG se o
 * navegador não gerar WebP). Redesenhar no canvas descarta o EXIF, então a
 * localização (GPS) das fotos de celular não sai do aparelho.
 */
export async function prepararFoto(arquivo: File): Promise<Blob> {
  if (!arquivo.type.startsWith('image/')) {
    throw new Error('Envie apenas imagens (JPEG, PNG ou WebP).');
  }
  const bitmap = await createImageBitmap(arquivo, { imageOrientation: 'from-image' });
  const escala = Math.min(1, LADO_MAX / Math.max(bitmap.width, bitmap.height));
  const w = Math.round(bitmap.width * escala);
  const h = Math.round(bitmap.height * escala);

  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Não foi possível processar a imagem.');
  ctx.drawImage(bitmap, 0, 0, w, h);
  bitmap.close();

  let blob = await paraBlob(canvas, 'image/webp', QUALIDADE);
  if (!blob || blob.type !== 'image/webp') blob = await paraBlob(canvas, 'image/jpeg', QUALIDADE);
  if (!blob) throw new Error('Não foi possível processar a imagem.');
  if (blob.size > LIMITE_BYTES) {
    blob = await paraBlob(canvas, blob.type, 0.6);
    if (!blob || blob.size > LIMITE_BYTES) throw new Error('A foto ficou grande demais mesmo reduzida.');
  }
  return blob;
}

function paraBlob(canvas: HTMLCanvasElement, tipo: string, qualidade: number): Promise<Blob | null> {
  return new Promise((resolve) => canvas.toBlob(resolve, tipo, qualidade));
}
