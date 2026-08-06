import Footer from '@/Components/Footer';
import AuthenticatedLayout from '@/Layouts/AuthenticatedLayout';
import { Head, usePage, router } from '@inertiajs/react';
import { useMemo, useState } from 'react';
import { MantineReactTable, useMantineReactTable } from 'mantine-react-table';
import { MantineProvider } from '@mantine/core';
import '@mantine/core/styles.css';


export default function Index() {
  const { downloads, filters } = usePage().props;

  const localizationPTBR = {
    actions: 'Ações',
    and: 'e',
    cancel: 'Cancelar',
    changeFilterMode: 'Alterar o modo de filtro',
    changeSearchMode: 'Alterar o modo de pesquisa',
    clearFilter: 'Limpar filtros',
    clearSearch: 'Limpar pesquisa',
    clearSort: 'Limpar classificações',
    clickToCopy: 'Clique para copiar',
    collapse: 'Recolher',
    collapseAll: 'Recolher tudo',
    columnActions: 'Ações das colunas',
    copiedToClipboard: 'Copiado para área de transferência',
    dropToGroupBy: 'Solte para agrupar por {column}',
    edit: 'Editar',
    expand: 'Expandir',
    expandAll: 'Expandir tudo',
    filterArrIncludes: 'Inclui',
    filterArrIncludesAll: 'Incluir tudo',
    filterArrIncludesSome: 'Inclui alguns',
    filterBetween: 'Entre',
    filterBetweenInclusive: 'Entre valores incluídos',
    filterByColumn: 'Filtrar por {column}',
    filterContains: 'Contém',
    filterEmpty: 'vazio',
    filterEndsWith: 'Termina com',
    filterEquals: 'Igual',
    filterEqualsString: 'Igual',
    filterFuzzy: 'Impreciso',
    filterGreaterThan: 'Maior que',
    filterGreaterThanOrEqualTo: 'Maior ou igual que',
    filterInNumberRange: 'Entre',
    filterIncludesString: 'Contém',
    filterIncludesStringSensitive: 'Contém',
    filterLessThan: 'Menor que',
    filterLessThanOrEqualTo: 'Menor ou igual que',
    filterMode: 'Modo de filtro: {filterType}',
    filterNotEmpty: 'Não é vazio',
    filterNotEquals: 'Não é igual',
    filterStartsWith: 'Começa com',
    filterWeakEquals: 'Igual',
    filteringByColumn: 'Filtrando por {column} - {filterType} {filterValue}',
    goToFirstPage: 'Ir para a primeira página',
    goToLastPage: 'Ir para a última página',
    goToNextPage: 'Ir para a próxima página',
    goToPreviousPage: 'Ir para a página anterior',
    grab: 'Agarrar',
    groupByColumn: 'Agrupar por {column}',
    groupedBy: 'Agrupado por ',
    hideAll: 'Ocultar tudo',
    hideColumn: 'Ocultar coluna {column}',
    max: 'Max',
    min: 'Min',
    move: 'Mover',
    noRecordsToDisplay: 'Não há registros a serem exibidos',
    noResultsFound: 'Nenhum resultado encontrado',
    of: 'de',
    or: 'ou',
    pinToLeft: 'Fixar à esquerda',
    pinToRight: 'Fixar à direita',
    resetColumnSize: 'Restaurar tamanho da coluna',
    resetOrder: 'Restaurar ordem',
    rowActions: 'Ações da linha',
    rowNumber: '#',
    rowNumbers: 'Número da linha',
    rowsPerPage: 'Linhas por página',
    save: 'Salvar',
    search: 'Pesquisar',
    selectedCountOfRowCountRowsSelected:
      '{selectedCount} de {rowCount} linha(s) selecionada(s)',
    select: 'Selecionar',
    showAll: 'Mostrar tudo',
    showAllColumns: 'Mostrar todas as colunas',
    showHideColumns: 'Mostrar/Ocultar colunas',
    showHideFilters: 'Mostrar/Ocultar filtros',
    showHideSearch: 'Mostrar/Ocultar barra de pesquisa',
    sortByColumnAsc: 'Ordenar por {column} em ascendente',
    sortByColumnDesc: 'Ordenar por {column} em descendente',
    sortedByColumnAsc: 'Ordenado por {column} em ascendente',
    sortedByColumnDesc: 'Ordenado por {column} em descendente',
    thenBy: ', depois por ',
    toggleDensity: 'Alternar densidade',
    toggleFullScreen: 'Alternar tela cheia',
    toggleSelectAll: 'Alternar selecionar tudo',
    toggleSelectRow: 'Alternar seleção da linha',
    toggleVisibility: 'Alternar visibilidade',
    ungroupByColumn: 'Desagrupar por {column}',
    unpin: 'Desfixar',
    unpinAll: 'Desfixar tudo'
  };

  // Estados locais sincronizados com os props do Inertia
  const [search, setSearch] = useState(filters.search ?? "");
  const [perPage, setPerPage] = useState(filters.perPage ?? 5);

  const columns = useMemo(
    () => [
      {
        accessorKey: "user_name",
        header: "Usuário",
        Cell: ({ row }) => (
          <div>
            <div className="font-bold">✨ {row.original.user_name}</div>
            <div className="text-xs text-gray-500">{row.original.user_email}</div>
          </div>
        )
      },
      {
        accessorKey: "file_name",
        header: "Arquivo",
        Cell: ({ cell }) => <code className="bg-gray-100 px-1 rounded text-xs">{cell.getValue()}</code>
      },
      {
        accessorKey: "count",
        header: "Qtd",
        size: 80,
        Cell: ({ cell }) => <span className="font-bold text-blue-600">{cell.getValue()}x</span>
      },
      { accessorKey: "updated_at", header: "Último Acesso" },
    ],
    []
  );

  // Copie o objeto localizationPTBR aqui (omitido por brevidade)...

  const atualizar = (extras = {}) => {
    const params = { perPage, search, ...extras };

    // Limpa parâmetros vazios
    Object.keys(params).forEach(key => (params[key] == null || params[key] === '') && delete params[key]);

    router.get(route("downloads.index"), params, {
      preserveState: true,
      replace: true,
    });
  };

  const table = useMantineReactTable({
    columns,
    data: downloads.data,
    localization: localizationPTBR, // Use o objeto que você já tem
    enablePagination: false, // Usaremos a paginação do Laravel abaixo
    enableColumnActions: false,
    enableDensityToggle: false,
  });

  return (
    <MantineProvider>
      <>
        <Head title="Downloads" />
        <div className="py-12 bg-gray-50 min-h-screen">
          <div className="max-w-7xl mx-auto sm:px-6 lg:px-8">
            <div className="bg-white p-6 shadow rounded-lg">

              <h2 className="text-xl font-bold mb-6 flex items-center">
                <span className="mr-2">📋</span> Histórico de Downloads
              </h2>

              {/* Filtros */}
              <div className="flex flex-col sm:flex-row gap-3 mb-6">
                <input
                  type="text"
                  className="border-gray-300 rounded-md shadow-sm w-full sm:w-80"
                  placeholder="Buscar arquivo ou usuário..."
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  onKeyDown={(e) => e.key === "Enter" && atualizar()}
                />
                <button onClick={() => atualizar()} className="bg-indigo-600 text-white px-6 py-2 rounded-md hover:bg-indigo-700 transition">
                  Buscar
                </button>
                <button
                  onClick={() => { setSearch(""); atualizar({ search: "" }); }}
                  className="bg-gray-200 px-4 py-2 rounded-md hover:bg-gray-300"
                >
                  Limpar
                </button>
              </div>

              <MantineReactTable table={table} />

              {/* Paginação do Laravel */}
              <div className="flex flex-col sm:flex-row justify-between items-center mt-6 gap-4 pb-2">

                {/* Seletor de Itens por Página */}
                <div className="flex items-center gap-2 text-sm text-gray-600 order-2 sm:order-1">
                  <span className="hidden sm:inline">Exibir</span>
                  <select
                    className="border-gray-300 rounded-md px-3 py-1.5 text-sm focus:border-indigo-500 focus:ring-indigo-500 shadow-sm"
                    value={perPage}
                    onChange={(e) => {
                      const v = e.target.value;
                      setPerPage(v);
                      atualizar({ perPage: v });
                    }}
                  >
                    {[5, 10, 25, 50].map(n => (
                      <option key={n} value={n}>
                        {n} por página
                      </option>
                    ))}
                  </select>
                </div>

                {/* Controles de Navegação (Links do Laravel) */}
                <div className="inline-flex shadow-sm rounded-md order-1 sm:order-2 overflow-hidden border border-gray-300">
                  {downloads.links.map((link, i) => {
                    // Lógica de exibição inteligente:
                    // Mostra o botão "Anterior", o "Próximo" e a página "Ativa".
                    // Os demais números só aparecem em telas maiores (md).
                    const isFirst = i === 0;
                    const isLast = i === downloads.links.length - 1;
                    const isActive = link.active;

                    return (
                      <button
                        key={i}
                        disabled={!link.url}
                        onClick={() => link.url && router.visit(link.url, { preserveState: true })}
                        className={`
                        relative inline-flex items-center px-4 py-2 text-sm font-medium transition-colors
                        border-r last:border-r-0 border-gray-300
                        ${isActive
                            ? "z-10 bg-indigo-600 text-white border-indigo-600"
                            : "bg-white text-gray-700 hover:bg-gray-50"
                          }
                        ${!link.url ? "bg-gray-50 text-gray-400 cursor-not-allowed" : "cursor-pointer"}
                        ${(!isFirst && !isLast && !isActive) ? "hidden md:inline-flex" : "inline-flex"}
                      `}
                      >
                        <span dangerouslySetInnerHTML={{ __html: link.label }} />
                      </button>
                    );
                  })}
                </div>
              </div>

            </div>
          </div>
        </div>
        <Footer ano={2026} />
      </>
    </MantineProvider>
  );
}


Index.layout = (page) => (
  <AuthenticatedLayout
  // header={
  //   <h2 className="text-xl font-semibold leading-tight text-gray-800">
  //     Lista de Usuários
  //   </h2>
  // }
  >
    {page}
  </AuthenticatedLayout>
);


