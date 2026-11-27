import { memo, useEffect, useRef, useState } from 'react'
import { PDFDocument, rgb, StandardFonts, PageSizes } from 'pdf-lib'
import { usePage } from '@inertiajs/react'
import AuthenticatedLayout from '@/Layouts/AuthenticatedLayout'
import { Head } from '@inertiajs/react'
import { router } from '@inertiajs/react'
import axios from 'axios'
import * as pdfjsLib from 'pdfjs-dist'
import Footer from '@/Components/Footer'
import FullScreenSpinner from '@/Components/FullScreenSpinner'
import { useLocalStorage } from "../hooks/useLocalStorage";
import { useMensagens } from '@/Hooks/useMensagens'
import { useLimpezaDados } from '@/Hooks/useLimpezaDados'
import ResumoAtividade from '@/Components/PdfEditor/ResumoAtividade'
import PdfPageThumbnail from '@/Components/EditorPdf/PdfPageThumbnail'
import PdfHeaderConfig from '@/Components/EditorPdf/PdfHeaderConfig'
import Modal from '@/Components/Modal';
import PdfHistoryEditor from '@/Components/EditorPdf/PdfHistoryEditor'
import PdfActionsEditor from '@/Components/EditorPdf/PdfActionsEditor'
import { useDownloadPdf } from '@/Hooks/useDownloadPdf'
import Upload from '@/Components/svgs/Upload'
import * as fabric from 'fabric';
import { obterFontesPdf } from '@/Services/PdfFonteNomeService';
import { verificarTipoArquivo, processarImagem } from './Partials/utils';
import MontagemImagens from './Partials/MontagemImagens';
import { baixarPdfMontagem } from './Partials/GerarPdfService'

fabric.FabricObject.customProperties.push('originalBounds');

pdfjsLib.GlobalWorkerOptions.workerSrc = '/js/pdf.worker.min-iDqQPrd3.js';
// pdfjsLib.GlobalWorkerOptions.workerSrc = new URL(
//   'pdfjs-dist/build/pdf.worker.min.mjs',
//   import.meta.url
// ).toString();


export default function EditorPdf() {
  const { auth } = usePage().props;
  const user = auth.user;

  // console.log(auth.alertService);
  // console.log(auth.alertService.isBlocked);
  // console.log("Verificando isBlocked:", auth.alertService?.isBlocked);

  // Instancia o gerenciador de mensagens
  const { getMsgLocal, podeExibir, silenciar, confirmarComCheck, exibirAvisoCritico } = useMensagens();

  //Instancia o Contabilizador  de dowloads
  const { processarDownload } = useDownloadPdf();

  // Movi a lógica de limpeza para uma função separada para não repetir código
  const executarLimpeza = () => {
    setImagens([]);
    setPdfUrl(null);
    setAlteracoesPendentes(false);
  };

  const [pdfs, setPdfs] = useState([])

  const [pagesConfig, setPagesConfig] = useState([]);
  const [arquivosRaw, setArquivosRaw] = useState([]);
  const [pdfModificadoUrl, setPdfModificadoUrl] = useState(null);
  const [cabecalhoLayout, setCabecalhoLayout] = useState('sobreposto');
  const [layoutPaginas, setLayoutPaginas] = useState('1');

  //Trata as imagens 
  const [imagensPreview, setImagensPreview] = useState([]);
  const [configMontagem, setConfigMontagem] = useState(null);


  // NOVO: Estado para a Edição Livre com Fabric.js
  // Controla qual página está aberta no editor em tela cheia. Se null, o editor está fechado.
  const [paginaEmEdicaoTotal, setPaginaEmEdicaoTotal] = useState(null); // Ex: { pageNumber: 2, url: 'blob...' }
  // Um objeto onde a CHAVE é o número da página (ex: "2") e o VALOR é o JSON completo do Fabric.js para aquela página.
  // Usamos string JSON para facilitar o armazenamento e o envio para o backend.
  const [edicoesFabricPaginas, setEdicoesFabricPaginas] = useState({}); // Ex: { "1": "{}", "2": '{"objects":[...]}' }
  // NOVO: Referência para controlar o ciclo de vida do Canvas do Fabric.js
  const fabricCanvasRef = useRef(null);

  // Estado para controlar se a "borracha"
  const [borrachaAtiva, setBorrachaAtiva] = useState(false);
  const [tamanhoBorracha, setTamanhoBorracha] = useState(20);

  // 1. Estado para controlar quantas páginas exibir (começa com 15)
  const [visibleCount, setVisibleCount] = useState(15);
  // 2. Criamos uma lista cortada contendo apenas as páginas que devem aparecer no momento
  const visiblePagesConfig = pagesConfig.slice(0, visibleCount);

  // =========================
  // Ferramenta de Corte
  // =========================
  const [corteAtivo, setCorteAtivo] = useState(false);

  const corteAtivoRef = useRef(false);
  // Área selecionada da página
  const [cropArea, setCropArea] = useState(null);
  // Retângulo desenhado no Fabric
  const cropRectRef = useRef(null);

  // será usada na próxima etapa
  const cropOverlayRef = useRef(null);
  const isDrawingCropRef = useRef(false);
  const cropStartRef = useRef({ x: 0, y: 0 });


  const [showMobileList, setShowMobileList] = useState(false);
  const [totalPages, setTotalPages] = useState(0);

  const [pdfUrl, setPdfUrl] = useState(null)
  const [orientacao, setOrientacao] = useState('paisagem')
  const [alteracoesPendentes, setAlteracoesPendentes] = useState(false)
  const [erroPdf, setErroPdf] = useState(null)

  const [carregando, setCarregando] = useState(false)

  const [imagens, setImagens] = useState([]);
  const [repeatBorder, setBorder] = useState("none");


  const [cabecalhoAtivo, setCabecalhoAtivo] = useLocalStorage("cabecalhoAtivo", false);
  const [cabecalhoBorder, setCabecalhoBorder] = useLocalStorage("cabecalhoBorder", false);
  const [cabecalhoTexto, setCabecalhoTexto] = useLocalStorage("cabecalhoTexto", [
    "ESCOLA ",
    "PROFESSOR(A):",
    "ALUNO:______________________________________________",
    "TURMA:",
  ]);
  const [cabecalhoModo, setCabecalhoModo] = useState("ambas"); // 'ambas', 'impares', 'pares', 'nenhuma'
  const [cabecalhoTipo, setCabecalhoTipo] = useState("texto"); // texto | imagem | ambos

  const [cabecalhoImagem, setCabecalhoImagem] = useState(null);

  const [resumoTamanho, setResumoTamanho] = useState({
    imagem: null,
    imagemBorda: null,
    imagemCabecalho: null,
    imagemCompleta: null,
  });

  // Ativa o modo de visualização HTML experimental
  const [modoHibridoTeste, setModoHibridoTeste] = useState(false);
  // Guarda os textos extraídos para a camada HTML
  const [textosHtmlTeste, setTextosHtmlTeste] = useState([]);


  const resetarConfiguracoes = () => {
    setPdfUrl(null)
    setAmpliacao({ colunas: 2, linhas: 1 })
    setOrientacao('paisagem')
    setAlteracoesPendentes(false)
    setErroPdf(null)
    setZoom(1)
    setAspecto(false)
    setImagens([])
    setRepeatMode("all");
    setBorder("none");
    setCabecalhoAtivo(false);
    setCabecalhoTexto(["ESCOLA ", "PROFESSOR(A):", "ALUNO:__________________________________________________", "TURMA:"]);
    setCabecalhoModo("ambas");
    limparCorte();

  }


  // ETAPA 2: Executada localmente no navegador quando o usuário clica no botão de download
  const baixarArquivoGerado = async () => {
    if (!pdfModificadoUrl) return;

    // Dispara o hook, passando a URL e o tipo do download
    await processarDownload(pdfModificadoUrl, 'editor_pdf');
  };

  const { limparHistoricoPdfs, resetarConfiguracoesGeral } = useLimpezaDados();

  // Handler para o botão de limpar histórico (o que você criou agora pouco)
  const handleLimparTudo = () => {
    limparHistoricoPdfs(pdfs, setPdfs, setPdfUrl);
  };

  // Handler para o botão de resetar configurações (o que já existia)
  const handleResetConfig = () => {
    resetarConfiguracoesGeral(resetarConfiguracoes);
  };

  //
  //
  useEffect(() => {
    if (!pdfUrl) {
      setTotalPages(0);
      setPagesConfig([]);
      return;
    }

    const numPagesLoad = async () => {
      try {
        const loadingTask = pdfjsLib.getDocument(pdfUrl);
        const pdf = await loadingTask.promise;

        setTotalPages(pdf.numPages);

        // Inicializa o array com as configurações padrões para cada página
        const initialConfig = Array.from({ length: pdf.numPages }, (_, index) => ({
          page: index + 1,
          include: true,        // Vai para o modificado por padrão
          hasHeader: false,     // Sem cabeçalho por padrão
          headerType: "simple"  // Tipo padrão de cabeçalho
        }));

        setPagesConfig(initialConfig);
      } catch (error) {
        console.error("Erro ao obter total de páginas:", error);
      }
    };

    numPagesLoad();
  }, [pdfUrl]);

  // Função utilitária para atualizar a propriedade de uma página específica
  const updatePageConfig = (pageNumber, field, value) => {

    setPagesConfig(prev => {

      const novo =
        prev.map(item =>
          item.page === pageNumber
            ? {
              ...item,
              [field]: value
            }
            : item
        );

      return novo;
    });

    if (!alteracoesPendentes) {
      setAlteracoesPendentes(true);
    }
  };

 

  const limparPdfAtual = () => {

    // 1. Limpa os objetos do Fabric.js
    if (fabricCanvasRef.current) {
      fabricCanvasRef.current.clear(); // Remove todos os objetos da canvas
      Opcional: fabricCanvasRef.current.dispose(); // Use se for destruir o elemento canvas do DOM
    }

    // 2. Libera memória dos Blobs
    if (pdfUrl?.startsWith('blob:')) {
      URL.revokeObjectURL(pdfUrl);
    }

    if (pdfModificadoUrl?.startsWith('blob:')) {
      URL.revokeObjectURL(pdfModificadoUrl);
    }

    // 3. Reseta os estados do React
    setPdfUrl(null);
    setArquivosRaw([]);
    setPdfModificadoUrl(null);

    setPagesConfig([]);
    setTotalPages(0);

    setAlteracoesPendentes(false);

    limparCorte();

    // opcional
    setErroPdf(null);
  };


  const adicionarPdfAoPreview = async (novosArquivos) => {

    try {

      setCarregando(true);

      const pdfFinal = await PDFDocument.create();

      const todosArquivos = [
        ...arquivosRaw,
        ...Array.from(novosArquivos)
      ];


      for (const arquivo of todosArquivos) {

        const bytes = await arquivo.arrayBuffer();

        const pdf = await PDFDocument.load(bytes);

        const paginas = await pdfFinal.copyPages(
          pdf,
          pdf.getPageIndices()
        );

        paginas.forEach((p) =>
          pdfFinal.addPage(p)
        );
      }

      const bytesFinais = await pdfFinal.save();

      if (pdfUrl?.startsWith('blob:')) {
        URL.revokeObjectURL(pdfUrl);
      }

      const blob = new Blob([bytesFinais], { type: 'application/pdf' });

      const url = URL.createObjectURL(blob);

      setEdicoesFabricPaginas({}); // Limpa o JSON das edições salvas por página
      setPaginaEmEdicaoTotal(null); // Fecha a página em edição atual para forçar o unmount do Fabric
      setModoHibridoTeste(false);   // Desativa o modo híbrido se estiver ativo
      setTextosHtmlTeste([]);       // Limpa textos extraídos

      setPdfUrl(url);

      // guarda lista original
      setArquivosRaw(todosArquivos);

      setCabecalhoAtivo(false);

    } finally {
      setCarregando(false);
    }
  };

 


  return (
    <>
      <Head title="Editor de Arquivo de Imagem" />
      {/* <div class="xs:bg-blue-700  sm:bg-gray-900  md:bg-red-600  lg:bg-blue-600 h-6 mx-8"></div> */}

      <div className="container mx-auto px-4">

        <div className="flex flex-col lg:flex-row items-start gap-4 min-h-screen">
       
          {/* Coluna do Preview */}
          <div className="w-full flex flex-col justify-center items-center" id="preview">
            <div className="flex flex-col items-center justify-center gap-4 w-full " id="preview-column">

              <div className="w-full relative flex items-center justify-center py-1">

                {pdfUrl && (
                  <>
                    <button
                      title="Adicionar PDF" onClick={() => document.getElementById('pdf-add')?.click()}
                      className="absolute right-12 top-0 rounded-full p-2 px-2 bg-white text-green-500 shadow"
                    >
                      ➕
                    </button>

                    <input hidden id="pdf-add" type="file" accept="application/pdf" multiple
                      onChange={(e) => {
                        const files = [Array.from(e.target.files || [])].flat();

                        if (!files.length) return;
                        adicionarPdfAoPreview(files);

                        setAlteracoesPendentes(true);

                        //Permite selecionar o mesmo arquivo novamente limpando o input após a seleção
                        e.target.value = '';
                      }}
                    />

                    <button title="Remover PDF atual" onClick={limparPdfAtual}
                      className="absolute right-0 top-0  rounded-full p-2 px-2 shadow  transition-all bg-white  bg-opacity-80  hover:bg-opacity-100   text-red-500" >
                      ❌
                    </button>
                  </>
                )}

              </div>

              {/* Componente Preview / Input de Arquivo */}
              <div className="flex flex-col gap-2 w-full mt-4">
                {user && (
                  <>
                    {/* SE NÃO HOUVER PDF: Mostra o Input Centralizado (Estilo Canvas) */}
                    {!pdfUrl && (
                      <div className="w-full flex flex-col items-center justify-center">
                        <label
                          htmlFor="pdf-upload"
                          className="relative group w-full h-64 flex flex-col items-center justify-center text-center p-6 border-2 border-dashed border-gray-300 rounded-2xl bg-gray-50 hover:bg-gray-100 hover:border-indigo-500 cursor-pointer transition-colors"
                        >
                          {/* O conteúdo visual fica ao fundo */}
                          <Upload>
                            <p className="mb-2 text-sm md:text-xl text-gray-600">
                              <span className="font-semibold">Clique para fazer upload !</span>
                            </p>
                          </Upload>

                          {/* O input invisível cobre a label inteira */}
                          <input id="pdf-upload" type="file" accept="application/pdf,image/*" multiple
                            className="hidden"

                            onChange={(e) => {
                              const files = Array.from(e.target.files || []);

                              if (!files.length) return;

                              verificarTipoArquivo(files, {
                                adicionarPdfAoPreview,

                                processarImagem: async (file) => {
                                  try {
                                    const imagem = await processarImagem(file);

                                    setImagensPreview((prev) => [
                                      ...prev,
                                      imagem,
                                    ]);
                                  } catch (error) {
                                    console.error('Erro ao processar imagem:', error);

                                    setErroPdf(error.message);
                                  }
                                },

                                arquivoInvalido: (file) => {
                                  console.warn('Arquivo inválido:', file.name);

                                  setErroPdf(
                                    `O arquivo ${file.name} não é um PDF ou uma imagem válida.`
                                  );
                                },
                              });

                              e.target.value = '';
                            }}
                          />

                        </label>

                      </div>
                    )}
                  

                    {/* Preview das imagens carregadas */}
                    {imagensPreview.length > 0 && (
                      <div className="w-full max-h-[70vh] overflow-y-auto px-4 py-4 bg-gray-50 rounded-xl border border-gray-200 shadow-inner mt-4">

                        <div className="flex flex-col gap-4">

                          {/* Cabeçalho do preview */}
                          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-gray-200 pb-3">

                            <div>
                              <h3 className="text-sm font-semibold text-gray-700">
                                Imagens carregadas
                              </h3>

                              <p className="text-xs text-gray-500 mt-1">
                                {imagensPreview.length} imagem(ns) no preview
                              </p>
                            </div>

                            <div className="flex flex-wrap items-center gap-2">

                              {/* Adicionar mais imagens */}
                              <button
                                type="button"
                                title="Adicionar mais imagens"
                                onClick={() => document.getElementById('pdf-upload')?.click()}
                                className="inline-flex items-center gap-2 rounded-lg border border-purple-200
        bg-white px-3 py-2 text-xs font-medium text-purple-700
        shadow-sm transition hover:bg-purple-50 hover:border-purple-300"
                              >
                                <span className="text-base">➕</span>
                                Adicionar imagens
                              </button>

                              {/* Remover todas */}
                              <button
                                type="button"
                                onClick={() => {
                                  imagensPreview.forEach((imagem) => {
                                    URL.revokeObjectURL(imagem.url);
                                  });

                                  setImagensPreview([]);
                                }}
                                className="inline-flex items-center gap-2 rounded-lg border border-red-200
                bg-white px-3 py-2 text-xs font-medium text-red-600
                shadow-sm transition hover:bg-red-50 hover:border-red-300"
                              >
                                <span className="text-base">🗑️</span>
                                Remover todas
                              </button>

                            </div>
                          </div>

                          {/* Grid de imagens */}
                          <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-6">

                            {imagensPreview.map((imagem) => (
                              <div
                                key={imagem.id}
                                className="flex flex-col gap-3 p-3 bg-white rounded-xl border border-gray-200 shadow-sm"
                              >

                                {/* Área visual da imagem */}
                                <div className="relative flex items-center justify-center bg-gray-50 rounded-lg border border-gray-100 min-h-[220px] p-2">

                                  <img
                                    src={imagem.url}
                                    alt={imagem.nome}
                                    className="w-full h-auto rounded-md"
                                    style={{
                                      maxHeight: '350px',
                                      objectFit: 'contain',
                                    }}
                                  />

                                  {/* Botão remover */}
                                  <button
                                    type="button"
                                    title="Remover imagem"
                                    onClick={() => {
                                      URL.revokeObjectURL(imagem.url);

                                      setImagensPreview((prev) =>
                                        prev.filter(
                                          (item) => item.id !== imagem.id
                                        )
                                      );
                                    }}
                                    className="absolute top-2 right-2 rounded-full p-2 bg-white/90 text-red-500 shadow hover:bg-white transition-colors"
                                  >
                                    ❌
                                  </button>
                                </div>

                                {/* Informações da imagem */}
                                <div className="flex flex-col gap-1">

                                  <p
                                    className="text-sm font-medium text-gray-700 truncate"
                                    title={imagem.nome}
                                  >
                                    {imagem.nome}
                                  </p>

                                  <p className="text-xs text-gray-400">
                                    {imagem.largura} × {imagem.altura} px
                                  </p>

                                  <p className="text-xs text-gray-400">
                                    {(imagem.tamanho / 1024).toFixed(1)} KB
                                  </p>

                                </div>

                              </div>
                            ))}

                          </div>

                        </div>
                      </div>
                    )}

                    {/* Preview independente da montagem */}
                    {imagensPreview.length > 0 && (
                      <MontagemImagens
                        imagens={imagensPreview}
                        onChange={setConfigMontagem}
                      />
                    )}

                    {/* Botão para gerar o PDF da montagem */}
                    {configMontagem?.selecionadas?.length > 0 && (
                      <button
                        type="button"
                        onClick={async () => {
                          try {
                            await baixarPdfMontagem({
                              imagens: imagensPreview,
                              config: configMontagem,
                              margemMm: 5,
                            });
                          } catch (error) {
                            console.error('Erro ao gerar PDF:', error);
                            setErroPdf(error.message);
                          }
                        }}
                      >
                        Gerar PDF
                      </button>
                    )}


                    {/* CONDIÇÃO DE DOWNLOAD / PROCESSAMENTO */}
                    {pdfUrl && !auth.alertService.isBlocked && (
                      <div className="flex flex-col gap-2 w-full mt-2">

                        {/* BOTÃO 1: Aparece se NÃO foi processado AINDA ou se houver alterações pendentes */}
                        {(!pdfModificadoUrl || alteracoesPendentes) && (
                          <button
                            onClick={processarPdf} // Sua função que dispara o axios para o back
                            className="w-full py-3 bg-indigo-600 hover:bg-indigo-700 text-white font-bold rounded-lg shadow transition-colors"
                            disabled={carregando}
                          >
                            {carregando ? "Processando no Servidor..." : "Processar as mudanças no PDF"}
                          </button>
                        )}

                        {/* BOTÃO 2: Só aparece se já foi processado E não há nenhuma alteração nova pendente */}
                        {pdfModificadoUrl && !alteracoesPendentes && (
                          <div className="flex flex-col gap-2 w-full animate-fadeIn">
                            <button
                              onClick={baixarArquivoGerado} // Sua função local que baixa o blob do estado
                              className="w-full py-3 bg-emerald-600 hover:bg-emerald-700 text-white font-bold rounded-lg shadow transition-colors flex items-center justify-center gap-2"
                            >
                              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4" />
                              </svg>
                              Baixar o PDF Modificado
                            </button>

                            {/* Link auxiliar caso o usuário queira esconder o botão verde de download */}
                            <button
                              onClick={() => setPdfModificadoUrl(null)}
                              className="text-xs text-gray-500 hover:text-gray-700 underline text-center"
                            >
                              Limpar arquivo gerado
                            </button>
                          </div>
                        )}

                      </div>
                    )}

                    {carregando && <FullScreenSpinner />}
                  </>
                )}

                {/* BANNER DE BLOQUEIO */}
                {auth.alertService.isBlocked && (
                  <div className="bg-red-50 border-l-4 border-red-500 text-red-800 px-4 py-4 rounded shadow-sm mt-4 flex flex-col sm:flex-row items-center justify-between gap-4" role="alert">
                    <div className="flex items-center">
                      <svg className="w-6 h-6 text-red-500 mr-3" fill="currentColor" viewBox="0 0 20 20">
                        <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zM8.707 7.293a1 1 0 00-1.414 1.414L8.586 10l-1.293 1.293a1 1 0 101.414 1.414L10 11.414l1.293 1.293a1 1 0 001.414-1.414L11.414 10l1.293-1.293a1 1 0 00-1.414-1.414L10 8.586 8.707 7.293z" clipRule="evenodd" />
                      </svg>
                      <div>
                        <p className="font-bold">Limite Atingido</p>
                        <p className="text-sm opacity-90">{auth.alertService.message}</p>
                      </div>
                    </div>

                    <button onClick={() => router.visit(route('pdf.pagamentos'))}
                      className="w-full sm:w-auto bg-red-600 text-white font-bold px-6 py-2 rounded-lg hover:bg-red-700 transition-colors shadow-md"
                    >
                      Assinar Plano PRO
                    </button>
                  </div>
                )}

              </div>

            </div>
          </div>

        </div>

      </div >

      <Footer ano={2025} />
    </>
  )

  
}

/**
 * Aqui definimos o layout para o Inertia — o layout NÃO será desmontado entre navegações.
 * Repare que passamos o header (que era usado anteriormente) para o AuthenticatedLayout.
 */
EditorPdf.layout = page => (
  <AuthenticatedLayout
  // header={
  //     <h2 className="text-xl font-semibold leading-tight text-gray-800">
  //         Bem-vindo ao PDF Digital Fácil!
  //     </h2>
  // }
  >
    {page}
  </AuthenticatedLayout>
);