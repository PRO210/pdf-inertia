/**
 * Carrega uma imagem a partir da URL.
 */
const carregarImagem = (url) => {
    return new Promise((resolve, reject) => {
        const imagem = new Image();

        imagem.onload = () => resolve(imagem);
        imagem.onerror = () => reject(
            new Error('Não foi possível carregar uma das imagens.')
        );

        imagem.src = url;
    });
};

/**
 * Calcula as dimensões da imagem conforme o redimensionamento.
 */
const calcularDimensoes = (imagem, ajuste, referencia, modo) => {

    const largura = imagem.naturalWidth;
    const altura = imagem.naturalHeight;

    if (ajuste === 'folha') {
        return {
            largura: 794,
            altura: 1123,
        };
    }

    if (ajuste === 'proporcional' && referencia) {

        if (modo === 'horizontal') {
            const proporcao = referencia.altura / altura;

            return {
                largura: largura * proporcao,
                altura: referencia.altura,
            };
        }

        const proporcao = referencia.largura / largura;

        return {
            largura: referencia.largura,
            altura: altura * proporcao,
        };
    }

    return { largura, altura };
};

/**
 * Gera uma única imagem a partir de várias imagens selecionadas.
 *
 * Organização horizontal ou vertical.
 * Não modifica os arquivos originais.
 *
 * @param {Array} imagens
 * @param {Object} config
 * @param {string} formato
 * @returns {Promise<Blob>}
 */
export const gerarImagemUnida = async ({
    imagens = [],
    config,
    formato = 'image/png',
}) => {

    if (!config || !['horizontal', 'vertical'].includes(config.modo)) {
        throw new Error('Selecione uma organização horizontal ou vertical.');
    }

    console.log(imagens, config, formato);
    

    // Recupera somente as imagens selecionadas, mantendo a ordem original.
    const selecionadas = imagens.filter(imagem =>
        config.selecionadas?.includes(imagem.id)
    );

    if (selecionadas.length < 2) {
        throw new Error('Selecione pelo menos duas imagens para unir.');
    }

    const modo = config.modo;

    const imagensCarregadas = await Promise.all(
        selecionadas.map(async (imagem) => ({
            dados: imagem,
            elemento: await carregarImagem(imagem.url),
        }))
    );

    const ajustesUniao = config.ajustesUniao || {};

    const imagensPreparadas = imagensCarregadas.map(
        ({ dados, elemento }, index) => {

            // Define qual configuração será aplicada.
            const ajuste = modo !== 'individual' &&
                config.escopo === 'uniao'
                ? ajustesUniao.redimensionar
                : config.ajustesImagens?.[dados.id]?.redimensionar || 'original';

            // Usa a primeira imagem como referência proporcional.
            const referencia = imagensCarregadas.length > 0
                ? {
                    largura: imagensCarregadas[0].elemento.naturalWidth,
                    altura: imagensCarregadas[0].elemento.naturalHeight,
                }
                : null;

            const dimensoes = calcularDimensoes(
                elemento,
                ajuste,
                referencia,
                modo
            );

            return {
                elemento,
                largura: dimensoes.largura,
                altura: dimensoes.altura,
            };
        }
    );

    const espacamento = Math.max(0, Number(ajustesUniao.espacamento) || 0);

    // Calcula o tamanho total da composição.
    const larguraFinal = modo === 'horizontal'
        ? imagensPreparadas.reduce((total, imagem) => total + imagem.largura, 0)
        + espacamento * (imagensPreparadas.length - 1)
        : Math.max(...imagensPreparadas.map(imagem => imagem.largura));

    const alturaFinal = modo === 'vertical'
        ? imagensPreparadas.reduce((total, imagem) => total + imagem.altura, 0)
        + espacamento * (imagensPreparadas.length - 1)
        : Math.max(...imagensPreparadas.map(imagem => imagem.altura));

    // Cria a área final.
    const canvas = document.createElement('canvas');

    canvas.width = Math.ceil(larguraFinal);
    canvas.height = Math.ceil(alturaFinal);

    const ctx = canvas.getContext('2d');

    if (!ctx) {
        throw new Error('Não foi possível criar a área de montagem.');
    }

    // Fundo branco para evitar transparência inesperada.
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    // Desenha cada imagem na posição correspondente.
    let posicao = 0;

    imagensPreparadas.forEach((imagem) => {

        const x = modo === 'horizontal'
            ? posicao
            : (larguraFinal - imagem.largura) / 2;

        const y = modo === 'vertical'
            ? posicao
            : (alturaFinal - imagem.altura) / 2;

        ctx.drawImage(
            imagem.elemento,
            x,
            y,
            imagem.largura,
            imagem.altura
        );

        posicao += modo === 'horizontal'
            ? imagem.largura + espacamento
            : imagem.altura + espacamento;
    });

    // Converte a composição para Blob.
    return new Promise((resolve, reject) => {

        canvas.toBlob((blob) => {

            if (!blob) {
                reject(new Error('Não foi possível gerar a imagem final.'));
                return;
            }

            resolve(blob);

        }, formato);
    });
};
