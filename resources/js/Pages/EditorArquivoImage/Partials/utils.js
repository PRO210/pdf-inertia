
/**
 * Identifica o tipo dos arquivos e encaminha
 * cada um para o callback correspondente.
 */
export const verificarTipoArquivo = (files, callbacks = {}) => {
    const { adicionarPdfAoPreview, processarImagem, arquivoInvalido } = callbacks;

    Array.from(files ?? []).forEach((file) => {
        if (file.type === 'application/pdf') {
            adicionarPdfAoPreview?.([file]);

        } else if (file.type.startsWith('image/')) {
            processarImagem?.(file);

        } else {
            arquivoInvalido?.(file);
        }
    });
};


/**
 * Processa uma imagem e prepara os dados para o preview.
 *
 * @param {File} file
 * @returns {Promise<Object>}
 */
export const processarImagem = (file) => {
    return new Promise((resolve, reject) => {
        if (!file || !file.type.startsWith('image/')) {
            reject(new Error('Arquivo de imagem inválido.'));
            return;
        }

        const url = URL.createObjectURL(file);
        const imagem = new Image();

        imagem.onload = () => {
            resolve({
                id: `${file.name}-${file.lastModified}-${file.size}`,
                nome: file.name,
                tamanho: file.size,
                largura: imagem.naturalWidth,
                altura: imagem.naturalHeight,
                url,
                file,
            });
        };

        imagem.onerror = () => {
            URL.revokeObjectURL(url);
            reject(new Error(`Não foi possível ler a imagem ${file.name}.`));
        };

        imagem.src = url;
    });
};