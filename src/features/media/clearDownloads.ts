import { cacheDirectory, deleteAsync, getInfoAsync, readDirectoryAsync } from 'expo-file-system/legacy';

/**
 * Apaga os arquivos que o app baixou ou gerou na pasta de cache (PDF de contrato,
 * ficha de treino, recibo, foto aberta no visualizador). Só arquivos soltos na raiz:
 * as pastas são das bibliotecas (cache de imagem, câmera) e ficam.
 */
export async function clearDownloadedFiles(): Promise<void> {
  if (!cacheDirectory) return;
  try {
    const names = await readDirectoryAsync(cacheDirectory);
    await Promise.all(
      names.map(async (name) => {
        const uri = `${cacheDirectory}${name}`;
        const info = await getInfoAsync(uri);
        if (info.exists && !info.isDirectory) await deleteAsync(uri, { idempotent: true });
      }),
    );
  } catch {
    // Limpeza é cuidado extra: falhar aqui não pode segurar a saída da conta.
  }
}
