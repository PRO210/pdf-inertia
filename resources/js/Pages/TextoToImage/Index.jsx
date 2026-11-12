import { useEffect, useState } from 'react';
import axios from 'axios';
import Swal from 'sweetalert2';
import AuthenticatedLayout from '@/Layouts/AuthenticatedLayout';
import { Head } from '@inertiajs/react';
import Footer from '@/Components/Footer';
import { wallet } from './Partials/usarCarteira';

import usePendingReplicate from '@/Hooks/usePendingReplicate';
import { waitForReplicateResult } from '@/Services/ReplicateApi';
import { executarDownloadComLog } from '@/Services/DownloadService';

const MODELS = {
  FLUX3_GERAR: 'flux3-gerar-card',
  FLUX3_EDITAR: 'flux3-editar-foto',
  FLUX3_COMBINAR: 'flux3-combinar-refs',
};

const FLUX3_TABELA = {
  '768sq': { custoUSD: 0.041, custoBRL: 0.22, precoCarteira: 0.35, label: 'Rascunho 768x768' },
  '1k': { custoUSD: 0.048, custoBRL: 0.26, precoCarteira: 0.45, label: 'Card Normal 1K - Instagram' },
  '1.5k': { custoUSD: 0.07, custoBRL: 0.38, precoCarteira: 0.60, label: 'Card Premium 1.5K' },
  '2k': { custoUSD: 0.10, custoBRL: 0.54, precoCarteira: 0.80, label: 'Banner 2K' },
};

const FLUX3_ASPECT_RATIOS = [
  { v: 'auto', label: 'Auto - Segue a foto' },
  { v: '1:1', label: '1:1 - Quadrado' },
  { v: '4:5', label: '4:5 - Card Instagram (Recomendado)' },
  { v: '3:4', label: '3:4 - Retrato' },
  { v: '9:16', label: '9:16 - Story / Reels' },
  { v: '16:9', label: '16:9 - Capa / Banner' },
  { v: '3:2', label: '3:2 - Paisagem' },
  { v: '2:3', label: '2:3 - Retrato' },
];

const CHAVE_SALVA = 'flux3_previsao';
const CHAVE_HISTORICO = 'flux3_historico_diario';

export default function Flux3() {

  const [fluxPrompt, setFluxPrompt] = useState('');
  const [fluxResolution, setFluxResolution] = useState('1k');
  const [fluxAspectRatio, setFluxAspectRatio] = useState('4:5');
  const [fluxGrounding, setFluxGrounding] = useState(false);
  const [fluxSeed, setFluxSeed] = useState('');

  const [image, setImage] = useState(null);
  const [imagePreview, setImagePreview] = useState(null);
  const [fluxImages, setFluxImages] = useState([]);
  const [fluxImagesPreviews, setFluxImagesPreviews] = useState([]);
  const [historicoReplicate, setHistoricoReplicate] = useState([]);
  const [historicoImagens, setHistoricoImagens] = useState({});

  const {
    loading,
    setLoading,
    result,
    setResult,
    lastOperationType,
    setLastOperationType,
    limparEstadosReplicate,
  } = usePendingReplicate(MODELS);

  const [replicateId, setReplicateId] = useState(null);


  // Retorna a data local no formato YYYY-MM-DD
  const obterDataLocal = () => {
    const agora = new Date();

    const ano = agora.getFullYear();
    const mes = String(agora.getMonth() + 1).padStart(2, '0');
    const dia = String(agora.getDate()).padStart(2, '0');

    return `${ano}-${mes}-${dia}`;
  };

  // Carrega o histórico salvo
  const carregarHistoricoReplicate = () => {
    try {
      const historico = JSON.parse(localStorage.getItem(CHAVE_HISTORICO) || '[]');

      setHistoricoReplicate(Array.isArray(historico) ? historico : []);
    } catch (error) {
      console.error('Erro ao carregar histórico Replicate:', error);
      setHistoricoReplicate([]);
    }
  };


  // Salva ou atualiza uma geração pelo ID, sem armazenar a imagem.
  const salvarHistoricoReplicate = (dados) => {
    if (!dados.replicate_id) return;

    try {
      const historico = JSON.parse(
        localStorage.getItem(CHAVE_HISTORICO) || '[]'
      );

      const lista = Array.isArray(historico) ? historico : [];

      const existente = lista.findIndex(
        item => item.replicate_id === dados.replicate_id
      );

      const registro = {
        ...(existente >= 0 ? lista[existente] : {}),
        ...dados,
        data: dados.data || obterDataLocal(),
        created_at:
          existente >= 0
            ? lista[existente].created_at
            : new Date().toISOString()
      };

      // Não armazena a URL da imagem no histórico.
      delete registro.output;

      if (existente >= 0) {
        lista[existente] = registro;
      } else {
        lista.unshift(registro);
      }

      const historicoAtualizado = lista.slice(0, 100);

      localStorage.setItem(
        CHAVE_HISTORICO,
        JSON.stringify(historicoAtualizado)
      );

      setHistoricoReplicate(historicoAtualizado);

    } catch (error) {
      console.error('Erro ao salvar histórico Replicate:', error);
    }
  };

  // Retorna somente as gerações do dia atual
  const historicoDoDia = historicoReplicate.filter(
    item => item.data === obterDataLocal()
  );


  const salvarUltimaPrevisao = (dados) => {
    try {
      const atual = JSON.parse(
        localStorage.getItem(CHAVE_SALVA) || '{}'
      );

      const previsao = {
        ...atual,
        ...dados,

        // Mantém created_at original se já existir.
        created_at:
          atual.created_at ||
          dados.created_at ||
          new Date().toISOString(),
      };

      // Não armazena a URL da imagem.
      delete previsao.output;

      localStorage.setItem(
        CHAVE_SALVA,
        JSON.stringify(previsao)
      );

    } catch (e) {
      console.error('Erro ao salvar previsão:', e);
    }
  };


  const normalizarOutput = (output) => {
    if (!output) return null;

    return Array.isArray(output)
      ? output[0] || null
      : output;
  };

  const recuperarPrevisaoPendente = async () => {
    console.log('🔎 Verificando última previsão no localStorage...');

    let pendingId = null;
    let pendingType = null;
    let previsao = {};

    const salvo = localStorage.getItem(CHAVE_SALVA);

    if (salvo) {
      try {
        previsao = JSON.parse(salvo);

        pendingId = previsao.replicate_id;
        pendingType = previsao.type;

      } catch (e) {
        console.error('Erro ao ler flux3_previsao:', e);
      }
    }

    // Compatibilidade com o sistema antigo.
    if (!pendingId) {
      pendingId = localStorage.getItem('pending_replicate_id');
      pendingType = localStorage.getItem('pending_replicate_type');
    }

    if (!pendingId) {
      console.log('Nenhuma previsão salva.');
      return;
    }

    setReplicateId(pendingId);

    if (pendingType) {
      setLastOperationType(pendingType);
    }

    if (previsao.resolution) {
      setFluxResolution(previsao.resolution);
    }

    if (previsao.prompt) {
      setFluxPrompt(previsao.prompt);
    }

    setLoading(true);

    try {
      // Consulta sempre o Replicate pelo ID.
      const { data } = await axios.get(
        `/imagens/replicate-status/${pendingId}`
      );

      console.log('Resposta do Replicate:', data);

      let url = null;

      if (data.status === 'succeeded') {
        url = normalizarOutput(data.output);

      } else if (
        ['starting', 'processing', 'queued'].includes(data.status)
      ) {
        console.log('⏳ Previsão ainda em processamento. Aguardando...');

        url = await waitForReplicateResult(pendingId);
        url = normalizarOutput(url);
      }

      if (url) {
        setResult(url);

        salvarUltimaPrevisao({
          replicate_id: pendingId,
          type: pendingType,
          status: 'succeeded',
        });

        salvarHistoricoReplicate({
          replicate_id: pendingId,
          type: pendingType,
          prompt: previsao.prompt,
          resolution: previsao.resolution,
          status: 'succeeded',
        });

        console.log('✅ Imagem recuperada:', url);
        return;
      }

      // Atualiza o status no histórico quando a previsão falhar.
      if (['failed', 'canceled'].includes(data.status)) {
        salvarUltimaPrevisao({
          status: data.status,
        });

        salvarHistoricoReplicate({
          replicate_id: pendingId,
          type: pendingType,
          prompt: previsao.prompt,
          resolution: previsao.resolution,
          status: data.status,
        });
      }

      Swal.fire({
        icon: 'warning',
        title: 'Imagem indisponível',
        text: 'Não foi possível recuperar o resultado desta previsão.',
      });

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
    carregarHistoricoReplicate();
    recuperarPrevisaoPendente();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);


  // ================= UPLOADS =================
  const handleUploadSingle = (e) => {
    const file = e.target.files[0];
    if (!file) return;
    setImage(file);
    setImagePreview(URL.createObjectURL(file));
    limparEstados();
  };

  const handleUploadMultiple = (e) => {
    const files = Array.from(e.target.files || []).slice(0, 5);
    if (files.length < 2) {
      return Swal.fire({ icon: 'warning', title: 'Atenção!', text: 'Para combinar, selecione de 2 a 5 imagens.' });
    }
    setFluxImages(files);
    setFluxImagesPreviews(files.map((f) => URL.createObjectURL(f)));
    limparEstados();
  };

  // ================= CORREÇÃO 3: LIMPA A CHAVE CERTA =================
  const limparEstados = () => {
    limparEstadosReplicate();
    setResult(null);
    setReplicateId(null);
    localStorage.removeItem(CHAVE_SALVA);
    // Limpa também a chave antiga pra não ter lixo
    localStorage.removeItem('pending_replicate_id');
    localStorage.removeItem('pending_replicate_type');
  };

  const limparTudo = () => {
    limparEstados();
    setImage(null);
    setImagePreview(null);
    setFluxImages([]);
    setFluxImagesPreviews([]);
    setFluxPrompt('');
  };

  // ================= FUNÇÃO CENTRAL FLUX 3 =================
  const processFlux3 = async (type) => {

    setLastOperationType(type);
    setLoading(true);
    setResult(null);

    if (!fluxPrompt || fluxPrompt.trim().length < 5) {
      setLoading(false);
      return Swal.fire({
        icon: 'warning',
        title: 'Atenção!',
        text: 'Escreva o que você quer. Ex: Card para culto domingo 19h em Minha Terra, texto "Noite de Adoração"...',
      });
    }

    if (type === MODELS.FLUX3_EDITAR && !image) {
      setLoading(false);
      return Swal.fire({ icon: 'warning', title: 'Atenção!', text: 'Selecione uma foto para editar primeiro.' });
    }

    if (type === MODELS.FLUX3_COMBINAR && fluxImages.length < 2) {
      setLoading(false);
      return Swal.fire({ icon: 'warning', title: 'Atenção!', text: 'Para combinar, selecione de 2 a 10 imagens.' });
    }

    const tabela = FLUX3_TABELA[fluxResolution];
    const precoCarteira = tabela.precoCarteira;

    let usarCarteira = null;

    try {
      usarCarteira = await wallet({
        preco: precoCarteira,
        fileName: `flux3-${fluxResolution}-${type}`,
      });
      if (!usarCarteira.success) {
        setLoading(false);
        console.log('Falha na carteira:', usarCarteira);
        return;
      }
      console.log('Novo saldo:', usarCarteira.new_balance);
    } catch (e) {
      setLoading(false);
      return Swal.fire({ icon: 'error', title: 'Erro na carteira!', text: e.message });
    }

    let res = null;
    const endpoint = `/imagens/${type}`;

    try {
      if (type === MODELS.FLUX3_GERAR) {
        res = await axios.post(endpoint, {
          prompt: fluxPrompt,
          resolution: fluxResolution,
          aspect_ratio: fluxAspectRatio,
          grounding: fluxGrounding,
          seed: fluxSeed ? parseInt(fluxSeed) : null,
        });
      } else if (type === MODELS.FLUX3_EDITAR) {

        const formData = new FormData();
        formData.append('prompt', fluxPrompt);
        formData.append('image', image);
        formData.append('resolution', fluxResolution);
        formData.append('aspect_ratio', 'auto');
        formData.append('grounding', fluxGrounding ? '1' : '0');

        if (fluxSeed) formData.append('seed', fluxSeed);
        res = await axios.post(endpoint, formData, {
          headers: { 'Content-Type': 'multipart/form-data' },
        });

      } else if (type === MODELS.FLUX3_COMBINAR) {

        const formData = new FormData();
        formData.append('prompt', fluxPrompt);
        formData.append('resolution', fluxResolution);
        formData.append('aspect_ratio', fluxAspectRatio);
        formData.append('grounding', fluxGrounding ? '1' : '0');

        if (fluxSeed) formData.append('seed', fluxSeed);
        fluxImages.forEach((file) => formData.append('images[]', file));

        res = await axios.post(endpoint, formData, {
          headers: { 'Content-Type': 'multipart/form-data' },
        });

      }

      const data = res.data;
      const replicatePredictionId = data?.replicate_id;
      let outputUrlOrBase64 = data?.output_base64_or_url;

      console.log('ID do Replicate capturado:', replicatePredictionId);

      if (replicatePredictionId) {
        salvarHistoricoReplicate({
          replicate_id: replicatePredictionId,
          type,
          prompt: fluxPrompt,
          resolution: fluxResolution,
          status: 'processing',
        });
      }

      if (replicatePredictionId) {
        // ================= CORREÇÃO 2: SALVA ANTES DO POLLING =================
        salvarUltimaPrevisao({
          replicate_id: replicatePredictionId,
          type,
          prompt: fluxPrompt,
          resolution: fluxResolution,
          status: 'processing',
        });

        setReplicateId(replicatePredictionId);
        const finalUrl = await waitForReplicateResult(replicatePredictionId);

        if (finalUrl) {
          const url = Array.isArray(finalUrl) ? finalUrl[0] : finalUrl;

          outputUrlOrBase64 = url;
          setResult(url);

          salvarUltimaPrevisao({
            status: 'succeeded',
          });

          console.log('✅ URL da imagem obtida:', url);

          // Atualiza o histórico somente com os dados da previsão.
          salvarHistoricoReplicate({
            replicate_id: replicatePredictionId,
            type,
            prompt: fluxPrompt,
            resolution: fluxResolution,
            status: 'succeeded',
          });

          // Atualiza a miniatura temporariamente na memória.
          setHistoricoImagens(prev => ({
            ...prev,
            [replicatePredictionId]: url,
          }));
        } else {
          console.error('❌ O polling falhou ou retornou vazio.');
          setLoading(false);
          return Swal.fire({
            icon: 'error',
            title: 'Erro!',
            text: 'O Replicate não retornou a imagem. Feche e abra a página que eu tento recuperar.',
          });
        }
      }

      if (!outputUrlOrBase64) {
        return Swal.fire({ icon: 'warning', title: 'Sem resultado!', text: 'O backend não retornou a imagem processada.' });
      }

      setResult(outputUrlOrBase64);
      Swal.fire({
        icon: 'success',
        title: 'Card pronto!',
        text: `Custo IA: $${tabela.custoUSD} (${tabela.label}) - Cobrado: R$ ${precoCarteira}`,
        timer: 2500,
        showConfirmButton: false,
      });
    } catch (err) {
      // console.error('Erro ao processar FLUX 3:', err);
      console.error('Erro ao processar FLUX 3:', {
        mensagem: err.message,
        status: err.response?.status,
        url: err.config?.url,
        metodo: err.config?.method,
        resposta: err.response?.data,
      });

      Swal.fire({ icon: 'error', title: 'Erro!', text: `Falha na comunicação: ${err.message}` });

    } finally {
      setLoading(false);
    }
  };

  const tabelaAtual = FLUX3_TABELA[fluxResolution];

  useEffect(() => {
    let ativo = true;

    const carregarImagensHistorico = async () => {
      const registros = historicoReplicate.filter(
        item => item.data === obterDataLocal()
      );

      const resultados = await Promise.all(
        registros.map(async (item) => {
          try {
            const { data } = await axios.get(
              `/imagens/replicate-status/${item.replicate_id}`
            );

            if (data.status !== 'succeeded') {
              return {
                id: item.replicate_id,
                status: ['failed', 'canceled'].includes(data.status)
                  ? data.status
                  : null,
              };
            }

            const url = normalizarOutput(data.output);

            if (!url) {
              return {
                id: item.replicate_id,
                status: 'expired',
              };
            }

            return {
              id: item.replicate_id,
              url,
            };

          } catch (error) {
            const statusCode = error.response?.status;

            if ([404, 410].includes(statusCode)) {
              return {
                id: item.replicate_id,
                status: 'expired',
              };
            }

            console.error(
              `Erro ao recuperar previsão ${item.replicate_id}:`,
              error.response?.data || error
            );

            return null;
          }
        })
      );

      if (!ativo) return;

      const imagens = {};

      resultados.forEach((item) => {
        if (!item) return;

        if (item.url) {
          imagens[item.id] = item.url;
        }

        if (item.status) {
          atualizarStatusHistorico(item.id, item.status);
        }
      });

      setHistoricoImagens(imagens);
    };

    if (historicoReplicate.length > 0) {
      carregarImagensHistorico();
    }

    return () => {
      ativo = false;
    };

  }, [historicoReplicate]);

  const abrirImagemHistorico = async (item) => {
    setLoading(true);

    try {
      // Consulta novamente pelo ID, sem depender da miniatura.
      const { data } = await axios.get(
        `/imagens/replicate-status/${item.replicate_id}`
      );

      const url = normalizarOutput(data.output);

      if (data.status !== 'succeeded' || !url) {
        return Swal.fire({
          icon: 'warning',
          title: 'Imagem indisponível',
          text: 'O Replicate não disponibilizou mais o resultado desta previsão.',
        });
      }

      setResult(url);
      setReplicateId(item.replicate_id);

      if (item.type) {
        setLastOperationType(item.type);
      }

      if (item.prompt) {
        setFluxPrompt(item.prompt);
      }

      if (item.resolution) {
        setFluxResolution(item.resolution);
      }

      // Atualiza somente a URL temporária em memória.
      setHistoricoImagens(prev => ({
        ...prev,
        [item.replicate_id]: url,
      }));

      window.scrollTo({
        top: 0,
        behavior: 'smooth',
      });

    } catch (error) {
      console.error(
        'Erro ao abrir imagem do histórico:',
        error.response?.data || error
      );

      Swal.fire({
        icon: 'error',
        title: 'Erro ao recuperar imagem',
        text: 'Não foi possível consultar esta previsão no Replicate.',
      });

    } finally {
      setLoading(false);
    }
  };

  // Atualiza o status de uma geração no histórico local.
  const atualizarStatusHistorico = (replicateId, status) => {
    try {
      const historico = JSON.parse(localStorage.getItem(CHAVE_HISTORICO) || '[]');

      const atualizado = historico.map(item =>
        item.replicate_id === replicateId
          ? { ...item, status }
          : item
      );

      localStorage.setItem(
        CHAVE_HISTORICO,
        JSON.stringify(atualizado)
      );

      setHistoricoReplicate(atualizado);

    } catch (error) {
      console.error('Erro ao atualizar histórico:', error);
    }
  };

  return (
    <AuthenticatedLayout>
      <Head title="FLUX 3 - Criar Imagens" />
      <div className="max-w-6xl mx-auto p-6 bg-gray-50 min-h-screen">
        <h2 className="text-4xl font-extrabold text-gray-800 mb-2 border-b pb-2 text-center">
          ✨ FLUX 3 - Criar Imagens
        </h2>
        <p className="text-center text-gray-500 mb-6 text-sm">
          Gerar do zero, editar sua foto ou combinar até 5 fotos. Preço fixo por resolução de saída.
        </p>

        <div className="bg-white p-6 rounded-xl shadow-lg border border-gray-200 space-y-5">
          <label className="block text-lg font-bold text-gray-700">1. O que você quer criar?</label>
          <textarea
            value={fluxPrompt}
            onChange={(e) => setFluxPrompt(e.target.value)}
            placeholder={`Ex: Card para culto domingo 19h, texto "Noite de Adoração", igreja ao fundo, cores azul e dourado, estilo profissional...\n\nPara EDITAR: "Troque o fundo por igreja, mantenha meu rosto igual"\nPara COMBINAR: "Image 1 é a pessoa, image 2 é a igreja, coloque a pessoa na frente da igreja"`}
            rows={4}
            className="w-full p-3 border border-gray-300 rounded-lg shadow-sm focus:ring-indigo-500 focus:border-indigo-500"
          />
          <p className="text-gray-500">
            Dica: Para editar/combinar, nomeie as imagens no prompt: "image 1 é a pessoa, image 2 é a igreja".
          </p>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-4 border-t border-gray-100">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">Resolução de SAÍDA (define o preço)</label>
              <select value={fluxResolution} onChange={(e) => setFluxResolution(e.target.value)}
                className="w-full p-3 border border-gray-300 rounded-lg"
              >
                {Object.entries(FLUX3_TABELA).map(([key, v]) => (
                  <option key={key} value={key}>
                    {v.label} - Custo R$ {v.precoCarteira}
                  </option>
                ))}
              </select>
              <p className="text-xs text-gray-500 mt-1">Você paga: R$ {tabelaAtual.precoCarteira}</p>
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">Formato</label>
              <select
                value={fluxAspectRatio}
                onChange={(e) => setFluxAspectRatio(e.target.value)}
                className="w-full p-3 border border-gray-300 rounded-lg"
              >
                {FLUX3_ASPECT_RATIOS.map((r) => (
                  <option key={r.v} value={r.v}>{r.label}</option>
                ))}
              </select>
              <p className="text-xs text-gray-500 mt-1">Formato não muda o preço. Só a resolução muda.</p>
            </div>
          </div>
        </div>

        <div className="bg-white p-6 rounded-xl shadow-lg border border-gray-200 mt-6 space-y-5">
          <label className="block text-lg font-bold text-gray-700">2. Fotos (só se for editar ou combinar)</label>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="border rounded-lg p-4">
              <p className="font-semibold text-sm mb-2">📸 Editar - 1 foto</p>
              <input type="file" accept="image/*" onChange={handleUploadSingle} className="block w-full text-sm text-gray-500 file:mr-4 file:py-2 file:px-4 file:rounded-full file:border-0 file:text-sm file:font-semibold file:bg-pink-50 file:text-pink-700 hover:file:bg-pink-100" />
              {imagePreview && <img src={imagePreview} alt="Editar" className="mt-3 w-full h-auto rounded-lg border" style={{ maxHeight: '200px', objectFit: 'contain' }} />}
            </div>
            <div className="border rounded-lg p-4">
              <p className="font-semibold text-sm mb-2">🧩 Combinar - 2 a 5 fotos</p>
              <input type="file" accept="image/*" multiple onChange={handleUploadMultiple} className="block w-full text-sm text-gray-500 file:mr-4 file:py-2 file:px-4 file:rounded-full file:border-0 file:text-sm file:font-semibold file:bg-orange-50 file:text-orange-700 hover:file:bg-orange-100" />
              {fluxImagesPreviews.length > 0 && (
                <div className="flex flex-wrap gap-2 mt-3">
                  {fluxImagesPreviews.map((src, i) => (
                    <img key={i} src={src} alt={`Ref ${i + 1}`} className="w-16 h-16 object-cover rounded-lg border" title={`Image ${i + 1}`} />
                  ))}
                </div>
              )}
              <p className="text-xs text-gray-500 mt-2">A 1ª é image 1, a 2ª é image 2, etc. Cite no prompt.</p>
            </div>
          </div>
          <button onClick={limparTudo} className="text-sm text-gray-500 underline">Limpar tudo</button>
        </div>

        <div className="flex flex-col sm:flex-row gap-4 mt-6">
          <button onClick={() => processFlux3(MODELS.FLUX3_GERAR)} disabled={loading} className="px-6 py-3 rounded-lg font-semibold shadow-md bg-indigo-600 text-white hover:bg-indigo-700 flex-1 disabled:opacity-50">
            {loading && lastOperationType === MODELS.FLUX3_GERAR ? 'Gerando...' : '✨ Gerar Card do Zero (só texto)'}
          </button>
          <button onClick={() => processFlux3(MODELS.FLUX3_EDITAR)} disabled={loading || !image} className="px-6 py-3 rounded-lg font-semibold shadow-md bg-pink-600 text-white hover:bg-pink-700 flex-1 disabled:opacity-50">
            {loading && lastOperationType === MODELS.FLUX3_EDITAR ? 'Editando...' : '🖼️ Editar Minha Foto'}
          </button>
          <button onClick={() => processFlux3(MODELS.FLUX3_COMBINAR)} disabled={loading || fluxImages.length < 2} className="px-6 py-3 rounded-lg font-semibold shadow-md bg-orange-600 text-white hover:bg-orange-700 flex-1 disabled:opacity-50">
            {loading && lastOperationType === MODELS.FLUX3_COMBINAR ? 'Combinando...' : '🧩 Combinar até 5 Fotos'}
          </button>
        </div>

        {loading && <p className="mt-4 text-center text-indigo-600 font-medium animate-pulse">⏳ Gerando com FLUX 3... Isso pode levar 20-60 segundos. Pode fechar a aba que eu recupero depois.</p>}
        {replicateId && <p className="mt-2 text-center text-xs text-gray-400">ID Replicate: {replicateId}</p>}

        {result && (
          <div className="mt-8 bg-white p-6 rounded-xl shadow-lg border border-gray-200">
            <div className="flex items-center justify-between mb-4 border-b pb-2">
              <h3 className="text-xl font-bold text-gray-800">Resultado FLUX 3</h3>
              <span className="px-3 py-1 bg-indigo-100 text-indigo-800 text-xs font-semibold rounded-full">
                {FLUX3_TABELA[fluxResolution].label}
              </span>
            </div>
            <div className={`grid grid-cols-1 ${imagePreview ? 'md:grid-cols-2' : 'max-w-2xl mx-auto'} gap-6`}>
              {imagePreview && (
                <div className="text-center bg-gray-50 p-4 rounded-xl border flex flex-col items-center">
                  <span className="px-2 py-1 bg-gray-200 text-gray-700 text-xs font-bold rounded mb-3">Original</span>
                  <img src={imagePreview} alt="Original" className="w-full h-auto rounded-lg border" style={{ maxHeight: '500px', objectFit: 'contain' }} />
                </div>
              )}
              <div className="relative text-center bg-indigo-50/50 p-4 rounded-xl border-2 border-indigo-500 flex flex-col items-center shadow-md">
                <span className="px-2 py-1 bg-indigo-600 text-white text-xs font-bold rounded mb-3">Resultado Final</span>
                <button
                  onClick={() => executarDownloadComLog(lastOperationType, result, MODELS)}
                  className="absolute top-3 right-3 p-2.5 bg-gray-900 bg-opacity-70 hover:bg-opacity-90 text-white rounded-xl transition shadow-md z-10"
                  title="Baixar Imagem"
                >
                  <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5" d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4"></path></svg>
                </button>
                <img src={result} alt="Resultado FLUX 3" className="w-full h-auto rounded-lg shadow-lg border border-indigo-200" style={{ maxHeight: '550px', objectFit: 'contain' }} />
              </div>
            </div>
          </div>
        )}

        {!result && imagePreview && (
          <div className="mt-8 bg-white p-6 rounded-xl shadow-lg border max-w-2xl mx-auto">
            <h3 className="text-xl font-bold mb-4 text-gray-800">Prévia da foto para editar</h3>
            <img src={imagePreview} alt="Preview" className="w-full h-auto rounded-lg border" style={{ maxHeight: '500px', objectFit: 'contain' }} />
          </div>
        )}
      </div>

      {/* ================= HISTÓRICO DIÁRIO REPLICATE ================= */}

      {historicoDoDia.length > 0 && (
        <div className="mt-8 bg-white p-5 rounded-xl shadow-lg border border-gray-200">

          <div className="flex items-center justify-between mb-4 border-b pb-3">
            <div>
              <h3 className="text-lg font-bold text-gray-800">
                🖼️ Minhas gerações de hoje
              </h3>

              <p className="text-xs text-gray-500">
                {historicoDoDia.length} geração(ões) registrada(s)
              </p>
            </div>

            <span className="text-xs bg-indigo-100 text-indigo-700 px-3 py-1 rounded-full">
              {new Date().toLocaleDateString('pt-BR')}
            </span>
          </div>

          <div className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-6 lg:grid-cols-8 gap-3">

            {historicoDoDia.map((item) => {
              const url = historicoImagens[item.replicate_id];

              return (
                <div key={item.replicate_id} className="group text-left">
                  <div className="relative aspect-[4/5] rounded-lg overflow-hidden border bg-gray-100">

                    {url ? (
                      <>
                        {/* Abre a imagem no preview principal */}
                        <button type="button" onClick={() => abrirImagemHistorico(item)} disabled={loading} className="w-full h-full" >
                          <img src={url} alt="Imagem gerada" loading="lazy"
                            className="w-full h-full object-cover group-hover:scale-105 transition"
                          />
                        </button>

                        {/* Download direto da miniatura */}
                        <button type="button" onClick={() => executarDownloadComLog(item.type, url, MODELS)}
                          className="absolute bottom-2 right-2 p-2 bg-gray-900/80 hover:bg-black text-white rounded-lg shadow-md z-10"
                          title="Baixar esta imagem"
                        >
                          <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"   >
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2"
                              d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4"
                            />
                          </svg>
                        </button>
                      </>
                    ) : (
                      <button type="button" onClick={() => abrirImagemHistorico(item)} disabled={loading}
                        className="w-full h-full flex flex-col items-center justify-center text-gray-400 text-xs p-2 text-center"
                      >
                        <span className="animate-pulse text-xl">
                          {item.status === 'processing' ? '⏳' : '🖼️'}
                        </span>

                        {item.status === 'processing'
                          ? 'Processando...'
                          : 'Consultar imagem'}
                      </button>
                    )}

                  </div>

                  <p className="text-[10px] text-gray-500 mt-1 truncate">
                    {item.type}
                  </p>

                  <p className="text-[10px] text-gray-400 truncate">
                    {item.replicate_id}
                  </p>
                </div>
              );
            })}

          </div>
        </div>
      )}

      <Footer ano={2026} />
    </AuthenticatedLayout>
  );
}