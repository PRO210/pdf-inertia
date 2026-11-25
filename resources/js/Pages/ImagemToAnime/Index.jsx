import { useEffect, useState } from 'react';
import axios from 'axios';
import Swal from 'sweetalert2';
import AuthenticatedLayout from '@/Layouts/AuthenticatedLayout';
import { Head } from '@inertiajs/react';
import Footer from '@/Components/Footer';
import imageCompression from 'browser-image-compression';
import { wallet } from '@/Services/Carteira/index.js';
import { downloadCount } from '@/Services/DownloadsCount/index.js';
import { waitForReplicateResult } from '@/Services/ReplicateApi';


const CHAVE_SALVA = 'anime_previsao';
const CHAVE_HISTORICO = 'anime_historico';

// Salva o ID e os dados da última previsão.
const salvarUltimaPrevisao = (dados) => {
    try {
        const atual = JSON.parse(
            localStorage.getItem(CHAVE_SALVA) || '{}'
        );

        const previsao = {
            ...atual,
            ...dados,
        };

        // Não armazena a URL da imagem.
        delete previsao.output;

        localStorage.setItem(
            CHAVE_SALVA,
            JSON.stringify(previsao)
        );
    } catch (error) {
        console.error('Erro ao salvar previsão:', error);
    }
};

// Normaliza o retorno do Replicate.
const normalizarOutput = (output) => {
    if (!output) return null;

    return Array.isArray(output)
        ? output[0] || null
        : output;
};

export default function TratamentoImagens() {
    const [image, setImage] = useState(null);
    const [imagePreview, setImagePreview] = useState(null);
    const [result, setResult] = useState(null);
    const [loading, setLoading] = useState(false);
    const [selectedModel, setSelectedModel] = useState('cartoonify');

    const [historicoImagens, setHistoricoImagens] = useState(() => {
        try {
            return JSON.parse(
                localStorage.getItem(CHAVE_HISTORICO) || '[]'
            );
        } catch {
            return [];
        }
    });

    // Os preços são apresentados no frontend, mas devem ser validados no backend.
    const MODELS = {
        cartoonify: {
            id: 'cartoonify',
            name: 'Cartoon automático',
            description: 'Transformação automática, com estilo cartoon e sem necessidade de instruções adicionais.',
            price: 0.35,
            fileName: 'flux-kontext-cartoonify',
            buttonText: 'Gerar Cartoon',
        },
        'anime-realista': {
            id: 'anime-realista',
            name: 'Anime realista',
            description: 'Ilustração com estética de anime japonês, buscando preservar os traços e a identidade da foto.',
            price: 0.35,
            fileName: 'flux-kontext-anime-realista',
            buttonText: 'Gerar Anime Realista',
        },
    };

    const modelAtual = MODELS[selectedModel];

    const formatPrice = (price) => price.toLocaleString('pt-BR', {
        style: 'currency',
        currency: 'BRL',
    });

    const recuperarPrevisaoPendente = async () => {
        const salvo = localStorage.getItem(CHAVE_SALVA);

        if (!salvo) return;

        let previsao;

        try {
            previsao = JSON.parse(salvo);
        } catch (error) {
            console.error('Erro ao ler previsão salva:', error);
            return;
        }

        const pendingId = previsao.replicate_id;

        if (!pendingId) return;

        // Restaura o modelo utilizado na geração.
        if (MODELS[previsao.model_id]) {
            setSelectedModel(previsao.model_id);
        }

        setLoading(true);

        try {
            // Consulta o status da previsão no Laravel.
            const { data } = await axios.get(`/imagens/replicate-status/${pendingId}`);

            let url = null;

            if (data.status === 'succeeded') {
                url = normalizarOutput(data.output || data.output_base64_or_url);

            } else if (
                ['starting', 'processing', 'queued'].includes(data.status)
            ) {
                // Continua aguardando se ainda estiver processando.
                url = await waitForReplicateResult(pendingId);
                url = normalizarOutput(url);
            }

            if (url) {
                // setResult(url);

                // Imagem recuperada vai para o histórico, não para o resultado atual.
                adicionarAoHistorico(
                    url,
                    previsao.model_id,
                    pendingId
                );

                salvarUltimaPrevisao({
                    replicate_id: pendingId,
                    model_id: previsao.model_id,
                    status: 'succeeded',
                });

                return;
            }

            if (['failed', 'canceled'].includes(data.status)) {
                salvarUltimaPrevisao({
                    status: data.status,
                });

                Swal.fire({
                    icon: 'warning',
                    title: 'Imagem indisponível',
                    text: 'A geração da imagem não foi concluída.',
                });
            }

        } catch (error) {
            console.error(
                'Erro ao recuperar imagem:',
                error.response?.data || error
            );
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        recuperarPrevisaoPendente();
    }, []);

    // Adiciona uma imagem ao histórico e mantém as últimas 20.
    const adicionarAoHistorico = (url, modelId, replicateId = null) => {
        if (!url) return;

        setHistoricoImagens((atual) => {
            // Evita duplicar a mesma previsão.
            if (replicateId && atual.some(item => item.replicate_id === replicateId)) {
                return atual;
            }

            const novoHistorico = [
                {
                    id: replicateId || `${Date.now()}`,
                    replicate_id: replicateId,
                    model_id: modelId,
                    output: url,
                    created_at: new Date().toISOString(),
                },
                ...atual,
            ].slice(0, 20);

            localStorage.setItem(
                CHAVE_HISTORICO,
                JSON.stringify(novoHistorico)
            );

            return novoHistorico;
        });
    };


    const handleUpload = (e) => {
        const file = e.target.files?.[0];

        if (!file) return;

        if (!file.type.startsWith('image/')) {
            Swal.fire({
                icon: 'warning',
                title: 'Arquivo inválido',
                text: 'Selecione um arquivo de imagem.',
            });
            return;
        }

        setImage(file);
        setImagePreview(URL.createObjectURL(file));
        setResult(null);
    };

    /**
     * Redimensiona e comprime a imagem antes de enviá-la à Replicate.
     * Retorna a imagem no formato Data URL (Base64 com prefixo).
     */
    async function downsizeParaReplicate(file) {
        const MAX_PIXELS = 2096704;
        const img = new Image();
        const tempUrl = URL.createObjectURL(file);

        try {
            await new Promise((resolve, reject) => {
                img.onload = resolve;
                img.onerror = () => reject(new Error('Não foi possível abrir a imagem selecionada.'));
                img.src = tempUrl;
            });

            const originalPixels = img.naturalWidth * img.naturalHeight;
            let targetMaxWidthOrHeight = Math.max(img.naturalWidth, img.naturalHeight);

            if (originalPixels > MAX_PIXELS) {
                const reductionFactor = Math.sqrt(originalPixels / MAX_PIXELS);
                targetMaxWidthOrHeight = Math.floor(targetMaxWidthOrHeight / reductionFactor);
                console.log(`⚠️ Redimensionando para: ${targetMaxWidthOrHeight}px (maior lado)`);
            }

            const options = {
                maxWidthOrHeight: targetMaxWidthOrHeight,
                useWebWorker: true,
                maxSizeMB: 2,
                initialQuality: 1.0,
                fileType: 'image/jpeg',
            };

            const compressedBlob = await imageCompression(file, options);
            return await imageCompression.getDataUrlFromFile(compressedBlob);
        } catch (error) {
            console.error('Erro na preparação da imagem:', error);
            throw new Error(error.message || 'Falha ao preparar imagem.');
        } finally {
            URL.revokeObjectURL(tempUrl);
        }
    }

    const processImage = async () => {
        if (!image) {
            return Swal.fire({
                icon: 'warning',
                title: 'Atenção!',
                text: 'Selecione uma imagem primeiro.',
            });
        }

        const confirmacao = await Swal.fire({
            title: `Gerar ${modelAtual.name.toLowerCase()}?`,
            html: `
                <div style="text-align:left; font-size:14px; line-height:1.6;">
                    <div style="background:#f3f4f6; border-radius:8px; padding:14px; margin-bottom:14px; text-align:center;">
                        <div style="color:#6b7280; font-size:12px;">VALOR POR IMAGEM</div>
                        <div style="font-size:25px; font-weight:700; color:#4f46e5;">${formatPrice(modelAtual.price)}</div>
                    </div>
                    <p>O processamento é realizado pela plataforma externa Replicate e depende da disponibilidade desse serviço.</p>
                    <p style="margin-top:10px;">Podem ocorrer falhas ou interrupções. Se houver falha depois da cobrança, o crédito poderá não ser reembolsado automaticamente.</p>
                    <p style="margin-top:12px; color:#6b7280; font-size:12px;">Ao continuar, você confirma que está ciente do valor e dessas condições.</p>
                </div>
            `,
            icon: 'info',
            showCancelButton: true,
            confirmButtonText: 'Confirmar e gerar',
            cancelButtonText: 'Cancelar',
            confirmButtonColor: '#4f46e5',
            reverseButtons: true,
        });

        if (!confirmacao.isConfirmed) return;

        setLoading(true);
        setResult(null);

        try {
            // 1. Prepara a imagem antes de descontar os créditos.
            console.log('⏳ Preparando imagem...');
            const base64Image = await downsizeParaReplicate(image);

            // 2. Realiza a cobrança conforme o modelo selecionado.
            const usarCarteira = await wallet({
                preco: modelAtual.price,
                fileName: modelAtual.fileName,
            });

            if (!usarCarteira.success) return;

            console.log('💰 Saldo atualizado:', usarCarteira.new_balance);

            // 3. Mantém a rota atual e informa ao backend qual modelo utilizar.
            const endpoint = '/imagens/imagem-to-anime';
            const res = await axios.post(endpoint, {
                image: base64Image,
                model_id: modelAtual.id,
            }, {
                headers: { 'Content-Type': 'application/json' },
            });

            // const outputUrl = res.data?.output_base64_or_url || null;

            // if (!outputUrl || typeof outputUrl !== 'string') {
            //     throw new Error('O backend não retornou a imagem processada.');
            // }

            // // 4. Exibe o resultado.
            // setResult(outputUrl);
            // Captura o ID retornado pelo Replicate.
            const replicateId = res.data?.replicate_id;

            let outputUrl = normalizarOutput(
                res.data?.output_base64_or_url
            );

            // Se recebeu um ID, salva imediatamente para permitir recuperação.
            if (replicateId) {
                salvarUltimaPrevisao({
                    replicate_id: replicateId,
                    model_id: modelAtual.id,
                    status: 'processing',
                });

                // Se o resultado ainda não veio, aguarda o processamento.
                if (!outputUrl) {
                    outputUrl = normalizarOutput(
                        await waitForReplicateResult(replicateId)
                    );
                }

                if (outputUrl) {
                    salvarUltimaPrevisao({
                        replicate_id: replicateId,
                        model_id: modelAtual.id,
                        status: 'succeeded',
                    });
                }
            }

            if (!outputUrl || typeof outputUrl !== 'string') {
                throw new Error('O backend não retornou a imagem processada.');
            }

            // Exibe o resultado.
            setResult(outputUrl);

            // Registra a nova imagem no histórico.
            adicionarAoHistorico(outputUrl, modelAtual.id, replicateId);

            // Registra o uso da ferramenta.
            try {
                await axios.post(route('user.downloads.store'), {
                    file_name: selectedModel === 'cartoonify'
                        ? 'generated-cartoon-image'
                        : 'generated-realistic-anime-image',
                });
            } catch (error) {
                console.error('Erro ao registrar uso:', error);
            }

            Swal.fire({
                icon: 'success',
                title: 'Imagem pronta!',
                text: 'Sua imagem foi gerada com sucesso.',
                timer: 2000,
                showConfirmButton: false,
            });
        } catch (err) {
            console.error('Erro ao processar imagem:', err);

            Swal.fire({
                icon: 'error',
                title: 'Falha no processamento',
                text: err.response?.data?.error || err.message || 'Falha na comunicação com o servidor.',
            });
        } finally {
            setLoading(false);
        }
    };

    const handleDownload = async (url, modelId) => {
        if (!url) return;

        try {
            const response = await fetch(url);

            if (!response.ok) {
                throw new Error('Não foi possível acessar a imagem gerada.');
            }

            const blob = await response.blob();
            const objectUrl = URL.createObjectURL(blob);
            const link = document.createElement('a');

            link.href = objectUrl;
            link.download = `${modelId}_${Date.now()}.png`;

            document.body.appendChild(link);
            link.click();
            document.body.removeChild(link);

            URL.revokeObjectURL(objectUrl);

            await downloadCount('anime-download-action');

        } catch (err) {
            console.error('Erro no download:', err);

            Swal.fire({
                icon: 'error',
                title: 'Erro no download',
                text: 'Não foi possível baixar a imagem.',
            });
        }
    };

    return (
        <AuthenticatedLayout>
            <Head title="Foto para Anime" />

            <div className="max-w-6xl mx-auto p-6 bg-gray-50 min-h-screen">
                <h3 className="text-gray-700 font-bold mb-2 text-center text-2xl">
                    Transforme sua foto com inteligência artificial 🎨
                </h3>
                <p className="text-center text-gray-500 mb-6">
                    Escolha o estilo que deseja aplicar à sua imagem.
                </p>

                {/* Seleção do estilo e preço */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-5 mb-8">
                    {Object.values(MODELS).map((model) => {
                        const isSelected = selectedModel === model.id;

                        return (
                            <button key={model.id} type="button"
                                onClick={() => {
                                    setSelectedModel(model.id);
                                    setResult(null);
                                }}
                                disabled={loading}
                                className={`text-left p-5 rounded-xl border-2 transition-all bg-white shadow-sm ${isSelected
                                    ? 'border-indigo-600 ring-2 ring-indigo-100'
                                    : 'border-gray-200 hover:border-indigo-300'
                                    } ${loading ? 'opacity-60 cursor-not-allowed' : ''}`}
                            >
                                <div className="flex items-start justify-between gap-3">
                                    <div>
                                        <h4 className="font-bold text-lg text-gray-800">{model.name}</h4>
                                        <p className=" text-gray-600 mt-2">{model.description}</p>
                                    </div>
                                    <span className={`text-xs font-semibold px-2 py-1 rounded-full whitespace-nowrap ${isSelected ? 'bg-indigo-100 text-indigo-700' : 'bg-gray-100 text-gray-600'
                                        }`}>
                                        {isSelected ? 'Selecionado' : 'Selecionar'}
                                    </span>
                                </div>
                                <div className="mt-4 pt-3 border-t border-gray-100 flex items-center justify-between">
                                    <span className="text-sm text-gray-500">Por imagem</span>
                                    <span className="text-xl font-bold text-indigo-700">{formatPrice(model.price)}</span>
                                </div>
                            </button>
                        );
                    })}
                </div>

                {/* Aviso sobre o serviço externo */}
                <div className="mb-6 rounded-lg border border-gray-200 bg-white p-4">
                    <div className="flex items-start gap-3">
                        <span className="text-lg" aria-hidden="true">ⓘ</span>
                        <div className=" text-gray-600">
                            <p>
                                A geração é realizada pela plataforma externa Replicate. A disponibilidade e o resultado dependem desse serviço.
                            </p>
                            <p className="mt-1">
                                Em caso de falha após a cobrança, o crédito poderá não ser reembolsado automaticamente. O valor é informado e confirmado antes de cada processamento.
                            </p>
                        </div>
                    </div>
                </div>

                {/* Exemplos existentes */}
                <div className="bg-white p-6 rounded-xl shadow-lg border border-gray-200 space-y-5">
                    <h3 className="text-xl font-bold text-gray-800 text-center">Exemplo de transformação</h3>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                        <div className="text-center bg-gray-100 p-4 rounded-lg shadow-inner flex flex-col items-center">
                            <p className="font-semibold mb-3 text-gray-700">Original</p>
                            <img
                                src="/imagens/modelo-imagem-to-anime.png"
                                alt="Foto original de exemplo"
                                className="w-full h-auto rounded-lg shadow-md border border-gray-300 mx-auto py-4"
                                style={{ maxHeight: '500px', objectFit: 'contain' }}
                            />
                        </div>
                        <div className="text-center bg-gray-100 p-4 rounded-lg shadow-inner flex flex-col items-center">
                            <p className="font-semibold mb-3 text-gray-700">Resultado ilustrado</p>
                            <img
                                src="/imagens/resultado-imagem-to-anime.png"
                                alt="Resultado ilustrado de exemplo"
                                className="w-full h-auto rounded-lg shadow-md border border-gray-300 mx-auto py-4"
                                style={{ maxHeight: '500px', objectFit: 'contain' }}
                            />
                        </div>
                    </div>
                </div>

                {/* Upload */}
                <div className="mt-6 bg-white p-6 rounded-xl shadow-lg border border-gray-200 space-y-5">
                    <label className="block text-lg font-bold text-gray-700" htmlFor="image-upload">
                        Carregar foto
                    </label>
                    <input id="image-upload" type="file" accept="image/*" onChange={handleUpload} disabled={loading}
                        className="block w-full text-sm text-gray-500 file:mr-4 file:py-2 file:px-4 file:rounded-full file:border-0 file:text-sm file:font-semibold file:bg-indigo-50 file:text-indigo-700 hover:file:bg-indigo-100 cursor-pointer"
                    />
                </div>

                {/* Processamento */}
                <div className="mt-6">
                    <button onClick={processImage} disabled={loading || !image}
                        className={`w-full sm:w-auto px-8 py-3 rounded-lg font-bold text-white shadow-md transition-all ${loading || !image
                            ? 'bg-gray-400 cursor-not-allowed'
                            : 'bg-blue-600 hover:bg-blue-700'
                            }`}
                    >
                        {loading
                            ? '🎨 Processando imagem...'
                            : `✨ ${modelAtual.buttonText} — ${formatPrice(modelAtual.price)}`}
                    </button>
                </div>

                {/* Visualização */}
                {(imagePreview || result) && (
                    <div className="mt-8 bg-white p-6 rounded-xl shadow-lg border border-gray-200">
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-8">

                            {imagePreview && (
                                <div className="flex flex-col items-center">
                                    <p className="font-semibold mb-3 text-gray-700">Original</p>
                                    <div className="p-2 bg-gray-100 rounded-lg shadow-inner w-full flex justify-center">
                                        <img
                                            src={imagePreview}
                                            alt="Imagem original selecionada"
                                            className="rounded max-h-[500px] object-contain"
                                        />
                                    </div>
                                </div>
                            )}

                            <div className="flex flex-col items-center relative">
                                <p className="font-semibold mb-3 text-green-700">
                                    {result ? `Resultado: ${modelAtual.name}` : 'Aguardando processamento'}
                                </p>
                                <div className={`p-2 rounded-lg w-full flex justify-center min-h-[300px] items-center ${result
                                    ? 'bg-green-50 border-2 border-green-200'
                                    : 'bg-gray-100 border-dashed border-2 border-gray-300'
                                    }`}>
                                    {result ? (
                                        <div className="relative group w-full flex justify-center">
                                            <img
                                                src={result}
                                                alt="Imagem gerada"
                                                className="rounded shadow-lg max-h-[500px] object-contain"
                                            />
                                            <button
                                                // onClick={handleDownload}
                                                onClick={() => handleDownload(result, selectedModel)}
                                                className="absolute bottom-4 right-4 bg-blue-600 text-white p-3 rounded-full shadow-lg hover:bg-blue-700 transition-transform transform hover:scale-110"
                                                title="Baixar imagem"
                                                aria-label="Baixar imagem"
                                            >
                                                <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4" />
                                                </svg>
                                            </button>
                                        </div>
                                    ) : (
                                        <div className="text-gray-400 flex flex-col items-center">
                                            <span>{loading ? 'Processando...' : 'O resultado aparecerá aqui'}</span>
                                        </div>
                                    )}
                                </div>
                            </div>
                        </div>
                    </div>
                )}
            </div>


            {/* Histórico de imagens */}
            {historicoImagens.length > 0 && (
                <div className="mt-8 bg-white p-6 rounded-xl shadow-lg border border-gray-200">
                    <div className="flex items-center justify-between mb-5">
                        <div>
                            <h3 className="text-xl font-bold text-gray-800">
                                Histórico de imagens
                            </h3>
                            <p className="text-sm text-gray-500">
                                Imagens geradas anteriormente.
                            </p>
                        </div>

                        <span className="text-sm text-gray-500">
                            {historicoImagens.length} imagens
                        </span>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
                        {historicoImagens.map((item) => (
                            <div
                                key={item.id}
                                className="border border-gray-200 rounded-lg overflow-hidden bg-gray-50"
                            >
                                <div className="p-3">
                                    <p className="font-semibold text-gray-700">
                                        {MODELS[item.model_id]?.name || 'Imagem gerada'}
                                    </p>

                                    <p className="text-xs text-gray-500 mt-1">
                                        {new Date(item.created_at).toLocaleString('pt-BR')}
                                    </p>
                                </div>

                                <div className="bg-gray-100 p-3 flex justify-center">
                                    <img
                                        src={item.output}
                                        alt="Imagem do histórico"
                                        className="w-full h-64 object-contain rounded"
                                    />
                                </div>

                                <div className="p-3">
                                    <button
                                        type="button"
                                        onClick={() => handleDownload(
                                            item.output,
                                            item.model_id
                                        )}
                                        className="w-full bg-blue-600 hover:bg-blue-700 text-white font-semibold py-2 px-4 rounded-lg transition"
                                    >
                                        <span className="mr-2">⬇</span>
                                        Baixar imagem
                                    </button>
                                </div>
                            </div>
                        ))}
                    </div>
                </div>
            )}


            <Footer ano={2026} />
        </AuthenticatedLayout>
    );
}
