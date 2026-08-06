import FullScreenSpinner from '@/Components/FullScreenSpinner';
import { initMercadoPago } from '@mercadopago/sdk-react'
import { usePage } from '@inertiajs/react'
import { useState } from 'react';
import Swal from 'sweetalert2';
import withReactContent from 'sweetalert2-react-content';

import Checkout from './Checkout';
import axios from 'axios';
import Payment from './Payment';
import Pix from '@/Components/Pix';
import PaymentPix from './PaymentPix';

const MySwal = withReactContent(Swal);

// Verifica se está em produção ou desenvolvimento
const mpPublicKey =
  import.meta.env.MODE === 'production'
    ? import.meta.env.VITE_MP_PROD_PUBLIC_KEY
    : import.meta.env.VITE_MP_TEST_PUBLIC_KEY;

initMercadoPago(mpPublicKey, { locale: 'pt-BR' });
//  console.log("Chave Pública do Mercado Pago em Mp.jsx:", mpPublicKey);

export default function Mp() {
  const { props } = usePage();
  const user = props.auth.user;
  const [preferenceId, setPreferenceId] = useState(null);
  const [isLoading, setIsLoading] = useState(false);
  const [pixData, setPixData] = useState(null);
  const [copied, setCopied] = useState(false);
  const [cpf, setCpf] = useState('');

  // Estado para controlar a exibição do Pix
  const [showPixPayment, setShowPixPayment] = useState(false);



  const [orderData, setOrderData] = useState({
    title: "Assinatura Mensal Pro",
    price: 4,
    quantity: 1,
    amount: 4,
    type: "mensalidade",
  });

  const handleClick = async () => {
    setIsLoading(true);
    try {
      const items = [{
        title: orderData.title,
        quantity: parseInt(orderData.quantity),
        unit_price: parseFloat(orderData.price),
        currency_id: "BRL",
      }];

      const payer = {
        name: user.name || "Cliente",
        email: user.email || "cliente@teste.com"
      };

      const response = await axios.post('/create_preference', { items, payer, type: orderData.type });
      setPreferenceId(response.data.preferenceId);
    } catch (error) {
      MySwal.fire({
        icon: 'error',
        title: 'Erro ao criar preferência',
        text: 'Ocorreu um erro inesperado. Tente novamente.',
        confirmButtonColor: '#6b21a8',
      });
    } finally {
      setIsLoading(false);
    }
  };

  const handleClickPix = () => {
    // Apenas ativa a exibição da tela do Pix
    setShowPixPayment(true);
  };


  // const handleClickPix = async () => {
  //   setIsLoading(true);

  //   // Limpa caracteres especiais do CPF para validação de tamanho
  //   const cleanCpf = cpf.replace(/\D/g, '');

  //   if (cleanCpf.length !== 11) {
  //     MySwal.fire({
  //       icon: 'warning',
  //       title: 'CPF Inválido',
  //       text: 'Por favor, informe um CPF válido com 11 dígitos para gerar o Pix.',
  //       confirmButtonColor: '#d97706',
  //     });
  //     return;
  //   }
  //   try {
  //     const items = [{
  //       title: orderData.title,
  //       quantity: parseInt(orderData.quantity),
  //       unit_price: parseFloat(orderData.price),
  //       currency_id: "BRL",
  //     }];

  //     const payer = {
  //       name: user.name || "Cliente",
  //       email: user.email || "cliente@teste.com",
  //       cpf: cleanCpf
  //     };

  //     // Aponta para a nova rota exclusiva do Pix
  //     const response = await axios.post('/create_pix_payment', {
  //       items,
  //       payer,
  //       type: orderData.type
  //     });

  //     // Salva o QR Code retornado
  //     setPixData({
  //       qrCode: response.data.qrCode,
  //       copyPaste: response.data.qrCodeCopyPaste,
  //     });

  //   } catch (error) {
  //     MySwal.fire({
  //       icon: 'error',
  //       title: 'Erro ao gerar PIX',
  //       text: 'Ocorreu um erro ao gerar o Pix. Tente novamente.',
  //       confirmButtonColor: '#6b21a8',
  //     });
  //   } finally {
  //     setIsLoading(false);
  //   }
  // };

  const copyToClipboard = () => {
    navigator.clipboard.writeText(pixData.copyPaste);
    setCopied(true);
    setTimeout(() => setCopied(false), 3000);
  };

  return (
    <div className="bg-white p-4 shadow sm:rounded-lg sm:p-8">
      {isLoading && <FullScreenSpinner />}

      {!preferenceId ? (
        <>
          {/* Fluxo Principal */}
          <Checkout
            orderData={orderData}
            setOrderData={setOrderData}
            onClick={handleClick}
            onClickPix={handleClickPix}
          />

          {/* Quando o usuário clica em Pix, renderiza a nova tela */}
          {showPixPayment && (
            <PaymentPix
              orderData={orderData}
              user={user}
            />
          )}

          {/* Divisor Visual */}
          <div className="relative mt-8 mb-2">
            <div className="absolute inset-0 flex items-center"><span className="w-full border-t border-gray-300"></span></div>
            <div className="relative flex justify-center">
              <span className="bg-white px-2  text-2xl font-bold text-gray-700">Ou pague via Pix direto.</span>
            </div>
          </div>

          {/* Aviso sobre o comprovante */}
          <p className="text-center text-amber-600 font-bold">
            * Atenção: O Pix manual requer confirmação! Envie o comprovante e email do usuário para (87) 99142-1804.
          </p>

          {/* Opção Secundária */}
          <div className="max-w-xs mx-auto">
            <Pix />
          </div>
        </>
      ) : (
        <div className="flex flex-col items-center animate-in fade-in duration-500">

          <Payment preferenceId={preferenceId} orderData={orderData} />

          {/* Botão para voltar se o usuário desistir do MP e quiser o Pix manual */}
          <button
            onClick={() => setPreferenceId(null)}
            className="mt-8 flex items-center gap-2  font-medium text-gray-500 hover:text-purple-600 transition-colors group"
          >
            {/* Seta SVG */}
            <svg
              xmlns="http://www.w3.org/2000/svg"
              className="h-4 w-4 transition-transform group-hover:-translate-x-1"
              fill="none"
              viewBox="0 0 24 24"
              stroke="currentColor"
            >
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 19l-7-7m0 0l7-7m-7 7h18" />
            </svg>
            Escolher outra forma de pagamento / Alterar valor
          </button>
        </div>
      )}
    </div>
  );
}
