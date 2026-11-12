import Footer from '@/Components/Footer';
import Pix from '@/Components/Pix';
import AuthenticatedLayout from '@/Layouts/AuthenticatedLayout';
import { Head, Link, usePage } from '@inertiajs/react';


export default function Dashboard() {
    const { auth } = usePage().props;
    return (
        <>
            <Head title="Dashboard" />

            <div className="py-12">
                <div className="mx-auto max-w-7xl sm:px-6 lg:px-8">
                    <div className="overflow-hidden bg-white shadow-sm sm:rounded">
                        {/* Grid responsiva */}
                        <div className="p-6 text-gray-900 grid grid-cols-1 md:grid-cols-2 gap-8 lg:grid-cols-3 items-center justify-center">

                            {/* Primeiro bloco */}
                            <Link
                                href={route('pdf.editor')} className="flex flex-col items-center justify-start h-full" >
                                <div className="overflow-hidden rounded shadow-md">
                                    <div className="p-4 text-xl text-justify">
                                        <p className="text-black">
                                            Se uma imagem vale mais que 1000 palavras  <strong> imagine em um lindo cartaz:) </strong> !
                                        </p>
                                    </div>
                                    <img
                                        className="px-2 transform transition-transform duration-300 hover:scale-105"
                                        src="/imagens/poster.png"
                                        alt="poster"
                                    />
                                </div>
                            </Link>

                            {/* Segundo bloco */}
                            <Link
                                href={route('pdf.atividades')} className="flex flex-col items-center justify-start h-full" >
                                <div className="overflow-hidden rounded cursor-pointer hover:shadow-lg transition">
                                    <div className="p-4 text-xl text-justify">
                                        <p className="text-black">
                                            Imagens  <strong>distribuídas de forma eficiente</strong> se tornam atividades inteligentes !
                                        </p>
                                    </div>
                                    <img
                                        className="px-2 object-contain transform transition-transform duration-300 hover:scale-105"
                                        src="/imagens/atividades.png"
                                        alt="atividades"
                                    />
                                </div>
                            </Link>

                            {/* Segundo bloco */}
                            <Link
                                href={route('editor.pdf.canvas')} className="flex flex-col items-center justify-start h-full" >
                                <div className="overflow-hidden rounded cursor-pointer hover:shadow-lg transition">
                                    <div className="p-4 text-xl text-justify">
                                        <p className="text-black">
                                            Adicione, <strong> retire,escreva,coloque imagens e muito mais!  </strong>
                                        </p>
                                    </div>
                                    <img className="px-2 object-contain transform transition-transform duration-300 hover:scale-105"
                                        src="/imagens/editor-pdf.png" alt="editor de pdf"
                                    />
                                </div>
                            </Link>

                            <Link
                                href={route('image.in.mask')} className="flex flex-col items-center justify-start h-full" >
                                <div className="overflow-hidden rounded cursor-pointer hover:shadow-lg transition">
                                    <div className="p-4 text-xl text-justify">
                                        <p className="text-black">
                                            Aplique  <strong> formas   </strong> em sua imagens e se divirta com as posssibilidades!
                                        </p>
                                    </div>
                                    <img
                                        className="px-2  object-contain transform transition-transform duration-300 hover:scale-105"
                                        src="/imagens/image-in-mask.png"
                                        alt="Fotos em Formas"
                                    />
                                </div>
                            </Link>


                            {/* Terceiro bloco */}
                            <Link href={route('tratamento.imagens')} className="flex flex-col items-center justify-start h-full">
                                <div className="overflow-hidden rounded cursor-pointer hover:shadow-lg transition">
                                    <div className="p-4 text-xl text-justify">
                                        <p className="text-gray-700">
                                            Envie suas imagens e escolha entre <strong>remover fundo</strong> ou <strong>aumentar qualidade</strong> usando IA.
                                        </p>
                                    </div>

                                    <img
                                        className="px-2  object-contain transform transition-transform duration-300 hover:scale-105"
                                        src="imagens/ia.png"
                                        alt="ilustração de imagem"
                                    />

                                </div>
                            </Link>


                            {/* Quarto bloco */}
                            <Link href={route('texto.to.image')} className="flex flex-col items-center justify-start h-full">
                                <div className="overflow-hidden rounded cursor-pointer hover:shadow-lg transition">
                                    <div className="p-4 text-xl text-justify">
                                        <p className="text-gray-700">
                                            Escreva o que você deseja: <strong>criar uma imagem totalmente nova</strong> ou <strong>editar uma existente</strong> usando IA.
                                        </p>
                                    </div>

                                    <img className="px-2  object-contain transform transition-transform duration-300 hover:scale-105"
                                        src="imagens/text-to-image.png" alt="Criação e edição de imagens via texto" />

                                </div>
                            </Link>

                            {/* Quinto bloco */}
                            <Link href={route('remover.objetos')} className="flex flex-col items-center justify-start h-full">
                                <div className="overflow-hidden rounded cursor-pointer hover:shadow-lg transition">
                                    <div className="p-4 text-xl text-justify">
                                        <p className="text-gray-700">
                                            Deseja <strong>remover objetos</strong> ou <strong>pessoas</strong> de sua imagem usando usando IA.
                                        </p>
                                    </div>

                                    <img className="px-2  object-contain transform transition-transform duration-300 hover:scale-105"
                                        src="imagens/erase_object.png" alt="remover objetos" />

                                </div>
                            </Link>

                            <Link href={route('imagem-to-anime.create')} className="flex flex-col items-center justify-start h-full">
                                <div className="overflow-hidden roundedcursor-pointer hover:shadow-lg transition pb-6">
                                    <div className="p-4 text-xl text-justify">
                                        <p className="font-semibold ">
                                            Crie avatares, perfis ou artes personalizadas no universo anime usando IA.
                                        </p>
                                    </div>
                                    <img
                                        className="px-2 max-h-36 m-auto object-contain transform transition-transform duration-300 hover:scale-105"
                                        src="imagens/imagem-to-anime.png"
                                        alt="ilustração de imagem"
                                    />
                                </div>
                            </Link>

                            {/* Bloco de Doação */}
                            <div className="flex flex-col items-center justify-start h-full">
                                <div className="overflow-hidden rounded cursor-pointer hover:shadow-lg transition ">
                                    <div className='p-2 px-2 text-xl text-justify'>
                                        <p>Esse projeto é de cunho voluntário.
                                            Por isso não se acanhe e faça uma doação para garantir a sua manuntenção.
                                        </p>
                                    </div>
                                    <img
                                        className="px-2 object-contain transform transition-transform duration-300 hover:scale-105"
                                        src="/imagens/logoCafe.svg"
                                        alt="doação"
                                    />
                                    <Pix />
                                </div>
                            </div>

                            {/* Quarto bloco */}
                            {(
                                <Link href={route('pdf.pagamentos')} className="flex flex-col items-center justify-start h-full">
                                    <div className="overflow-hidden rounded cursor-pointer hover:shadow-lg transition">
                                        <div className="p-4 text-xl text-justify">
                                            <p className="font-semibold ">
                                                Fique tranquilo nosso sistema de créditos é integrado ao MP para sua segurança.
                                            </p>
                                        </div>
                                        <img
                                            className="px-2 object-contain transform transition-transform duration-300 hover:scale-105"
                                            src="/imagens/Logos Mercado Pago 2025--fb6f16c9/Logos Mercado Pago 2025/Uso digital - RGB/PNGs/MP_RGB_HANDSHAKE_color_horizontal.png"
                                            alt="pagamentos"
                                        />
                                    </div>
                                </Link>
                            )}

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