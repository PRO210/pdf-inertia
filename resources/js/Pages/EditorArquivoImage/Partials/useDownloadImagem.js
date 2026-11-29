import axios from 'axios';
import { router } from '@inertiajs/react';
import { MENSAGENS_SISTEMA } from '@/constantes/mensagens';
import { useMensagens } from '@/Hooks/useMensagens';

/**
 * Hook exclusivo para contabilizar e baixar PDFs do editor de imagens.
 */
export const useDownloadImagens = () => {
    const { exibirAvisoCritico } = useMensagens();

    /**
     * Registra os créditos e realiza o download.
     *
     * @param {string|Object} pdf URL ou objeto contendo url.
     * @param {string} tipo Identificação do arquivo.
     * @param {number} quantidade Quantidade de imagens utilizadas.
     */
    // const processarDownload = async (
    //     pdf,
    //     quantidade,
    //     tipo = 'editor-arquivo-image',
    // ) => {
    //     const urlFinal = typeof pdf === 'string' ? pdf : pdf?.url;

    //     if (!urlFinal) {
    //         console.error('URL do PDF não encontrada.');
    //         return;
    //     }

    //     if (!Number.isInteger(quantidade) || quantidade < 1) {
    //         console.error('Quantidade de imagens inválida.');
    //         return;
    //     }

    //     try {
    //         // 1. Contabiliza a quantidade de imagens
    //         const response = await axios.post(
    //             route('user.downloads.storePacote'),
    //             {
    //                 file_name: `${tipo}.pdf`,
    //                 quantidade,
    //             }
    //         );

    //         const total = response.data.total_downloads;

    //         // 2. Obtém o PDF
    //         const fileResponse = await axios.get(urlFinal, {
    //             responseType: 'blob',
    //         });

    //         const blobUrl = window.URL.createObjectURL(
    //             new Blob([fileResponse.data], {
    //                 type: 'application/pdf',
    //             })
    //         );

    //         // 3. Realiza o download
    //         const link = document.createElement('a');
    //         link.href = blobUrl;
    //         link.download = `${tipo}-${total}.pdf`;

    //         document.body.appendChild(link);
    //         link.click();
    //         link.remove();

    //         // 4. Libera a memória
    //         setTimeout(() => {
    //             window.URL.revokeObjectURL(blobUrl);
    //         }, 100);

    //     } catch (error) {
    //         const status = error.response?.status;
    //         const data = error.response?.data;

    //         console.error('Erro no download das imagens:', status, data);

    //         if (status === 403 && data?.error === 'limite_atingido') {
    //             const configMsg = MENSAGENS_SISTEMA?.global?.limite_downloads;

    //             if (configMsg) {
    //                 const result = await exibirAvisoCritico(configMsg);

    //                 if (result.isConfirmed) {
    //                     router.visit('/pagamentos');
    //                 }
    //             } else {
    //                 alert(data.message || 'Créditos insuficientes.');
    //                 router.visit('/pagamentos');
    //             }

    //             return;
    //         }

    //         if (status === 422) {
    //             alert('Erro de validação: ' + (data?.message || 'Verifique seus créditos.'));
    //             return;
    //         }

    //         alert('Ocorreu um erro ao processar o PDF.');
    //     }
    // };

    const processarDownload = async (
        arquivo,
        quantidade,
        tipo = 'editor-arquivo-image',
        opcoes = {}
    ) => {
        const {
            mimeType = 'application/pdf',
            extensao = 'pdf',
        } = opcoes;

        // Aceita tanto Blob quanto URL.
        const urlFinal = typeof arquivo === 'string'
            ? arquivo
            : arquivo?.url;

        const arquivoBlob = arquivo instanceof Blob;

        if (!arquivoBlob && !urlFinal) {
            console.error('Arquivo não encontrado.');
            return;
        }

        if (!Number.isInteger(quantidade) || quantidade < 1) {
            console.error('Quantidade de imagens inválida.');
            return;
        }

        try {
            // 1. Contabiliza a quantidade de imagens
            const response = await axios.post(
                route('user.downloads.storePacote'),
                {
                    file_name: `${tipo}.${extensao}`,
                    quantidade,
                }
            );

            const total = response.data.total_downloads;

            // 2. Obtém o arquivo
            let blob;

            if (arquivoBlob) {
                // O Blob já foi gerado pelo serviço.
                blob = arquivo;
            } else {
                const fileResponse = await axios.get(urlFinal, {
                    responseType: 'blob',
                });

                blob = new Blob([fileResponse.data], {
                    type: mimeType,
                });
            }

            const blobUrl = window.URL.createObjectURL(blob);

            // 3. Realiza o download
            const link = document.createElement('a');
            link.href = blobUrl;
            link.download = `${tipo}-${total}.${extensao}`;

            document.body.appendChild(link);
            link.click();
            link.remove();

            // 4. Libera a memória
            setTimeout(() => {
                window.URL.revokeObjectURL(blobUrl);
            }, 100);

        } catch (error) {
            const status = error.response?.status;
            const data = error.response?.data;

            console.error('Erro no download das imagens:', status, data);

            if (status === 403 && data?.error === 'limite_atingido') {
                const configMsg = MENSAGENS_SISTEMA?.global?.limite_downloads;

                if (configMsg) {
                    const result = await exibirAvisoCritico(configMsg);

                    if (result.isConfirmed) {
                        router.visit('/pagamentos');
                    }
                } else {
                    alert(data.message || 'Créditos insuficientes.');
                    router.visit('/pagamentos');
                }

                return;
            }

            if (status === 422) {
                alert('Erro de validação: ' + (data?.message || 'Verifique seus créditos.'));
                return;
            }

            alert('Ocorreu um erro ao processar o arquivo.');
        }
    };
    return { processarDownload };
};
