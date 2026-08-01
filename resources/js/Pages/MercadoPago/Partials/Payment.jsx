import { useState } from "react";
import { initMercadoPago, Wallet } from "@mercadopago/sdk-react";

const mpPublicKey =
  import.meta.env.MODE === 'production'
    ? import.meta.env.VITE_MP_PROD_PUBLIC_KEY
    : import.meta.env.VITE_MP_TEST_PUBLIC_KEY;

initMercadoPago(mpPublicKey, { locale: 'pt-BR' });
// console.log("Chave Pública do Mercado Pago:", mpPublicKey);

export default function Payment({ preferenceId, orderData }) {
  const [isReady, setIsReady] = useState(false);
  const paymentClass = `payment-form dark ${!isReady ? 'payment-form--hidden' : ''}`;

  const handleOnReady = () => setIsReady(true);

  // Lógica para exibir o texto correto baseado no tipo
  const renderDetails = () => {
    if (orderData.type === 'mensalidade') {
      return (
        <div className="item">
          <p>Plano: <strong>{orderData.title}</strong></p>
          <p>Duração: {orderData.quantity} mês(es)</p>
          <span className="price">R$ {orderData.price.toFixed(2)}</span>
        </div>
      );
    } else {
      return (
        <div className="item">
          <p>Serviço: <strong>{orderData.title}</strong></p>
          <p>Quantidade: {orderData.quantity} pacote(s)</p>
          <span className="price">R$ {orderData.price.toFixed(2)}</span>
        </div>
      );
    }
  };

  return (
    <div className={paymentClass}>
      <div className="container_payment">

        <div className="products bg-gray-50 p-4 rounded-lg mb-4">
          <h2 className="title font-semibold border-b pb-2 mb-2 text-center">Resumo do Pedido</h2>

          {renderDetails()}

          <div className="total mt-4 pt-2 border-t font-bold text-lg flex justify-between">
            <span>Total:</span>
            <span className="price text-green-600">
              R$ {(orderData.price * orderData.quantity).toFixed(2)}
            </span>
          </div>
        </div>

        {/* AVISO DE CLAREZA PARA O USUÁRIO */}
        <div className="bg-blue-50 border border-blue-200 rounded-lg p-3.5 mb-4 text-center">
          <p className="text-lg text-blue-900 font-medium">
            💡 <strong>Não é necessário ter conta no Mercado Pago!</strong>
          </p>
          <p className="text-sm text-blue-700 mt-1">
            Você pode pagar via <strong>Pix, Cartão de Crédito ou Boleto</strong> diretamente a seguir.
          </p>
        </div>

        {/* SELO DE SEGURANÇA */}
        <div className="flex items-center justify-center gap-2 text-xs text-gray-500 mb-4">
          <span>🔒 Pagamento 100% Seguro e Criptografado</span>
        </div>

        <div className="payment-details mt-4">
          {preferenceId && (
            <Wallet
              initialization={{ preferenceId: preferenceId }}
              onReady={handleOnReady}
            />
          )}
        </div>

      </div>
    </div>
  );
}
