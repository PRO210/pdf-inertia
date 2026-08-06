import { useState, useEffect } from "react";
import { router } from "@inertiajs/react"; // Se estiver usando Inertia, ou use useNavigate do react-router-dom
import axios from "axios";
import Swal from "sweetalert2";
import withReactContent from "sweetalert2-react-content";

const MySwal = withReactContent(Swal);

export default function PaymentPix({ orderData, user }) {
  const [cpf, setCpf] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [pixData, setPixData] = useState(null);
  const [copied, setCopied] = useState(false);

  // EFEITO DE POLLING: Executado enquanto houver um PIX pendente
  useEffect(() => {
    let intervalId = null;

    if (pixData?.paymentId) {
      // Cria a checagem a cada 5 segundos (5000 ms)
      intervalId = setInterval(async () => {
        try {
          const response = await axios.get(`/check_payment_status/${pixData.paymentId}`);
          
          if (response.data.status === 'approved') {
            // Limpa o temporizador para parar de fazer requisições
            clearInterval(intervalId);

            // Exibe mensagem de sucesso
            MySwal.fire({
              icon: 'success',
              title: 'Pagamento Confirmado!',
              text: 'Seu Pix foi processado com sucesso. Redirecionando...',
              showConfirmButton: false,
              timer: 2500,
            }).then(() => {
              // Redireciona para a carteira / dashboard
              router.visit('/dashboard'); // Ajuste a rota para a sua carteira
            });
          }
        } catch (error) {
          console.error("Erro ao verificar status do Pix:", error);
        }
      }, 5000);
    }

    // Função de limpeza do useEffect (para evitar vazamento de memória se o usuário fechar a tela)
    return () => {
      if (intervalId) clearInterval(intervalId);
    };
  }, [pixData]);

  // Função para chamar o Backend e Gerar o Pix
  const handleGeneratePix = async () => {
    const cleanCpf = cpf.replace(/\D/g, "");

    if (cleanCpf.length !== 11) {
      MySwal.fire({
        icon: "warning",
        title: "CPF Incompleto",
        text: "Por favor, digite um CPF válido com 11 dígitos para continuar.",
        confirmButtonColor: "#d97706",
      });
      return;
    }

    setIsLoading(true);

    try {
      const items = [{
        title: orderData.title,
        quantity: parseInt(orderData.quantity),
        unit_price: parseFloat(orderData.price),
        currency_id: "BRL",
      }];

      const payer = {
        name: user?.name || "Cliente",
        email: user?.email || "cliente@teste.com",
        cpf: cleanCpf,
      };

      const response = await axios.post("/create_pix_payment", {
        items,
        payer,
        type: orderData.type,
      });

      // Salva o paymentId junto com as informações de exibição
      setPixData({
        paymentId: response.data.paymentId,
        qrCode: response.data.qrCode,
        copyPaste: response.data.qrCodeCopyPaste,
      });

    } catch (error) {
      MySwal.fire({
        icon: "error",
        title: "Erro ao gerar PIX",
        text: "Ocorreu um erro ao processar o Pix. Tente novamente.",
        confirmButtonColor: "#6b21a8",
      });
    } finally {
      setIsLoading(false);
    }
  };

  const copyToClipboard = () => {
    if (pixData?.copyPaste) {
      navigator.clipboard.writeText(pixData.copyPaste);
      setCopied(true);
      setTimeout(() => setCopied(false), 3000);
    }
  };

  return (
    <div className="payment-form dark">
      <div className="container_payment max-w-md mx-auto">
        
        {/* RESUMO DO PEDIDO */}
        <div className="products bg-gray-50 p-4 rounded-lg mb-4 border">
          <h2 className="title font-semibold border-b pb-2 mb-2 text-center text-gray-800">
            Resumo do Pedido
          </h2>
          <div className="total mt-2 font-bold text-lg flex justify-between items-center">
            <span>Total:</span>
            <span className="price text-green-600">
              R$ {(Number(orderData.price) * Number(orderData.quantity)).toFixed(2)}
            </span>
          </div>
        </div>

        {/* FORMULÁRIO DE CPF */}
        {!pixData ? (
          <div className="bg-white p-4 rounded-lg border shadow-sm flex flex-col gap-3">
            <div className="bg-amber-50 border border-amber-200 rounded-lg p-3  text-amber-800 flex items-start gap-2">
              <span className="text-base">🛡️</span>
              <div>
                <strong>Por que solicitamos o CPF?</strong>
                <p className="mt-0.5 text-amber-700">
                  É uma exigência do Banco Central para emissão do código Pix com total segurança.
                </p>
              </div>
            </div>

            <div>
              <label htmlFor="cpf" className="block text-xs font-semibold text-gray-700 mb-1">
                CPF do Titular do Pagamento *
              </label>
              <input
                type="text"
                id="cpf"
                placeholder="000.000.000-00"
                maxLength={14}
                value={cpf}
                onChange={(e) => setCpf(e.target.value)}
                className="w-full p-2.5 text-sm border rounded-lg focus:ring-2 focus:ring-amber-500 outline-none text-gray-800"
              />
            </div>

            <button
              onClick={handleGeneratePix}
              disabled={isLoading || !cpf}
              className="w-full bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white font-bold py-3 rounded-lg transition-colors flex items-center justify-center gap-2 shadow-sm"
            >
              {isLoading ? "Gerando Código Pix..." : "Gerar QR Code Pix"}
            </button>
          </div>
        ) : (
          
          /* QR CODE + ESTATUTO DE AGUARDANDO PAGAMENTO */
          <div className="bg-white p-5 rounded-lg border shadow-sm flex flex-col items-center gap-4">
            <div className="text-center">
              <span className="bg-green-100 text-green-800  font-semibold px-2.5 py-0.5 rounded-full inline-flex items-center gap-1.5">
                <span className="w-2 h-2 rounded-full bg-green-500 animate-pulse"></span>
                Aguardando Pagamento
              </span>
              <p className="text-sm text-gray-600 mt-2">
                Assim que pagar no app do banco, esta tela atualizará automaticamente.
              </p>
            </div>

            {/* QR Code */}
            <div className="bg-white p-2 border-2 border-dashed border-gray-300 rounded-xl">
              <img
                src={`data:image/jpeg;base64,${pixData.qrCode}`}
                alt="QR Code Pix"
                className="w-56 h-56 object-contain"
              />
            </div>

            {/* Copia e Cola */}
            <div className="w-full">
              <label className="block  font-medium text-gray-600 mb-1 text-center">
                Ou copie a chave abaixo:
              </label>
              <div className="flex items-center gap-2">
                <input
                  type="text"
                  readOnly
                  value={pixData.copyPaste}
                  className="w-full text-xs p-2.5 border rounded bg-gray-50 text-gray-600 font-mono focus:outline-none"
                />
                <button
                  onClick={copyToClipboard}
                  className="bg-emerald-600 hover:bg-emerald-700 text-white font-bold px-4 py-2.5 text-xs rounded transition-colors whitespace-nowrap shadow-sm"
                >
                  {copied ? "Copiado! ✓" : "Copiar"}
                </button>
              </div>
            </div>
          </div>
        )}

      </div>
    </div>
  );
}