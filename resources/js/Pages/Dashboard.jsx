import Footer from '@/Components/Footer';
import Pix from '@/Components/Pix';
import AuthenticatedLayout from '@/Layouts/AuthenticatedLayout';
import { Head, Link, usePage } from '@inertiajs/react';


export default function Dashboard() {
    const { auth } = usePage().props;

    const linkCss = 'flex flex-col h-full bg-white border border-gray-200 rounded-lg shadow-sm hover:shadow-lg transition';
    const imageCss = '"max-h-full max-w-full object-contain transform transition-transform duration-300 hover:scale-105 p-1';

    return (
        <>
            <Head title="Dashboard" />
            {/* <div class="xs:bg-blue-700  sm:bg-gray-900  md:bg-red-600  lg:bg-blue-600 h-6 mx-8"></div> */}

            <div className="py-12">
                <div className="mx-auto max-w-9xl sm:px-6 lg:px-8">
                    <div className="overflow-hidden bg-white shadow-sm sm:rounded">
                        {/* Grid responsiva */}
                        <div className="p-6 text-gray-900 grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-8 lg:grid-cols-4 items-stretch">

                            {/* Primeiro bloco */}
                            <Link href={route('pdf.editor')} className={linkCss}>
                                <div className="flex flex-col h-full justify-between p-4 bg-[#FF2D20]/10">
                                    <div className="text-xl text-justify mb-4">
                                        <p className="text-black">
                                            Se uma imagem vale mais que 1000 palavras  <strong> imagine em um lindo cartaz:) </strong> !
                                        </p>
                                    </div>
                                    <div className="h-60 w-full flex items-center justify-center overflow-hidden">
                                        <img className={`${imageCss}`} src="/imagens/poster.png" alt="poster" />
                                    </div>
                                </div>
                            </Link>

                            {/* Segundo bloco */}
                            <Link href={route('pdf.atividades')} className="flex flex-col h-full bg-white border border-gray-200 rounded-lg shadow-md hover:shadow-lg transition">
                                <div className="flex flex-col h-full justify-between p-4 bg-[#FF2D20]/10">
                                    <div className="text-xl text-justify mb-4">
                                        <p className="text-black">
                                            Imagens  <strong>distribuídas de forma eficiente</strong> se tornam atividades inteligentes !
                                        </p>
                                    </div>
                                    <div className="h-60 w-full flex items-center justify-center overflow-hidden">
                                        <img
                                            className="max-h-full max-w-full object-contain transform transition-transform duration-300 hover:scale-105"
                                            src="/imagens/atividades.png"
                                            alt="atividades"
                                        />
                                    </div>
                                </div>
                            </Link>

                            {/* Terceiro bloco */}
                            <Link href={route('editor.pdf.canvas')} className="flex flex-col h-full bg-white border border-gray-200 rounded-lg shadow-sm hover:shadow-lg transition">
                                <div className="flex flex-col h-full justify-between p-4 bg-[#FF2D20]/10">
                                    <div className="text-xl text-justify mb-4">
                                        <p className="text-black">
                                            Adicione, <strong> retire, escreva, coloque imagens e muito mais! </strong>
                                        </p>
                                    </div>
                                    <div className="h-60 w-full flex items-center justify-center overflow-hidden">
                                        <img
                                            className="max-h-full max-w-full object-contain transform transition-transform duration-300 hover:scale-105"
                                            src="/imagens/editor-pdf.png"
                                            alt="editor de pdf"
                                        />
                                    </div>
                                </div>
                            </Link>

                            {/* Quarto bloco */}
                            <Link href={route('editor-arquivo-image')} className="flex flex-col h-full bg-white border border-gray-200 rounded-lg shadow-sm hover:shadow-lg transition">
                                <div className="flex flex-col h-full justify-between p-4 bg-[#FF2D20]/10">
                                    <div className="text-xl text-justify mb-4">
                                        <p className="text-black">
                                            Organize seus <strong> arquivos de imagens </strong> em pastas e encontre tudo rápido!
                                        </p>
                                    </div>
                                    <div className="h-60 w-full flex items-center justify-center overflow-hidden">
                                        <img
                                            className="max-h-full max-w-full object-contain transform transition-transform duration-300 hover:scale-105"
                                            src="/imagens/gerenciador-arquivos-image.png"
                                            alt="Gerenciador de Arquivos de Imagens"
                                        />
                                    </div>
                                </div>
                            </Link>

                            {/* Quinto bloco */}
                            <Link href={route('image.in.mask')} className="flex flex-col h-full bg-white border border-gray-200 rounded-lg shadow-sm hover:shadow-lg transition">
                                <div className="flex flex-col h-full justify-between p-4 bg-[#FF2D20]/10">
                                    <div className="text-xl text-justify mb-4">
                                        <p className="text-black">
                                            Aplique  <strong> formas   </strong> em sua imagens e se divirta com as possibilidades!
                                        </p>
                                    </div>
                                    <div className="h-60 w-full flex items-center justify-center overflow-hidden">
                                        <img
                                            className="max-h-full max-w-full object-contain transform transition-transform duration-300 hover:scale-105"
                                            src="/imagens/image-in-mask.png"
                                            alt="Fotos em Formas"
                                        />
                                    </div>
                                </div>
                            </Link>

                            {/* Sexto bloco */}
                            <Link href={route('tratamento.imagens')} className="flex flex-col h-full bg-white border border-gray-200 rounded-lg shadow-sm hover:shadow-lg transition">
                                <div className="flex flex-col h-full justify-between p-4 bg-[#FF2D20]/10">
                                    <div className="text-xl text-justify mb-4">
                                        <p className="text-gray-700">
                                            Envie suas imagens e escolha entre <strong>remover fundo</strong> ou <strong>aumentar qualidade</strong> usando IA.
                                        </p>
                                    </div>
                                    <div className="h-60 w-full flex items-center justify-center overflow-hidden">
                                        <img
                                            className="max-h-full max-w-full object-contain transform transition-transform duration-300 hover:scale-105"
                                            src="/imagens/ia.png"
                                            alt="ilustração de imagem"
                                        />
                                    </div>
                                </div>
                            </Link>

                            {/* Sétimo bloco */}
                            <Link href={route('texto.to.image')} className="flex flex-col h-full bg-white border border-gray-200 rounded-lg shadow-sm hover:shadow-lg transition">
                                <div className="flex flex-col h-full justify-between p-4 bg-[#FF2D20]/10">
                                    <div className="text-xl text-justify mb-4">
                                        <p className="text-gray-700">
                                            Escreva o que você deseja: <strong>criar uma imagem totalmente nova</strong> ou <strong>editar uma existente</strong> usando IA.
                                        </p>
                                    </div>
                                    <div className="h-60 w-full flex items-center justify-center overflow-hidden">
                                        <img
                                            className="max-h-full max-w-full object-contain transform transition-transform duration-300 hover:scale-105"
                                            src="/imagens/text-to-image.png"
                                            alt="Criação e edição de imagens via texto"
                                        />
                                    </div>
                                </div>
                            </Link>

                            {/* Oitavo bloco */}
                            <Link href={route('remover.objetos')} className="flex flex-col h-full bg-white border border-gray-200 rounded-lg shadow-sm hover:shadow-lg transition">
                                <div className="flex flex-col h-full justify-between p-4 bg-[#FF2D20]/10">
                                    <div className="text-xl text-justify mb-4">
                                        <p className="text-gray-700">
                                            Deseja <strong>remover objetos</strong> ou <strong>pessoas</strong> de sua imagem usando IA.
                                        </p>
                                    </div>
                                    <div className="h-60 w-full flex items-center justify-center overflow-hidden">
                                        <img
                                            className="max-h-full max-w-full object-contain transform transition-transform duration-300 hover:scale-105"
                                            src="/imagens/erase_object.png"
                                            alt="remover objetos"
                                        />
                                    </div>
                                </div>
                            </Link>

                            {/* Nono bloco */}
                            <Link href={route('imagem-to-anime.create')} className="flex flex-col h-full bg-white border border-gray-200 rounded-lg shadow-sm hover:shadow-lg transition">
                                <div className="flex flex-col h-full justify-between p-4 bg-[#FF2D20]/10">
                                    <div className="text-xl text-justify mb-4">
                                        <p className="font-semibold text-gray-700">
                                            Crie avatares, perfis ou artes personalizadas no universo anime usando IA.
                                        </p>
                                    </div>
                                    <div className="h-60 w-full flex items-center justify-center overflow-hidden">
                                        <img
                                            className="max-h-full max-w-full object-contain transform transition-transform duration-300 hover:scale-105"
                                            src="/imagens/imagem-to-anime.png"
                                            alt="ilustração de imagem"
                                        />
                                    </div>
                                </div>
                            </Link>

                            {/* Bloco de Doação */}
                            <div className="flex flex-col h-full bg-white border border-gray-200 rounded-lg shadow-sm  hover:shadow-lg transition p-4 justify-between ">
                                <div className='bg-[#FF2D20]/10'>
                                    <div className='text-xl text-justify mb-4 '>
                                        <p className="text-gray-700">Esse projeto ainda é de cunho voluntário. Por isso não se acanhe e faça uma doação para garantir a sua manutenção.
                                        </p>
                                    </div>
                                    <div className="h-32 w-full flex items-center justify-center overflow-hidden">
                                        <img
                                            className="max-h-full max-w-full object-contain transform transition-transform duration-300 hover:scale-105"
                                            src="/imagens/logoCafe.svg"
                                            alt="doação"
                                        />
                                    </div>
                                </div>
                                <div className="mt-4 ">
                                    <Pix />
                                </div>
                            </div>

                            {/* Décimo primeiro bloco */}
                            <Link href={route('pdf.pagamentos')} className="flex flex-col h-full bg-white border border-gray-200 rounded-lg shadow-sm hover:shadow-lg transition">
                                <div className="flex flex-col h-full justify-between p-4  bg-[#FF2D20]/10">
                                    <div className="text-xl text-justify mb-4">
                                        <p className="font-semibold text-gray-700">
                                            Fique tranquilo nosso sistema de créditos é integrado ao MP para sua segurança.
                                        </p>
                                    </div>
                                    <div className="h-60 w-full flex items-center justify-center overflow-hidden">
                                        <img
                                            className="max-h-full max-w-full object-contain transform transition-transform duration-300 hover:scale-105"
                                            src="/imagens/Logos Mercado Pago 2025--fb6f16c9/Logos Mercado Pago 2025/Uso digital - RGB/PNGs/MP_RGB_HANDSHAKE_color_horizontal.png"
                                            alt="pagamentos"
                                        />
                                    </div>
                                </div>
                            </Link>

                        </div>
                    </div>
                </div>
            </div>

            <Footer ano={2025} />
        </>
    );
}
/**
 * Aqui definimos o layout para o Inertia — o layout NÃO será desmontado entre navegações.
 * Repare que passamos o header (que era usado anteriormente) para o AuthenticatedLayout.
 */
Dashboard.layout = page => (
    <AuthenticatedLayout
        header={
            <h2 className="text-xl font-semibold leading-tight text-gray-800">
                Bem-vindo ao PDF Digital Fácil!
            </h2>
        }
    >
        {page}
    </AuthenticatedLayout>
);