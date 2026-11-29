import { PDFDocument, pushGraphicsState, popGraphicsState, rectangle, clip, endPath } from 'pdf-lib';
import { calcularLayoutImagem, calcularLayoutComposicao } from './MontagemUtils';

/**
 * Carrega uma imagem do navegador.
 *
 * A conversão para PNG permite trabalhar também com formatos
 * que o pdf-lib não incorpora diretamente, como WebP.
 */
const carregarImagem = (file) => {
    return new Promise((resolve, reject) => {
        const url = URL.createObjectURL(file);
        const imagem = new Image();

        imagem.onload = () => {
            URL.revokeObjectURL(url);
            resolve(imagem);
        };

        imagem.onerror = () => {
            URL.revokeObjectURL(url);
            reject(
                new Error(`Não foi possível carregar a imagem: ${file.name}`)
            );
        };

        imagem.src = url;
    });
};

/**
 * Converte a imagem para um formato aceito pelo pdf-lib.
 */
const prepararImagem = async (file, pdfDoc) => {
    if (!file) {
        throw new Error('Arquivo de imagem não encontrado.');
    }

    const bytes = await file.arrayBuffer();

    if (file.type === 'image/jpeg' || file.type === 'image/jpg') {
        return pdfDoc.embedJpg(bytes);
    }

    if (file.type === 'image/png') {
        return pdfDoc.embedPng(bytes);
    }

    // Outros formatos são convertidos para PNG pelo navegador.
    const imagem = await carregarImagem(file);

    const canvas = document.createElement('canvas');
    canvas.width = imagem.naturalWidth;
    canvas.height = imagem.naturalHeight;

    const contexto = canvas.getContext('2d');

    if (!contexto) {
        throw new Error('Não foi possível preparar a imagem.');
    }

    contexto.drawImage(imagem, 0, 0);

    const blob = await new Promise((resolve, reject) => {
        canvas.toBlob((resultado) => {
            if (resultado) {
                resolve(resultado);
            } else {
                reject(new Error('Falha ao converter imagem para PNG.'));
            }
        }, 'image/png');
    });

    return pdfDoc.embedPng(await blob.arrayBuffer());
};

/**
 * Converte coordenadas com origem no topo para coordenadas do PDF,
 * cuja origem fica na parte inferior da página.
 */
const converterPosicaoY = (alturaPagina, y, alturaImagem) => {
    return alturaPagina - y - alturaImagem;
};

/**
 * Desenha uma imagem respeitando a área útil da página.
 *
 * O recorte é aplicado somente quando a opção "folha" foi escolhida.
 */
const desenharImagem = (page, imagemPdf, layout) => {
    const { pagina, area } = layout;

    // Limita o desenho à área útil, inclusive quando houver recorte.
    page.pushOperators(
        pushGraphicsState(),
        rectangle(
            area.x,
            pagina.altura - area.y - area.altura,
            area.largura,
            area.altura
        ),
        clip(),
        endPath()
    );

    page.drawImage(imagemPdf, {
        x: layout.x,
        y: converterPosicaoY(
            pagina.altura,
            layout.y,
            layout.altura
        ),
        width: layout.largura,
        height: layout.altura,
    });

    page.pushOperators(popGraphicsState());
};

/**
 * Cria uma página A4 com a orientação calculada.
 */
const criarPagina = (pdfDoc, pagina) => {
    return pdfDoc.addPage([
        pagina.largura,
        pagina.altura,
    ]);
};

/**
 * Gera uma página para cada imagem selecionada.
 */
const gerarPaginasIndividuais = async ({
    pdfDoc,
    imagens,
    ajustesImagens,
    margemMm,
}) => {
    for (const imagem of imagens) {
        const redimensionar =
            ajustesImagens[imagem.id]?.redimensionar || 'original';

        const layout = calcularLayoutImagem({
            imagem,
            margemMm,
            redimensionar,
        });

        const imagemPdf = await prepararImagem(
            imagem.file,
            pdfDoc
        );

        const page = criarPagina(pdfDoc, layout.pagina);

        desenharImagem(page, imagemPdf, layout);
    }
};

/**
 * Gera uma única página com a composição horizontal ou vertical.
 */
const gerarPaginaComposicao = async ({
    pdfDoc,
    imagens,
    modo,
    ajustesUniao,
    margemMm,
}) => {
    const layout = calcularLayoutComposicao({
        imagens,
        modo,
        margemMm,
        espacamento: ajustesUniao.espacamento,
        redimensionar: ajustesUniao.redimensionar || 'original',
    });

    const page = criarPagina(pdfDoc, layout.pagina);

    // Limita toda a composição à área útil da folha.
    page.pushOperators(
        pushGraphicsState(),
        rectangle(
            layout.area.x,
            layout.pagina.altura - layout.area.y - layout.area.altura,
            layout.area.largura,
            layout.area.altura
        ),
        clip(),
        endPath()
    );

    for (const item of layout.itens) {
        const imagemPdf = await prepararImagem(
            item.imagem.file,
            pdfDoc
        );

        page.drawImage(imagemPdf, {
            x: item.x,
            y: converterPosicaoY(
                layout.pagina.altura,
                item.y,
                item.altura
            ),
            width: item.largura,
            height: item.altura,
        });
    }

    page.pushOperators(popGraphicsState());
};

/**
 * Serviço principal de geração do PDF.
 *
 * @param {Object} params
 * @param {Array} params.imagens Imagens disponíveis no preview.
 * @param {Object} params.config Configuração recebida de MontagemImagens.
 * @param {number} params.margemMm Margem da página em milímetros.
 *
 * @returns {Promise<Blob>} PDF pronto para download.
 */
export const gerarPdfService = async ({
    imagens,
    config,
    margemMm = 5,
}) => {
    if (!config) {
        throw new Error('As configurações da montagem não foram informadas.');
    }

    // Recupera as imagens selecionadas, mantendo a ordem da seleção.
    const imagensSelecionadas = config.selecionadas
        .map((id) => imagens.find((imagem) => imagem.id === id))
        .filter(Boolean);

    if (!imagensSelecionadas.length) {
        throw new Error('Selecione pelo menos uma imagem para gerar o PDF.');
    }

    const pdfDoc = await PDFDocument.create();

    if (config.modo === 'individual') {
        await gerarPaginasIndividuais({
            pdfDoc,
            imagens: imagensSelecionadas,
            ajustesImagens: config.ajustesImagens || {},
            margemMm,
        });
    } else {
        await gerarPaginaComposicao({
            pdfDoc,
            imagens: imagensSelecionadas,
            modo: config.modo,
            ajustesUniao: config.ajustesUniao || {},
            margemMm,
        });
    }

    const bytes = await pdfDoc.save();

    return new Blob([bytes], {
        type: 'application/pdf',
    });
};

/**
 * Gera o PDF e inicia o download contabilizado.
 */
export const baixarPdfMontagem = async (
    params,
    processarDownload
) => {
    const blob = await gerarPdfService(params);

    const url = URL.createObjectURL(blob);

    // Conta somente as imagens selecionadas para o PDF.
    const quantidade = params.config.selecionadas.length;

    try {
        await processarDownload(
            url,
            quantidade,
            'editor-arquivo-image'
        );
    } finally {
        URL.revokeObjectURL(url);
    }
};

