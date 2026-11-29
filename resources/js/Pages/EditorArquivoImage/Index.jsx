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

import { useDownloadImagens } from './Partials/useDownloadImagem';

import Upload from '@/Components/svgs/Upload'
import * as fabric from 'fabric';
import { verificarTipoArquivo, processarImagem } from './Partials/utils';
import MontagemImagens from './Partials/MontagemImagens';
import { baixarPdfMontagem } from './Partials/GerarPdfService'
import { gerarImagemUnida } from './Partials/GerarImagemService'


// pdfjsLib.GlobalWorkerOptions.workerSrc = '/js/pdf.worker.min-iDqQPrd3.js';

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
  const { processarDownload } = useDownloadImagens();

  // Movi a lógica de limpeza para uma função separada para não repetir código
  const executarLimpeza = () => {
    setImagens([]);
    setPdfUrl(null);
    setAlteracoesPendentes(false);
  };

  const [pdfs, setPdfs] = useState([])

  const [pagesConfig, setPagesConfig] = useState([]);
  const [arquivosRaw, setArquivosRaw] = useState([]);


  //Trata as imagens 
  const [imagensPreview, setImagensPreview] = useState([]);
  const [configMontagem, setConfigMontagem] = useState(null);


  const [showMobileList, setShowMobileList] = useState(false);
  const [totalPages, setTotalPages] = useState(0);

  const [pdfUrl, setPdfUrl] = useState(null)
  const [orientacao, setOrientacao] = useState('paisagem')
  const [alteracoesPendentes, setAlteracoesPendentes] = useState(false)
  const [erroPdf, setErroPdf] = useState(null)

  const [carregando, setCarregando] = useState(false)

  const [imagens, setImagens] = useState([]);
  const [repeatBorder, setBorder] = useState("none");


  const resetarConfiguracoes = () => {
    setPdfUrl(null)
    setAlteracoesPendentes(false)
    setErroPdf(null)
    setAspecto(false)
    setImagens([])
  }

  const podeUnirImagens =
    configMontagem &&
    configMontagem.escopo === 'uniao' &&
    configMontagem.selecionadas.length >= 2 &&
    imagensPreview.filter(imagem =>
      configMontagem.selecionadas.includes(imagem.id)
    ).length === configMontagem.selecionadas.length &&
    imagensPreview
      .filter(imagem => configMontagem.selecionadas.includes(imagem.id))
      .every(imagem => !!imagem.url);

  return (
    <>
      <Head title="Editor de Arquivo de Imagem" />
      {/* <div class="xs:bg-blue-700  sm:bg-gray-900  md:bg-red-600  lg:bg-blue-600 h-6 mx-8"></div> */}

      <div className="container mx-auto">
        <div className="flex flex-col lg:flex-row items-start gap-4 min-h-screen">

          {/* Coluna do Preview */}
          <div className="w-full flex flex-col justify-center items-center" id="preview">
            <div className="flex flex-col items-center justify-center gap-4 w-full " id="preview-column">

              {/* ÁREA PRINCIPAL DE IMAGENS */}
              <div className="flex flex-col gap-4 w-full mt-4">
                
                {user && (
                  <>
                    {/* INPUT PERMANENTE: não pode desaparecer após carregar imagens */}
                    <input id="image-upload" type="file" accept="image/*" multiple className="hidden"
                      onChange={async (e) => {
                        const files = Array.from(e.target.files || []);

                        if (!files.length) return;

                        for (const file of files) {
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
                        }

                        e.target.value = '';
                      }}
                    />

                    {/* UPLOAD INICIAL - Texto e exemplificação melhorados */}
                    {imagensPreview.length === 0 && (
                      <div className="w-full flex flex-col items-center justify-center">
                        <label htmlFor="image-upload"
                          className="relative group w-full h-64 flex flex-col items-center justify-center text-center p-6 border-2 border-dashed border-gray-300 rounded-2xl bg-gray-50 hover:bg-indigo-50 hover:border-indigo-400 cursor-pointer transition-all shadow-sm"
                        >
                          <Upload>
                            <div className="flex flex-col items-center justify-center space-y-2">
                              <span className="text-4xl">📁</span>
                              <p className="text-sm md:text-base font-semibold text-gray-700">
                                Clique aqui para selecionar suas imagens
                              </p>
                              <p className="text-xs text-gray-500">
                                Suporta PNG, JPG ou WEBP (Você pode selecionar várias de uma vez)
                              </p>
                            </div>
                          </Upload>
                        </label>
                      </div>
                    )}

                    {/* PREVIEW DAS IMAGENS */}
                    {imagensPreview.length > 0 && (
                      <>
                        <div className="w-full max-h-[70vh] overflow-y-auto px-4 py-4 bg-gray-50 rounded-xl border border-gray-200 shadow-inner">

                          <div className="flex flex-col gap-4">

                            {/* CABEÇALHO */}
                            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-gray-200 pb-3">

                              <div>
                                <h3 className="text-sm font-semibold text-gray-700">
                                  Imagens carregadas
                                </h3>

                                <p className="text-xs text-gray-500 mt-1">
                                  {imagensPreview.length} imagem(ns) carregada(s)
                                </p>
                              </div>

                              <div className="flex flex-wrap items-center gap-2">

                                {/* ADICIONAR IMAGENS */}
                                <button type="button" title="Adicionar mais imagens"
                                  onClick={() =>
                                    document.getElementById('image-upload')?.click()
                                  }
                                  className="inline-flex items-center gap-2 rounded-lg border border-purple-200 bg-white px-3 py-2 text-xs font-medium text-purple-700 shadow-sm transition hover:bg-purple-50 hover:border-purple-300"
                                >
                                  <span className="text-base">➕</span>
                                  Adicionar imagens
                                </button>

                                {/* REMOVER TODAS */}
                                <button type="button"
                                  onClick={() => {
                                    imagensPreview.forEach((imagem) => {
                                      URL.revokeObjectURL(imagem.url);
                                    });

                                    setImagensPreview([]);
                                    setConfigMontagem(null);
                                  }}
                                  className="inline-flex items-center gap-2 rounded-lg border border-red-200 bg-white px-3 py-2 text-xs font-medium text-red-600 shadow-sm transition hover:bg-red-50 hover:border-red-300"
                                >
                                  <span className="text-base">🗑️</span>
                                  Remover todas
                                </button>

                              </div>
                            </div>

                          </div>
                        </div>

                        {/* CONFIGURAÇÃO E PREVIEW DA MONTAGEM */}
                        <MontagemImagens imagens={imagensPreview} onChange={setConfigMontagem} />

                        {/* GERAR PDF: APENAS FORMATO DE SAÍDA */}
                        {configMontagem?.selecionadas?.length > 0 && (
                          <>
                            <div className='grid sm:grid-cols-2 gap-3'>

                              <button type="button" disabled={carregando}
                                onClick={async () => {
                                  try {
                                    setCarregando(true);

                                    await baixarPdfMontagem({
                                      imagens: imagensPreview,
                                      config: configMontagem,
                                      margemMm: 5,
                                    },
                                      processarDownload
                                    );

                                  } catch (error) {
                                    console.error('Erro ao gerar PDF:', error);
                                    setErroPdf(error.message);
                                  } finally {
                                    setCarregando(false);
                                  }
                                }}
                                className="w-full py-3 bg-indigo-600 hover:bg-indigo-700 text-white font-bold rounded-lg shadow transition-colors disabled:opacity-50"
                              >
                                Gerar e baixar PDF
                              </button>

                              <button type="button" disabled={!podeUnirImagens || carregando}

                                onClick={async () => {
                                  try {
                                    setCarregando(true);

                                    const imagemBlob = await gerarImagemUnida({
                                      imagens: imagensPreview,
                                      config: configMontagem,
                                      formato: 'image/png',
                                    });

                                    // Contabiliza e realiza o download da imagem unida.
                                    await processarDownload(
                                      imagemBlob,
                                      configMontagem.selecionadas.length,
                                      'imagem-unida',
                                      {
                                        mimeType: 'image/png',
                                        extensao: 'png',
                                      }
                                    );

                                  } catch (error) {
                                    console.error('Erro ao unir imagens:', error);
                                    setErroPdf(error.message);
                                  } finally {
                                    setCarregando(false);
                                  }
                                }}
                                className="w-full py-3 bg-purple-700 text-white font-bold rounded-lg"
                              >
                                Gerar imagem unida
                              </button>

                            </div>
                          </>


                        )}

                      </>
                    )}

                  </>
                )}

                {carregando && <FullScreenSpinner />}

              </div>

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