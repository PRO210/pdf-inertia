
/**
 * Utilitários compartilhados para montagem de imagens.
 *
 * Não depende de React, PDF ou Canvas.
 * Calcula dimensões, orientação, margens e posicionamento.
 */

// Conversões de medidas.
const DPI = 150;
const PX_PARA_PT = 72 / DPI; // Resultado: 0.48
const MM_PARA_PT = 72 / 25.4;

// Dimensões da folha A4 em milímetros.
const A4 = {
    largura: 210,
    altura: 297,
};

/**
 * Converte pixels para pontos.
 */
export const pixelsParaPontos = (pixels) => {
    return pixels * PX_PARA_PT;
};

/**
 * Converte milímetros para pontos.
 */
export const milimetrosParaPontos = (milimetros) => {
    return milimetros * MM_PARA_PT;
};

/**
 * Recupera as dimensões originais da imagem.
 */
export const obterDimensoesImagem = (imagem) => {
    const largura = Number(imagem.largura);
    const altura = Number(imagem.altura);

    if (!largura || !altura || largura <= 0 || altura <= 0) {
        throw new Error(`Dimensões inválidas para a imagem: ${imagem.nome}`);
    }

    return {
        largura,
        altura,
        larguraPt: pixelsParaPontos(largura),
        alturaPt: pixelsParaPontos(altura),
    };
};

/**
 * Define a orientação da folha conforme a proporção do conteúdo.
 */
export const obterOrientacao = (largura, altura) => {
    return largura > altura ? 'paisagem' : 'retrato';
};

/**
 * Recupera as dimensões da folha A4 em pontos.
 */
export const obterDimensoesFolha = (orientacao = 'retrato') => {
    const largura = milimetrosParaPontos(
        orientacao === 'paisagem' ? A4.altura : A4.largura
    );

    const altura = milimetrosParaPontos(
        orientacao === 'paisagem' ? A4.largura : A4.altura
    );

    return {
        largura,
        altura,
    };
};

/**
 * Calcula a área útil da folha, descontando as margens.
 *
 * Margem padrão: 5 mm.
 */
export const obterAreaUtil = (
    largura,
    altura,
    margemMm = 5
) => {
    const margem = milimetrosParaPontos(margemMm);

    return {
        x: margem,
        y: margem,
        largura: largura - margem * 2,
        altura: altura - margem * 2,
    };
};

/**
 * Calcula a escala necessária para ajustar um conteúdo
 * dentro de uma área, preservando sua proporção.
 */
export const calcularEscala = (
    largura,
    altura,
    areaLargura,
    areaAltura,
    redimensionar = 'original'
) => {
    const escalaLargura = areaLargura / largura;
    const escalaAltura = areaAltura / altura;

    const escalaAjuste = Math.min(
        escalaLargura,
        escalaAltura
    );

    switch (redimensionar) {

        // Mantém o tamanho original, reduzindo somente se necessário.
        case 'original':
            return Math.min(1, escalaAjuste);

        // Ajusta proporcionalmente para aproveitar a área disponível.
        case 'proporcional':
            return escalaAjuste;

        // Preenche a área, permitindo corte das extremidades.
        case 'folha':
            return 1;

        default:
            return Math.min(1, escalaAjuste);
    }
};

/**
 * Calcula o posicionamento de uma imagem dentro de uma página.
 *
 * O ponto de referência x/y considera o canto superior esquerdo.
 * O serviço de PDF deverá converter o eixo Y para o padrão do PDF.
 */
export const calcularLayoutImagem = ({
    imagem,
    margemMm = 5,
    redimensionar = 'original',
}) => {
    const dimensoes = obterDimensoesImagem(imagem);

    const orientacao = obterOrientacao(
        dimensoes.larguraPt,
        dimensoes.alturaPt
    );

    const pagina = obterDimensoesFolha(orientacao);

    const area = obterAreaUtil(
        pagina.largura,
        pagina.altura,
        margemMm
    );

    const escala = calcularEscala(
        dimensoes.larguraPt,
        dimensoes.alturaPt,
        area.largura,
        area.altura,
        redimensionar
    );

    // No modo folha, preenche toda a área útil,
    // mesmo que seja necessário distorcer a imagem.
    const largura = redimensionar === 'folha'
        ? area.largura
        : dimensoes.larguraPt * escala;

    const altura = redimensionar === 'folha'
        ? area.altura
        : dimensoes.alturaPt * escala;

    const x = redimensionar === 'folha'
        ? area.x
        : area.x + (area.largura - largura) / 2;

    const y = redimensionar === 'folha'
        ? area.y
        : area.y + (area.altura - altura) / 2;

    return {
        orientacao,
        pagina,
        area,
        escala,
        x,
        y,
        largura,
        altura,
        recortar: false,
    };
};

/**
 * Calcula as dimensões de uma composição horizontal ou vertical.
 */
export const calcularDimensoesComposicao = ({
    imagens,
    modo,
    espacamento = 0,
}) => {
    if (!imagens.length) {
        throw new Error('Nenhuma imagem foi selecionada para a montagem.');
    }

    if (!['horizontal', 'vertical'].includes(modo)) {
        throw new Error('Modo de composição inválido.');
    }

    const itens = imagens.map((imagem) => {
        const dimensoes = obterDimensoesImagem(imagem);

        return {
            imagem,
            largura: dimensoes.larguraPt,
            altura: dimensoes.alturaPt,
        };
    });

    const espaco = pixelsParaPontos(
        Math.max(0, Number(espacamento) || 0)
    );

    let largura = 0;
    let altura = 0;

    if (modo === 'horizontal') {
        largura = itens.reduce(
            (total, item) => total + item.largura,
            0
        ) + espaco * (itens.length - 1);

        altura = Math.max(
            ...itens.map((item) => item.altura)
        );
    }

    if (modo === 'vertical') {
        largura = Math.max(
            ...itens.map((item) => item.largura)
        );

        altura = itens.reduce(
            (total, item) => total + item.altura,
            0
        ) + espaco * (itens.length - 1);
    }

    return {
        largura,
        altura,
        espacamento: espaco,
        itens,
    };
};

/**
 * Calcula o posicionamento de uma composição completa.
 *
 * A escala é aplicada à união inteira, preservando
 * as dimensões relativas das imagens.
 */

export const calcularLayoutComposicao = ({
    imagens,
    modo,
    espacamento = 0,
    margemMm = 5,
    redimensionar = 'original',
}) => {
    const composicao = calcularDimensoesComposicao({
        imagens,
        modo,
        espacamento,
    });

    const orientacao = obterOrientacao(
        composicao.largura,
        composicao.altura
    );

    const pagina = obterDimensoesFolha(orientacao);

    const area = obterAreaUtil(
        pagina.largura,
        pagina.altura,
        margemMm
    );

    const escala = calcularEscala(
        composicao.largura,
        composicao.altura,
        area.largura,
        area.altura,
        redimensionar
    );

    const preencherFolha = redimensionar === 'folha';

    // Permite escalas independentes somente no modo folha.
    const escalaX = preencherFolha
        ? area.largura / composicao.largura
        : escala;

    const escalaY = preencherFolha
        ? area.altura / composicao.altura
        : escala;

    const larguraFinal = composicao.largura * escalaX;
    const alturaFinal = composicao.altura * escalaY;

    const deslocamentoX = preencherFolha
        ? area.x
        : area.x + (area.largura - larguraFinal) / 2;

    const deslocamentoY = preencherFolha
        ? area.y
        : area.y + (area.altura - alturaFinal) / 2;

    let posicaoAtual = 0;

    const itens = composicao.itens.map((item) => {
        let x = deslocamentoX;
        let y = deslocamentoY;

        if (modo === 'horizontal') {
            x += posicaoAtual * escalaX;

            y += (
                (composicao.altura - item.altura) / 2
            ) * escalaY;

            posicaoAtual += item.largura + composicao.espacamento;
        } else {
            y += posicaoAtual * escalaY;

            x += (
                (composicao.largura - item.largura) / 2
            ) * escalaX;

            posicaoAtual += item.altura + composicao.espacamento;
        }

        return {
            imagem: item.imagem,
            x,
            y,
            largura: item.largura * escalaX,
            altura: item.altura * escalaY,
        };
    });

    return {
        orientacao,
        pagina,
        area,
        escala,
        largura: larguraFinal,
        altura: alturaFinal,
        recortar: false,
        itens,
    };
};
