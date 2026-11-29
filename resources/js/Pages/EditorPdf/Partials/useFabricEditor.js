import { useEffect, useRef, useState } from 'react';
import * as fabric from 'fabric';
import * as pdfjsLib from 'pdfjs-dist';
import axios from 'axios'


fabric.FabricObject.customProperties.push('originalBounds');

pdfjsLib.GlobalWorkerOptions.workerSrc = '/js/pdf.worker.min-iDqQPrd3.js';

// Propriedade personalizada utilizada para preservar as dimensões originais.
// if (!fabric.FabricObject.customProperties.includes('originalBounds')) {
//     fabric.FabricObject.customProperties.push('originalBounds');
// }

/**
 * Hook responsável por controlar o editor Fabric.js.
 *
 * Gerencia:
 * - Canvas e ciclo de vida;
 * - Ferramentas de texto e imagem;
 * - Borracha simulada;
 * - Ferramenta de corte;
 * - Salvamento e restauração das edições.
 */
export default function useFabricEditor({
    paginaEmEdicaoTotal,
    edicoesFabricPaginas,
    pagesConfig,

    updatePageConfig,
    setPagesConfig,
    setEdicoesFabricPaginas,
    setAlteracoesPendentes,
    setPaginaEmEdicaoTotal,

    // Dependências da edição híbrida HTML.
    textosHtmlTeste,
    setTextosHtmlTeste,
    setModoHibridoTeste,
}) {

    // =====================================================
    // REFERÊNCIAS DO FABRIC
    // =====================================================

    const fabricCanvasRef = useRef(null);
    const editorViewportRef = useRef(null);

    // =====================================================
    // ESTADOS DO CANVAS
    // =====================================================

    const [editorCanvasSize, setEditorCanvasSize] = useState({
        width: 0,
        height: 0,
        scale: 1,
    });

    // =====================================================
    // FERRAMENTA BORRACHA
    // =====================================================

    const [borrachaAtiva, setBorrachaAtiva] = useState(false);
    const [tamanhoBorracha, setTamanhoBorracha] = useState(20);

    // =====================================================
    // FERRAMENTA DE CORTE
    // =====================================================
    const [corteAtivo, setCorteAtivo] = useState(false);

    const corteAtivoRef = useRef(false);

    const [cropArea, setCropArea] = useState(null);

    const cropRectRef = useRef(null);
    const cropOverlayRef = useRef(null);

    const isDrawingCropRef = useRef(false);
    const cropStartRef = useRef({ x: 0, y: 0 });

    // =====================================================
    // COORDENADAS DO CORTE
    // =====================================================
    const obterCoordenadasCorte = () => {
        const canvas = fabricCanvasRef.current;
        const retangulo = cropRectRef.current;

        if (!canvas || !retangulo) return null;

        const larguraCanvas = canvas.width;
        const alturaCanvas = canvas.height;

        const x = retangulo.left;
        const y = retangulo.top;

        const largura = retangulo.width * (retangulo.scaleX || 1);
        const altura = retangulo.height * (retangulo.scaleY || 1);

        return {
            xPercent: (x / larguraCanvas) * 100,
            yPercent: (y / alturaCanvas) * 100,
            widthPercent: (largura / larguraCanvas) * 100,
            heightPercent: (altura / alturaCanvas) * 100,
        };
    };

    // =====================================================
    // LIMPAR CORTE
    // =====================================================
    const limparCorte = () => {

        if (fabricCanvasRef.current) {
            const canvas = fabricCanvasRef.current;

            // Remove o retângulo do corte.
            if (cropRectRef.current) {
                canvas.remove(cropRectRef.current);
                cropRectRef.current = null;
            }

            // Remove a máscara/overlay, se existir.
            if (cropOverlayRef.current) {
                canvas.remove(cropOverlayRef.current);
                cropOverlayRef.current = null;
            }

            setCorteAtivo(false);
            corteAtivoRef.current = false;

            canvas.defaultCursor = 'default';
            canvas.renderAll();
        }

        setCropArea(null);

        // Remove o corte da configuração global da página.
        if (paginaEmEdicaoTotal) {
            updatePageConfig(
                paginaEmEdicaoTotal.pageNumber,
                'corte',
                null
            );
        }
    };


    // =====================================================
    // SALVAR EDIÇÃO DA PÁGINA ATUAL
    // =====================================================
    const salvarEdicaoPaginaAtual = () => {

        const canvas = fabricCanvasRef.current;

        if (!canvas || !paginaEmEdicaoTotal) return;

        // Filtra apenas os textos modificados no modo híbrido.
        const textosModificados = textosHtmlTeste.filter(
            (itemHtml) =>
                itemHtml.texto.trim() !== itemHtml.textoOriginal.trim()
        );

        setTextosHtmlTeste([]);
        setModoHibridoTeste(false);

        // Adiciona os textos modificados ao Fabric.
        textosModificados.forEach((itemHtml) => {

            const fatorLarguraLetra = itemHtml.fontSize * 0.6;

            const larguraEstimadaNovoTexto =
                itemHtml.texto.length * fatorLarguraLetra;

            const larguraDinamica = Math.max(
                itemHtml.width,
                larguraEstimadaNovoTexto,
                150
            );

            const textoFabric = new fabric.Textbox(itemHtml.texto, {
                left: itemHtml.left - 3,

                top: itemHtml.top + (itemHtml.fontSize * 0.1),

                width: larguraDinamica,

                fontSize: itemHtml.fontSize,
                fontFamily: itemHtml.fontFamily,

                fill: '#000000',
                textBackgroundColor: '#ffffff',

                borderColor: '#6366f1',
                cornerColor: '#6366f1',
                cornerSize: 8,

                transparentCorners: false,
                selectable: true,
                evented: true,

                originX: 'left',
                originY: 'top',

                padding: 0,
                splitByGrapheme: false,
            });

            textoFabric.originalBounds = {
                left: itemHtml.left,
                top: itemHtml.top,
                width: itemHtml.width,
                height: itemHtml.height,
            };

            canvas.add(textoFabric);
        });

        // Exporta os objetos e suas propriedades personalizadas.       
        const jsonDados = serializarEdicoesFabric(canvas, [
            'stroke',
            'strokeWidth',
            'color',
            'width',
            'selectable',
            'evented',
            'textBackgroundColor',
            'originalBounds',
        ]);

        // Salva somente a página atual.
        setEdicoesFabricPaginas((prev) => ({
            ...prev,
            [paginaEmEdicaoTotal.pageNumber]: JSON.stringify(jsonDados),
        }));

        setAlteracoesPendentes(true);

        setPaginaEmEdicaoTotal(null);

        setBorrachaAtiva(false);

        setTextosHtmlTeste([]);
        setModoHibridoTeste(false);
    };

    // =====================================================
    // SERIALIZAR EDIÇÕES DO FABRIC
    // =====================================================
    const serializarEdicoesFabric = (canvas, propriedades = []) => {

        // Exporta os objetos e suas propriedades personalizadas.
        const jsonDados = canvas.toJSON(propriedades);

        // Remove a imagem de fundo do PDF.
        // O backend já utiliza o PDF original como fundo.
        delete jsonDados.backgroundImage;

        return jsonDados;
    };

    // =====================================================
    // APLICAR EDIÇÃO A TODAS AS PÁGINAS
    // =====================================================
    const aplicarEdicaoATodasAsPaginas = () => {

        const canvas = fabricCanvasRef.current;

        if (!canvas || !paginaEmEdicaoTotal) return;

        const dadosCorte = obterCoordenadasCorte();

        const jsonDados = serializarEdicoesFabric(canvas, [
            'stroke',
            'strokeWidth',
            'color',
            'width',
            'selectable',
            'evented',
        ]);

        const jsonString = JSON.stringify(jsonDados);

        const novasEdicoes = {};

        pagesConfig.forEach((config) => {
            novasEdicoes[config.page] = jsonString;
        });

        setEdicoesFabricPaginas(novasEdicoes);

        // Replica o corte para todas as páginas, se existir.
        if (dadosCorte) {
            setPagesConfig((prev) =>
                prev.map((page) => ({
                    ...page,
                    corte: dadosCorte,
                }))
            );
        }

        setAlteracoesPendentes(true);

        setPaginaEmEdicaoTotal(null);

        setBorrachaAtiva(false);

        setTextosHtmlTeste([]);
        setModoHibridoTeste(false);
    };

    // =====================================================
    // ADICIONAR TEXTO
    // =====================================================

    const adicionarTextoFabric = () => {

        const canvas = fabricCanvasRef.current;

        if (!canvas) return;

        const texto = new fabric.Textbox(
            'Clique duas vezes para editar',
            {
                left: 150,
                top: 10,
                width: 300,

                fontSize: 20,
                fontFamily: 'Arial',

                fill: '#000000',

                borderColor: '#6366f1',
                cornerColor: '#6366f1',
                cornerSize: 8,

                transparentCorners: false,
            }
        );

        canvas.add(texto);

        canvas.setActiveObject(texto);

        canvas.renderAll();
    };

    // =====================================================
    // APAGAR OBJETO SELECIONADO
    // =====================================================

    const apagarObjetoSelecionado = () => {

        if (!fabricCanvasRef.current) return;

        const canvas = fabricCanvasRef.current;

        // Desliga a borracha.
        if (borrachaAtiva) {
            canvas.isDrawingMode = false;
            setBorrachaAtiva(false);
        }

        const objetoAtivo = canvas.getActiveObject();

        if (!objetoAtivo) return;

        // Verifica se o objeto selecionado é o corte.
        if (cropRectRef.current && objetoAtivo === cropRectRef.current) {

            limparCorte();

        } else {

            canvas.remove(objetoAtivo);

            // Trata seleção múltipla.
            if (objetoAtivo.type === 'activeSelection') {
                objetoAtivo.forEachObject((obj) => {
                    canvas.remove(obj);
                });
            }
        }

        canvas.discardActiveObject();

        canvas.requestRenderAll();
    };

    // =====================================================
    // BORRACHA SIMULADA
    // =====================================================

    const alternarBorrachaSimulada = () => {

        if (!fabricCanvasRef.current) return;

        const canvas = fabricCanvasRef.current;

        const novoEstado = !borrachaAtiva;

        setBorrachaAtiva(novoEstado);

        if (novoEstado) {

            canvas.isDrawingMode = true;

            const pincel = new fabric.PencilBrush(canvas);

            pincel.color = '#FFFFFF';
            pincel.width = tamanhoBorracha;

            pincel.strokeLineCap = 'round';
            pincel.strokeLineJoin = 'round';

            canvas.freeDrawingBrush = pincel;

            atualizarCursorBorracha(tamanhoBorracha);

            console.log('Modo borracha simulada (Whitewash) ativado.');

        } else {

            canvas.isDrawingMode = false;

            restaurarCursorPadrao();

            console.log('Modo borracha desativado.');
        }
    };

    // =====================================================
    // ALTERAR TAMANHO DA BORRACHA
    // =====================================================

    const alterarTamanhoBorracha = (quantidade) => {

        const novoTamanho = Math.max(
            2,
            tamanhoBorracha + quantidade
        );

        setTamanhoBorracha(novoTamanho);

        if (
            fabricCanvasRef.current &&
            fabricCanvasRef.current.isDrawingMode
        ) {

            if (fabricCanvasRef.current.freeDrawingBrush) {
                fabricCanvasRef.current.freeDrawingBrush.width = novoTamanho;
            }

            atualizarCursorBorracha(novoTamanho);
        }
    };

    // =====================================================
    // ATUALIZAR CURSOR DA BORRACHA
    // =====================================================

    const atualizarCursorBorracha = (tamanho) => {

        if (!fabricCanvasRef.current) return;

        const canvas = fabricCanvasRef.current;

        // Limita o cursor visual para evitar problemas do navegador.
        const tamanhoCursorVisual = Math.min(tamanho, 96);

        const cursorCanvas = document.createElement('canvas');

        const padding = 4;

        cursorCanvas.width = tamanhoCursorVisual + padding;
        cursorCanvas.height = tamanhoCursorVisual + padding;

        const ctx = cursorCanvas.getContext('2d');

        if (ctx) {

            const raio = tamanhoCursorVisual / 2;

            const centro = (tamanhoCursorVisual + padding) / 2;

            ctx.beginPath();

            ctx.arc(
                centro,
                centro,
                raio,
                0,
                2 * Math.PI
            );

            ctx.strokeStyle = 'red';
            ctx.lineWidth = 2;

            ctx.stroke();
        }

        const cursorUrl = cursorCanvas.toDataURL('image/png');

        const centroCursor = (tamanhoCursorVisual + padding) / 2;

        const estiloCursor =
            `url(${cursorUrl}) ${centroCursor} ${centroCursor}, crosshair`;

        canvas.defaultCursor = estiloCursor;
        canvas.hoverCursor = estiloCursor;
        canvas.moveCursor = estiloCursor;
        canvas.freeDrawingCursor = estiloCursor;

        if (canvas.upperCanvasEl) {
            canvas.upperCanvasEl.style.cursor = estiloCursor;
        }
    };

    // =====================================================
    // RESTAURAR CURSOR PADRÃO
    // =====================================================

    const restaurarCursorPadrao = () => {

        const canvas = fabricCanvasRef.current;

        if (!canvas) return;

        canvas.defaultCursor = 'default';
        canvas.hoverCursor = 'move';
        canvas.moveCursor = 'move';
        canvas.freeDrawingCursor = 'crosshair';

        if (canvas.upperCanvasEl) {
            canvas.upperCanvasEl.style.cursor = 'default';
        }

        canvas.requestRenderAll();
    };

    // =====================================================
    // ADICIONAR IMAGEM AO FABRIC
    // =====================================================

    const adicionarImagemFabric = (e) => {

        const arquivo = e.target.files[0];

        if (!arquivo || !fabricCanvasRef.current) return;

        const reader = new FileReader();

        reader.onload = (event) => {

            const imgNativa = new Image();

            imgNativa.onload = () => {

                const fabricImg = new fabric.FabricImage(imgNativa, {

                    left: 100,
                    top: 100,

                    // Redimensiona imagens grandes.
                    scaleX: imgNativa.width > 300
                        ? 300 / imgNativa.width
                        : 1,

                    scaleY: imgNativa.width > 300
                        ? 300 / imgNativa.width
                        : 1,
                });

                if (!fabricCanvasRef.current) return;

                fabricCanvasRef.current.add(fabricImg);

                fabricCanvasRef.current.setActiveObject(fabricImg);

                fabricCanvasRef.current.renderAll();
            };

            imgNativa.src = event.target.result;
        };

        reader.readAsDataURL(arquivo);

        // Permite selecionar novamente a mesma imagem.
        e.target.value = '';
    };

    // =====================================================
    // ALTERNAR MODO DE CORTE
    // =====================================================

    const alternarModoCorte = () => {

        if (!fabricCanvasRef.current) return;

        const canvas = fabricCanvasRef.current;

        const novoEstado = !corteAtivoRef.current;

        setCorteAtivo(novoEstado);

        corteAtivoRef.current = novoEstado;

        // Desliga a borracha ao ativar o corte.
        if (novoEstado && borrachaAtiva) {

            canvas.isDrawingMode = false;

            restaurarCursorPadrao();

            setBorrachaAtiva(false);
        }

        canvas.defaultCursor = novoEstado
            ? 'crosshair'
            : 'default';
    };

    // =====================================================
    // INICIALIZAÇÃO E CICLO DE VIDA DO FABRIC
    // =====================================================

    useEffect(() => {

        if (!paginaEmEdicaoTotal) {

            setEditorCanvasSize({
                width: 0,
                height: 0,
                scale: 1,
            });

            if (fabricCanvasRef.current) {

                console.log(
                    'Fechando modal: Destruindo instância do Fabric'
                );

                fabricCanvasRef.current.dispose();

                fabricCanvasRef.current = null;
            }

            return;
        }

        let ativo = true;

        let canvasInstancia = null;

        let resizeObserver = null;

        let atualizarDimensoesCanvas = null;

        const inicializarEditor = async () => {

            try {

                console.log('--- DEBUG START ---');

                // Carrega o PDF.
                const loadingTask = pdfjsLib.getDocument(
                    paginaEmEdicaoTotal.url
                );

                const pdf = await loadingTask.promise;

                if (!ativo) return;

                const page = await pdf.getPage(
                    paginaEmEdicaoTotal.pageNumber
                );

                const viewport = page.getViewport({
                    scale: 1.2,
                });

                // Canvas temporário para renderização do PDF.js.
                const tempCanvas = document.createElement('canvas');

                tempCanvas.width = viewport.width;
                tempCanvas.height = viewport.height;

                const context = tempCanvas.getContext('2d');

                await page.render({
                    canvasContext: context,
                    viewport: viewport,
                }).promise;

                if (!ativo) return;

                const pdfPageImgUrl = tempCanvas.toDataURL('image/png');

                const elementoCanvas = document.getElementById(
                    'fabric-lousa'
                );

                if (!elementoCanvas) return;

                // Inicializa o Fabric v7.
                canvasInstancia = new fabric.Canvas('fabric-lousa', {

                    width: viewport.width,
                    height: viewport.height,

                    enablePointerEvents: true,
                    allowTouchScrolling: false,
                });

                fabricCanvasRef.current = canvasInstancia;

                // =================================================
                // DIMENSIONAMENTO RESPONSIVO
                // =================================================

                atualizarDimensoesCanvas = () => {

                    const area = editorViewportRef.current;

                    if (!area || !canvasInstancia) return;

                    const larguraDisponivel = Math.max(
                        240,
                        area.clientWidth - 24
                    );

                    const escalaVisual = Math.min(
                        1,
                        larguraDisponivel / viewport.width
                    );

                    const larguraVisual = viewport.width * escalaVisual;

                    const alturaVisual = viewport.height * escalaVisual;

                    canvasInstancia.setDimensions(
                        {
                            width: larguraVisual,
                            height: alturaVisual,
                        },
                        {
                            cssOnly: true,
                        }
                    );

                    setEditorCanvasSize({
                        width: larguraVisual,
                        height: alturaVisual,
                        scale: escalaVisual,
                    });

                    if (canvasInstancia.upperCanvasEl) {
                        canvasInstancia.upperCanvasEl.style.touchAction = 'none';
                    }

                    canvasInstancia.calcOffset();

                    canvasInstancia.requestRenderAll();
                };

                atualizarDimensoesCanvas();

                // Observa alterações no tamanho da área.
                if (
                    window.ResizeObserver &&
                    editorViewportRef.current
                ) {

                    resizeObserver = new window.ResizeObserver(
                        atualizarDimensoesCanvas
                    );

                    resizeObserver.observe(editorViewportRef.current);

                } else {

                    window.addEventListener(
                        'resize',
                        atualizarDimensoesCanvas
                    );
                }

                // =================================================
                // EVENTO: INICIAR CORTE
                // =================================================

                canvasInstancia.on('mouse:down', (opt) => {

                    if (!corteAtivoRef.current) return;

                    if (opt.target === cropRectRef.current) return;

                    canvasInstancia.discardActiveObject();

                    canvasInstancia.selection = false;

                    isDrawingCropRef.current = true;

                    const pointer = {
                        x: opt.scenePoint.x,
                        y: opt.scenePoint.y,
                    };

                    cropStartRef.current = {
                        x: pointer.x,
                        y: pointer.y,
                    };

                    if (cropRectRef.current) {

                        canvasInstancia.remove(cropRectRef.current);

                        cropRectRef.current = null;
                    }

                    const rect = new fabric.Rect({

                        left: pointer.x,
                        top: pointer.y,

                        width: 0,
                        height: 0,

                        fill: 'rgba(59,130,246,0.15)',

                        stroke: '#2563eb',
                        strokeWidth: 2,
                        strokeDashArray: [6, 6],

                        selectable: false,
                        evented: false,

                        hasControls: false,
                        hasBorders: false,

                        originX: 'left',
                        originY: 'top',
                    });

                    canvasInstancia.add(rect);

                    cropRectRef.current = rect;

                    canvasInstancia.requestRenderAll();
                });

                // =================================================
                // EVENTO: MOVIMENTAR CORTE
                // =================================================

                canvasInstancia.on('mouse:move', (opt) => {

                    if (!isDrawingCropRef.current) return;

                    const pointer = opt.scenePoint;

                    const rect = cropRectRef.current;

                    if (!rect) return;

                    console.log(
                        'Inicial:',
                        cropStartRef.current,
                        'Atual:',
                        pointer
                    );

                    rect.set({

                        left: Math.min(
                            cropStartRef.current.x,
                            pointer.x
                        ),

                        top: Math.min(
                            cropStartRef.current.y,
                            pointer.y
                        ),

                        width: Math.abs(
                            pointer.x - cropStartRef.current.x
                        ),

                        height: Math.abs(
                            pointer.y - cropStartRef.current.y
                        ),
                    });

                    rect.setCoords();

                    canvasInstancia.requestRenderAll();
                });

                // =================================================
                // EVENTO: FINALIZAR CORTE
                // =================================================

                canvasInstancia.on('mouse:up', () => {

                    if (!isDrawingCropRef.current) return;

                    isDrawingCropRef.current = false;

                    canvasInstancia.selection = true;

                    if (!cropRectRef.current) return;

                    cropRectRef.current.set({

                        selectable: true,
                        evented: true,

                        hasControls: true,
                        hasBorders: true,

                        lockRotation: true,
                    });

                    cropRectRef.current.setCoords();

                    canvasInstancia.setActiveObject(
                        cropRectRef.current
                    );

                    // Captura e salva as coordenadas do corte.
                    const dadosCorte = obterCoordenadasCorte();

                    if (dadosCorte && paginaEmEdicaoTotal) {

                        updatePageConfig(
                            paginaEmEdicaoTotal.pageNumber,
                            'corte',
                            dadosCorte
                        );
                    }

                    // Sai do modo de desenho.
                    corteAtivoRef.current = false;

                    setCorteAtivo(false);

                    canvasInstancia.defaultCursor = 'default';

                    canvasInstancia.requestRenderAll();
                });

                // =================================================
                // IMAGEM DE FUNDO DO PDF
                // =================================================

                const imgNativa = new Image();

                imgNativa.onload = async () => {

                    if (!ativo) return;

                    const fabricImg = new fabric.FabricImage(imgNativa, {

                        left: 0,
                        top: 0,

                        originX: 'left',
                        originY: 'top',
                    });

                    const edicaoExistente =
                        edicoesFabricPaginas[
                        paginaEmEdicaoTotal.pageNumber
                        ];

                    if (
                        edicaoExistente &&
                        edicaoExistente !== '{}'
                    ) {

                        try {

                            // Fabric v7: loadFromJSON retorna Promise.
                            const dadosJson = JSON.parse(edicaoExistente);

                            await canvasInstancia.loadFromJSON(dadosJson);

                            if (!ativo) return;

                            // Restaura a imagem de fundo após carregar o JSON.
                            canvasInstancia.backgroundImage = fabricImg;

                            console.log(
                                'Edições anteriores e fundo restaurados com sucesso.'
                            );

                        } catch (jsonErr) {

                            console.error(
                                'Erro ao processar JSON do banco:',
                                jsonErr
                            );

                            canvasInstancia.backgroundImage = fabricImg;
                        }

                    } else {

                        canvasInstancia.backgroundImage = fabricImg;
                    }

                    canvasInstancia.renderAll();

                    if (atualizarDimensoesCanvas) {
                        atualizarDimensoesCanvas();
                    }

                    canvasInstancia.calcOffset();
                };

                imgNativa.src = pdfPageImgUrl;

            } catch (error) {

                console.error(
                    'ERRO DETECTADO NO FLUXO DE EDITOR:',
                    error
                );
            }
        };

        // Pequeno atraso para garantir que o Canvas esteja montado no DOM.
        const timer = setTimeout(() => {
            inicializarEditor();
        }, 250);

        // =================================================
        // LIMPEZA DO CICLO DE VIDA
        // =================================================

        return () => {

            ativo = false;

            clearTimeout(timer);

            if (resizeObserver) {
                resizeObserver.disconnect();
            }

            if (atualizarDimensoesCanvas) {
                window.removeEventListener(
                    'resize',
                    atualizarDimensoesCanvas
                );
            }

            if (canvasInstancia) {

                canvasInstancia.clear();

                canvasInstancia.dispose();

                if (fabricCanvasRef.current === canvasInstancia) {
                    fabricCanvasRef.current = null;
                }
            }

            cropRectRef.current = null;
            cropOverlayRef.current = null;
            isDrawingCropRef.current = false;
        };

    }, [paginaEmEdicaoTotal]);

    // =====================================================
    // RETORNO DO HOOK
    // =====================================================

    return {

        // Referências
        fabricCanvasRef,
        editorViewportRef,

        // Canvas
        editorCanvasSize,

        // Borracha
        borrachaAtiva,
        tamanhoBorracha,

        // Corte
        corteAtivo,
        cropArea,

        cropRectRef,
        cropOverlayRef,

        // Funções de edição
        salvarEdicaoPaginaAtual,
        aplicarEdicaoATodasAsPaginas,

        adicionarTextoFabric,
        apagarObjetoSelecionado,

        adicionarImagemFabric,

        // Funções da borracha
        alternarBorrachaSimulada,
        alterarTamanhoBorracha,

        // Funções de corte
        alternarModoCorte,
        obterCoordenadasCorte,
        limparCorte,
    };
}
