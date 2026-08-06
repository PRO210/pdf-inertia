import FullScreenSpinner from '@/Components/FullScreenSpinner';
import { initMercadoPago } from '@mercadopago/sdk-react';
import { usePage } from '@inertiajs/react';
import { useState } from 'react';
import Swal from 'sweetalert2';
import withReactContent from 'sweetalert2-react-content';

import Checkout from './Checkout';
import axios from 'axios';
import Payment from './Payment';
import Pix from '@/Components/Pix';
import PaymentPix from './PaymentPix';

const MySwal = withReactContent(Swal);

const mpPublicKey =
  import.meta.env.MODE === 'production'
    ? import.meta.env.VITE_MP_PROD_PUBLIC_KEY
    : import.meta.env.VITE_MP_TEST_PUBLIC_KEY;

initMercadoPago(mpPublicKey, { locale: 'pt-BR' });

export default function Mp() {
  const { props } = usePage();
  const user = props.auth.user;
  const [preferenceId, setPreferenceId] = useState(null);
  const [isLoading, setIsLoading] = useState(false);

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
    // Ativa a exibição da tela do Pix do MP
    setShowPixPayment(true);
  };

  return (
    <div className="bg-white p-4 shadow sm:rounded-lg sm:p-8">
      {isLoading && <FullScreenSpinner />}

      {/* CASO 1: Nenhum método de pagamento do MP foi selecionado ainda */}
      {!preferenceId && !showPixPayment && (
        <>
          <Checkout
            orderData={orderData}
            setOrderData={setOrderData}
            onClick={handleClick}
            onClickPix={handleClickPix}
          />

          {/* Divisor Visual */}
          <div className="relative mt-8 mb-2">
            <div className="absolute inset-0 flex items-center">
              <span className="w-full border-t border-gray-300"></span>
            </div>
            <div className="relative flex justify-center">
              <span className="bg-white px-2 text-2xl font-bold text-gray-700">
                Ou pague via Pix direto.
              </span>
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
      )}

      {/* CASO 2: Usuário clicou em Pagar via Pix (Exibe só o resumo + CPF/QR Code) */}
      {showPixPayment && (
        <div className="flex flex-col items-center animate-in fade-in duration-500">
          <PaymentPix orderData={orderData} user={user} />

          {/* Botão para voltar */}
          <button
            onClick={() => setShowPixPayment(false)}
            className="mt-8 flex items-center gap-2 font-medium text-gray-500 hover:text-purple-600 transition-colors group"
          >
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

      {/* CASO 3: Usuário escolheu o Checkout Pro com Wallet */}
      {preferenceId && (
        <div className="flex flex-col items-center animate-in fade-in duration-500">
          <Payment preferenceId={preferenceId} orderData={orderData} />

          {/* Botão para voltar */}
          <button
            onClick={() => setPreferenceId(null)}
            className="mt-8 flex items-center gap-2 font-medium text-gray-500 hover:text-purple-600 transition-colors group"
          >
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