import { useEffect, useMemo, useState } from 'react';

/**
 * Interface para selecionar, organizar e visualizar imagens.
 * Não modifica os arquivos originais nem gera PDF.
 */
export default function MontagemImagens({ imagens = [], onChange }) {

    // Define como as imagens serão organizadas.
    const [modo, setModo] = useState('individual');

    // Define onde as configurações serão aplicadas.
    const [escopo, setEscopo] = useState('imagem');

    // Imagens selecionadas para a composição.
    const [selecionadas, setSelecionadas] = useState([]);

    // Configurações individuais de cada imagem.
    const [ajustesImagens, setAjustesImagens] = useState({});

    // Configurações aplicadas à união.
    const [ajustesUniao, setAjustesUniao] = useState({
        redimensionar: 'original',
        espacamento: 0,
    });

    //Ajustas as configurações para todas as imagens
    const [redimensionarGeral, setRedimensionarGeral] = useState('original');


    // Sincroniza novas imagens sem perder as seleções anteriores.
    useEffect(() => {
        setSelecionadas(anterior => {
            const idsAtuais = imagens.map(imagem => imagem.id);

            // Mantém somente as imagens que ainda existem.
            const existentes = anterior.filter(id =>
                idsAtuais.includes(id)
            );

            // Seleciona automaticamente apenas as imagens novas.
            const novas = idsAtuais.filter(id =>
                !anterior.includes(id)
            );

            return [...existentes, ...novas];
        });

        // Remove configurações de imagens que foram excluídas.
        setAjustesImagens(anterior => {
            const novosAjustes = {};

            imagens.forEach(imagem => {
                if (anterior[imagem.id]) {
                    novosAjustes[imagem.id] = anterior[imagem.id];
                }
            });

            return novosAjustes;
        });

    }, [imagens]);

    // Recupera somente as imagens selecionadas.
    const imagensSelecionadas = useMemo(() => {
        return imagens.filter(imagem =>
            selecionadas.includes(imagem.id)
        );
    }, [imagens, selecionadas]);

    // Alterna a seleção de uma imagem.
    const alternarSelecao = (id) => {
        setSelecionadas(anterior =>
            anterior.includes(id)
                ? anterior.filter(item => item !== id)
                : [...anterior, id]
        );
    };

    // Altera uma configuração individual.
    const alterarImagem = (id, campo, valor) => {
        setAjustesImagens(anterior => ({
            ...anterior,
            [id]: {
                ...anterior[id],
                [campo]: valor,
            },
        }));
    };

    // Altera uma configuração da união.
    const alterarUniao = (campo, valor) => {
        setAjustesUniao(anterior => ({
            ...anterior,
            [campo]: valor,
        }));
    };

    // Disponibiliza as configurações para o componente pai.
    useEffect(() => {
        onChange?.({
            modo,
            escopo: modo === 'individual' ? 'imagem' : escopo,
            selecionadas,
            ajustesImagens,
            ajustesUniao,
        });
    }, [
        modo,
        escopo,
        selecionadas,
        ajustesImagens,
        ajustesUniao,
        onChange,
    ]);

    // Recupera o tipo de redimensionamento de cada imagem.
    const obterAjuste = (imagem) => {
        if (modo !== 'individual' && escopo === 'uniao') {
            return ajustesUniao.redimensionar;
        }

        return ajustesImagens[imagem.id]?.redimensionar || 'original';
    };

    // Define a apresentação da imagem no preview compacto.
    const estiloImagem = (imagem) => {
        const ajuste = obterAjuste(imagem);

        switch (ajuste) {

            case 'proporcional':
                return {
                    width: '100%',
                    height: '150px',
                    objectFit: 'contain',
                };

            case 'folha':
                return {
                    width: '100%',
                    height: '100%',
                    objectFit: 'contain',
                };

            default:
                return {
                    width: 'auto',
                    height: 'auto',
                    maxWidth: '100%',
                    maxHeight: '140px',
                    objectFit: 'contain',
                };
        }
    };

    if (!imagens.length) {
        return null;
    }

    /**
  * Aplica o redimensionamento escolhido conforme o escopo.
  */
    const aplicarRedimensionamentoGeral = () => {

        // Se o escopo for união completa, altera o ajuste da união.
        if (modo !== 'individual' && escopo === 'uniao') {
            setAjustesUniao((prev) => ({
                ...prev,
                redimensionar: redimensionarGeral,
            }));

            return;
        }

        // Caso contrário, aplica individualmente às imagens selecionadas.
        setAjustesImagens((prev) => {
            const novosAjustes = { ...prev };

            selecionadas.forEach((id) => {
                novosAjustes[id] = {
                    ...novosAjustes[id],
                    redimensionar: redimensionarGeral,
                };
            });

            return novosAjustes;
        });
    };

    return (
        <section className=" space-y-4 rounded-xl border border-gray-200 p-4">

            <div>
                <h3 className="text-lg font-semibold text-gray-700">
                    Montagem de imagens
                </h3>
                <p className="text-sm text-gray-500">
                    Selecione e organize as imagens para o PDF.
                </p>
            </div>

            {/* Modo de organização */}
            <div>
                <label className="mb-2 block text-sm font-medium">
                    Organização
                </label>

                <div className="flex flex-wrap gap-2">
                    {[
                        ['individual', 'Individual'],
                        ['horizontal', 'Horizontal'],
                        ['vertical', 'Vertical'],
                    ].map(([valor, titulo]) => (
                        <button key={valor} type="button" onClick={() => setModo(valor)}
                            className={`rounded-lg border px-4 py-2 text-sm ${modo === valor
                                ? 'border-purple-600 bg-purple-100 text-purple-800'
                                : 'border-gray-300'
                                }`}
                        >
                            {titulo}
                        </button>
                    ))}
                </div>
            </div>

            {/* Seleção das imagens */}
            <div>
                <div className="mb-2 flex items-center justify-between">
                    <label className="text-sm font-medium">
                        Imagens disponíveis
                    </label>

                    <span className="text-xs text-gray-500">
                        {selecionadas.length} selecionada(s)
                    </span>
                </div>

                <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5">
                    {imagens.map(imagem => {
                        const selecionada = selecionadas.includes(imagem.id);

                        return (
                            <button
                                key={imagem.id}
                                type="button"
                                onClick={() => alternarSelecao(imagem.id)}
                                className={`rounded-lg border p-2 text-left ${selecionada
                                    ? 'border-purple-600 bg-purple-50'
                                    : 'border-gray-300'
                                    }`}
                            >
                                <img
                                    src={imagem.url}
                                    alt={imagem.nome}
                                    className="h-28 w-full rounded object-contain"
                                />

                                <div className="mt-2 flex items-center gap-2">
                                    <input
                                        type="checkbox"
                                        checked={selecionada}
                                        readOnly
                                    />

                                    <span className="truncate text-xs">
                                        {imagem.nome}
                                    </span>
                                </div>
                            </button>
                        );
                    })}
                </div>
            </div>

            {/* Configurações */}
            <div className="space-y-3 rounded-lg bg-gray-50 p-3">

                {modo !== 'individual' && (
                    <>
                        <label className="block text-sm font-medium">
                            Aplicar configurações
                        </label>

                        <div className="flex flex-wrap gap-4 text-sm">
                            <label className="flex items-center gap-2">
                                <input type="radio" checked={escopo === 'imagem'}
                                    onChange={() => setEscopo('imagem')}
                                />
                                Por imagem
                            </label>

                            <label className="flex items-center gap-2">
                                <input type="radio" checked={escopo === 'uniao'}
                                    onChange={() => setEscopo('uniao')}
                                />
                                União completa
                            </label>
                        </div>
                    </>
                )}

                <div className="mb-3 rounded-lg border p-3">
                    <label className="mb-2 block text-sm font-medium">
                        Redimensionamento geral
                    </label>

                    <div className="flex flex-wrap items-center gap-2">
                        <select value={redimensionarGeral}
                            onChange={(e) => setRedimensionarGeral(e.target.value)}
                            className="rounded-md border px-3 py-2 text-sm"
                        >
                            <option value="original">Original</option>
                            <option value="proporcional">Proporcional</option>
                            <option value="folha">Ocupar folha A4</option>
                        </select>

                        <button type="button" onClick={aplicarRedimensionamentoGeral}
                            disabled={selecionadas.length === 0}
                            className="rounded-md bg-purple-700 px-3 py-2 text-sm text-white
                hover:bg-purple-800 disabled:cursor-not-allowed disabled:opacity-50"
                        >
                            Aplicar a todas ({selecionadas.length})
                        </button>
                    </div>

                    <p className="mt-2 text-xs text-gray-500">
                        Aplica a opção escolhida a todas as imagens selecionadas.
                        Você ainda pode ajustar cada imagem individualmente.
                    </p>
                </div>

                {/* Configuração da união */}
                {modo !== 'individual' && escopo === 'uniao' && (
                    <div className="space-y-3">
                        <label className="block text-sm font-medium">
                            Redimensionamento da união
                        </label>

                        {/* Container responsivo: 1 coluna no mobile, 2 colunas a partir de 'sm' */}
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                            {/* Campo do Select */}
                            <select
                                value={ajustesUniao.redimensionar}
                                onChange={e => alterarUniao('redimensionar', e.target.value)}
                                className="w-full rounded-lg border border-gray-300 p-2 text-sm bg-white"
                            >
                                <option value="original">
                                    Manter tamanho original
                                </option>
                                <option value="proporcional">
                                    Ajustar proporcionalmente
                                </option>
                                <option value="folha">
                                    Ocupar folha A4
                                </option>
                            </select>

                            {/* Campo do Input */}
                            <div className="flex flex-col">
                                <label className="block text-sm mb-1 sm:hidden">
                                    Espaçamento entre imagens (px)
                                </label>
                                <input
                                    type="number"
                                    min="0"
                                    value={ajustesUniao.espacamento}
                                    onChange={e =>
                                        alterarUniao(
                                            'espacamento',
                                            Math.max(0, Number(e.target.value))
                                        )
                                    }
                                    className="w-full rounded border border-gray-300 p-2 text-sm"
                                    placeholder="Espaçamento (px)"
                                />
                            </div>
                        </div>
                    </div>
                )}


                {/* Configurações individuais */}
                {(modo === 'individual' || escopo === 'imagem') && (
                    <div className="space-y-3">
                        <label className="block text-sm font-medium">
                            Redimensionamento por imagem
                        </label>

                        {/* Container pai alterado para grid responsivo */}
                        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
                            {imagensSelecionadas.map(imagem => {
                                const ajuste = obterAjuste(imagem);

                                return (
                                    <div
                                        key={imagem.id}
                                        className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 rounded-lg border bg-white p-3 shadow-sm"
                                    >
                                        <span className="min-w-0 flex-1 truncate text-sm font-medium" title={imagem.nome}>
                                            {imagem.nome}
                                        </span>

                                        <select value={ajuste}
                                            onChange={e =>
                                                alterarImagem(
                                                    imagem.id,
                                                    'redimensionar',
                                                    e.target.value
                                                )
                                            }
                                            className="w-full sm:w-auto rounded-lg border border-gray-300 p-2 text-sm"
                                        >
                                            <option value="original">Original</option>
                                            <option value="proporcional">Proporcional</option>
                                            <option value="folha">Ocupar folha A4</option>
                                        </select>
                                    </div>
                                );
                            })}
                        </div>
                    </div>
                )}
            </div>

            {/* Pré-visualização compacta */}
            <div className="space-y-2">

                <div className="flex items-center justify-between">
                    <div>
                        <h4 className="text-sm font-semibold text-gray-700">
                            Pré-visualização da montagem
                        </h4>

                        <p className="text-xs text-gray-500">
                            {modo === 'individual'
                                ? 'Imagens organizadas individualmente.'
                                : `União ${modo} das imagens selecionadas.`}
                        </p>
                    </div>

                    <span className="text-xs text-gray-500">
                        {imagensSelecionadas.length} imagem(ns)
                    </span>
                </div>

                <div className="max-w-full rounded-lg border border-gray-200 bg-gray-50 p-2">

                    <div
                        className={`flex ${modo === 'vertical'
                            ? 'flex-col'
                            : modo === 'horizontal'
                                ? 'flex-row flex-nowrap overflow-x-auto'
                                : 'flex-col'
                            } items-center`}
                        style={{
                            gap: modo === 'individual'
                                ? '8px'
                                : `${ajustesUniao.espacamento}px`,
                        }}
                    >
                        {imagensSelecionadas.map(imagem => {
                            const ajuste = obterAjuste(imagem);

                            return (
                                <div
                                    key={imagem.id}
                                    className={`flex shrink-0 items-center justify-center overflow-hidden rounded border border-gray-200 bg-white p-1 ${modo === 'horizontal'
                                        ? 'w-[150px]'
                                        : 'w-full'
                                        }`}
                                >
                                    <div
                                        className={`flex items-center justify-center overflow-hidden ${ajuste === 'folha'
                                            ? 'aspect-[210/297] w-full max-w-[180px]'
                                            : 'w-full'
                                            }`}
                                    >
                                        <img
                                            src={imagem.url}
                                            alt={imagem.nome}
                                            style={estiloImagem(imagem)}
                                        />
                                    </div>
                                </div>
                            );
                        })}
                    </div>

                    {!imagensSelecionadas.length && (
                        <p className="py-5 text-center text-xs text-gray-500">
                            Selecione pelo menos uma imagem.
                        </p>
                    )}
                </div>
            </div>

        </section>
    );
}
