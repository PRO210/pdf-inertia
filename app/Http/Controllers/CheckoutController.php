<?php

namespace App\Http\Controllers;

use App\Models\CreditUsage;
use App\Models\Payment;
use App\Models\User;
use Illuminate\Support\Facades\Log;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Inertia\Inertia;
use MercadoPago\Client\Payment\PaymentClient;
use MercadoPago\Client\Preference\PreferenceClient;
use MercadoPago\Exceptions\MPApiException;
use MercadoPago\MercadoPagoConfig;

class CheckoutController extends Controller
{

    protected $user, $payment;

    public function __construct(User $user, Payment $payment)
    {
        $this->user = $user;
        $this->payment = $payment;
    }

    public function index(Request $request)
    {
        return Inertia::render('MercadoPago/Index');
    }

    /**
     * Cria uma Preferência no Mercado Pago e salva os itens na tabela 'payments'.
     */
    public function create(Request $request)
    {
        // 1. VERIFICAÇÃO DE AUTENTICAÇÃO
        $userId = Auth::id();

        if (!$userId) {
            return response()->json([
                'error' => 'É necessário estar autenticado para realizar esta operação.',
                'message' => 'Usuário não autenticado.'
            ], 401);
        }

        // 2. Configuração do Mercado Pago
        $accessToken = env('APP_ENV') === 'production'
            ? env('VITE_APP_MP_PROD_TOKEN')
            : env('VITE_APP_MP_TEST_TOKEN');


        MercadoPagoConfig::setAccessToken($accessToken);

        // 3. Validação dos dados (agora só 1 item)
        $item = $request->input('items.0'); // Pega o primeiro item do array

        $validated = validator([
            'item' => $item,
            'payer' => $request->input('payer'),
            'type' => $request->input('type'),
        ], [
            'item.title' => 'required|string|max:255',
            'item.quantity' => 'required|integer|min:1',
            'item.unit_price' => 'required|numeric|min:0.01',
            'item.currency_id' => 'required|string|size:3',
            'payer.name' => 'required|string|max:255',
            'payer.email' => 'required|email',
            'type' => 'required|string|in:mensalidade,extra', // Validação extra de segurança
        ])->validate();


        $client = new PreferenceClient();

        try {

            // 5. Salvando o Item na Tabela 'payments'
            $payment = Payment::create([
                'preference_id'      => null,
                'user_id'            => $userId,
                'description'        => $validated['item']['title'],
                'quantity'           => $validated['item']['quantity'],
                'unit_price'         => $validated['item']['unit_price'],
                'type'               => $validated['type'],
                'status'             => 'pending',
                'date_created'       => now(),
                'date_of_expiration' => null,
            ]);

            // 6. Criar a preferência no Mercado Pago
            $preference = $client->create([
                "items" => [
                    [
                        "title" => $validated['item']['title'],
                        "quantity" => $validated['item']['quantity'],
                        "unit_price" => $validated['item']['unit_price'],
                        "currency_id" => $validated['item']['currency_id'],
                    ]
                ],
                "payer" => $validated['payer'],
                "external_reference" => (string) $payment->id,
                // "notification_url" => url('https://addb-2804-11ec-2090-7a21-a98b-905f-8b61-2fed.ngrok/webhooks/mercadopago'),
                "notification_url" => url('https://pdfeditor.proandre.com.br/webhooks/mercadopago'),
                "back_urls" => [
                    "success" => route('pagamento.retorno'),
                    "failure" => route('pagamento.retorno'),
                    "pending" => route('pagamento.retorno'),
                    // "success" => url('https://addb-2804-11ec-2090-7a21-a98b-905f-8b61-2fed.ngrok/pagamento.retorno'),
                    // "failure" => url('https://addb-2804-11ec-2090-7a21-a98b-905f-8b61-2fed.ngrok/pagamento.retorno'),
                    // "pending" => url('https://addb-2804-11ec-2090-7a21-a98b-905f-8b61-2fed.ngrok/pagamento.retorno'),
                ],
                "auto_return" => "approved",
            ]);

            // 7. Atualizar registro local com preference_id
            $payment->update([
                'preference_id' => $preference->id,
            ]);

            // 8. Retorno de Sucesso
            return response()->json([
                'success' => true,
                'message' => 'Preferência criada e item salvo com sucesso.',
                'preferenceId' => $preference->id,
                'preferenceUrl' => $preference->init_point
            ]);
        } catch (MPApiException $e) {
            return response()->json([
                'error' => 'Erro ao criar preferência no Mercado Pago.',
                'details' => $e->getMessage(),
                'status' => $e->getApiResponse()?->getStatusCode() ?? 400,
            ], 400);
        }
    }

    /**
     * Cria uma Preferência de PIX no Mercado Pago e salva os itens na tabela 'payments'.
     */
    public function createPixPayment(Request $request)
    {
        // 1. Autenticação
        $userId = Auth::id();

        if (!$userId) {
            return response()->json(['error' => 'Usuário não autenticado.'], 401);
        }

        // 2. Configuração do SDK
        $accessToken = env('APP_ENV') === 'production'
            ? env('VITE_APP_MP_PROD_TOKEN')
            : env('VITE_APP_MP_TEST_TOKEN');

        MercadoPagoConfig::setAccessToken($accessToken);

        // 3. Validação dos Dados
        $item = $request->input('items.0');

        $validated = validator([
            'item'  => $item,
            'payer' => $request->input('payer'),
            'type'  => $request->input('type'),
        ], [
            'item.title'      => 'required|string|max:255',
            'item.quantity'   => 'required|integer|min:1',
            'item.unit_price' => 'required|numeric|min:0.01',
            'payer.name'      => 'required|string|max:255',
            'payer.email'     => 'required|email',
            'type'            => 'required|string|in:mensalidade,extra',
        ])->validate();

        // 4. Salva o registro inicial no banco
        $payment = Payment::create([
            'user_id'            => $userId,
            'description'        => $validated['item']['title'],
            'quantity'           => $validated['item']['quantity'],
            'unit_price'         => $validated['item']['unit_price'],
            'type'               => $validated['type'],
            'status'             => 'pending',
            'date_created'       => now(),
        ]);

        // 5. Instancia o PaymentClient para Pagamento Transparente
        $client = new PaymentClient();

        try {
            $totalAmount = (float) ($validated['item']['quantity'] * $validated['item']['unit_price']);

            $cpf = preg_replace('/[^0-9]/', '', $request->input('payer.cpf', '12345678909'));

            // Criação da transação via PIX
            $mpPayment = $client->create([
                "transaction_amount"  => $totalAmount,
                "description"         => $validated['item']['title'],
                "payment_method_id"   => "pix",
                "external_reference"  => (string) $payment->id,
                // "notification_url" => url('https://8a51-2804-11ec-2090-7a21-a98b-905f-8b61-2fed.ngrok-free.app/webhooks/mercadopago'),
                "notification_url"    => url('https://pdfeditor.proandre.com.br/webhooks/mercadopago'),
                "payer"               => [
                    "email"      => $validated['payer']['email'],
                    "first_name" => $validated['payer']['name'],
                    "identification" => [
                        "type"   => "CPF",
                        "number" => $cpf
                        // O preg_replace remove pontos e traços automaticamente
                    ]
                ]
            ]);

            // 6. Atualiza o banco local com o ID retornado do Mercado Pago
            $payment->update([
                'preference_id' => (string) $mpPayment->id,
            ]);

            // 7. Retorna os dados do Pix para a interface (Frontend)
            return response()->json([
                'success'          => true,
                'paymentId'        => $mpPayment->id,
                'qrCode'           => $mpPayment->point_of_interaction->transaction_data->qr_code_base64, // Imagem em Base64
                'qrCodeCopyPaste'  => $mpPayment->point_of_interaction->transaction_data->qr_code,        // Chave "Copia e Cola"
                'ticketUrl'        => $mpPayment->point_of_interaction->transaction_data->ticket_url,
            ]);
        } catch (MPApiException $e) {

            $apiResponse = $e->getApiResponse();

            return response()->json([
                'error'   => 'Erro ao gerar Pix no Mercado Pago.',
                'details' => $e->getMessage(),
                'mp_error_data' => $apiResponse ? $apiResponse->getContent() : null,
            ], 400);
        }
    }

    // public function checkPaymentStatus(int $id)
    // {
    //     $userId = Auth::id();
    //     if (!$userId) {
    //         return response()->json(['error' => 'Não autorizado'], 401);
    //     }

    //     $accessToken = env('APP_ENV') === 'production'
    //         ? env('VITE_APP_MP_PROD_TOKEN')
    //         : env('VITE_APP_MP_TEST_TOKEN');

    //     MercadoPagoConfig::setAccessToken($accessToken);

    //     $client = new PaymentClient();

    //     try {
    //         // Busca os dados atualizados do pagamento na API do MP
    //         $mpPayment = $client->get((int) $id);

    //         // Opcional: Atualiza o status local no seu banco de dados
    //         $payment = Payment::where('preference_id', (string) $id)->first();
    //         if ($payment && $payment->status !== $mpPayment->status) {
    //             $payment->update(['status' => $mpPayment->status]);
    //         }

    //         return response()->json([
    //             'status' => $mpPayment->status // Retorna 'pending', 'approved', 'rejected', etc.
    //         ]);
    //     } catch (\Exception $e) {
    //         return response()->json(['error' => 'Erro ao consultar status'], 500);
    //     }
    // }

    public function checkPaymentStatus($id)
    {
        $userId = Auth::id();
        if (!$userId) {
            return response()->json(['error' => 'Não autorizado'], 401);
        }

        // Busca no SEU banco de dados pelo ID do Mercado Pago (ou pelo ID da tabela)
        $payment = Payment::where('preference_id', (string) $id)
            ->where('user_id', $userId)
            ->first();

        if (!$payment) {
            return response()->json(['status' => 'pending']);
        }

        // Retorna o status que O SEU WEBHOOK gravou no banco local!
        return response()->json([
            'status' => $payment->status // 'pending', 'approved', etc.
        ]);
    }



    /* 
    * Calcula a data de expiração do plano para garantir se vai haver soma de tempo ou início
    */
    private function calculateExpirationDate($userId, $type, $quantity)
    {
        // Se não for mensalidade, não precisa de data de expiração
        if ($type !== 'mensalidade') {
            return null;
        }

        $now = now();

        // Busca o último pagamento que ainda é válido (mensalidade aprovada ou pendente)
        $lastActivePayment = Payment::where('user_id', $userId)
            ->where('type', 'mensalidade')
            ->whereIn('status', ['approved'])
            ->where('date_of_expiration', '>', $now)
            ->orderBy('date_of_expiration', 'desc')
            ->first();

        // Define o ponto de partida: se houver ativo, usa a expiração dele. Se não, usa agora.
        $startDate = $lastActivePayment ? $lastActivePayment->date_of_expiration : $now;

        // Retorna a nova data somando os meses da quantidade comprada
        return $startDate->addMonths((int)$quantity);
    }

    /**
     * Processa as notificações de webhook do Mercado Pago.
     */

    public function webhook(Request $request)
    {
        // 1. Configuração do Token de Acesso (Teste ou Produção)
        $accessToken = env('APP_ENV') === 'production'
            ? env('VITE_APP_MP_PROD_TOKEN')
            : env('VITE_APP_MP_TEST_TOKEN');


        MercadoPagoConfig::setAccessToken($accessToken);

        // Log para depuração do payload recebido
        Log::info('Webhook Recebido:', ['payload_completo' => $request->all()]);

        // 2. Extração do Tópico e ID do Pagamento
        $topic = $request->input('topic') ?? $request->input('type');
        $resourceId = $request->input('id') ?? $request->input('data.id');

        if ($topic !== 'payment' || !$resourceId) {
            Log::warning('Webhook ignorado (Tópico ou ID ausente):', [
                'topic' => $topic,
                'id' => $resourceId
            ]);
            return response()->json(['status' => 'ok']);
        }

        sleep(10);

        try {
            // 3. Busca os detalhes completos do pagamento na API do Mercado Pago
            $client = new PaymentClient();
            $mpPayment = $client->get($resourceId);

            // 4. Pegando o external_reference (id do seu registro local)
            $externalReference = $mpPayment->external_reference ?? null;

            if (!$externalReference) {
                Log::error('External_reference ausente no pagamento', [
                    'payment_id_mp' => $resourceId,
                    'payment_object' => $mpPayment
                ]);
                return response()->json(['error' => 'external_reference ausente'], 400);
            }

            // 5. Atualiza o status no DB usando o ID interno com retries
            $paymentId = (int) $externalReference;
            $newStatus = $this->mapMercadoPagoStatus($mpPayment->status);
            $maxRetries = 3;
            $attempt = 0;
            $updated = false;

            $dateApproved = null;
            if (isset($mpPayment->date_approved)) {
                $dateApproved = \Carbon\Carbon::parse($mpPayment->date_approved)->format('Y-m-d H:i:s');
            }


            while ($attempt < $maxRetries && !$updated) {
                $payment = Payment::find($paymentId);

                if ($payment) {
                    // $payment->update([
                    //     'status' => $newStatus,
                    //     'payment_id' => $resourceId,
                    //     'date_approved' => $mpPayment->date_approved ?? null,
                    // ]);
                    // 1. Preparar dados base
                    $updateData = [
                        'status'        => $newStatus,
                        'payment_id'    => (string) $resourceId,
                        'date_approved' => $dateApproved ?? now()->format('Y-m-d H:i:s'),
                    ];

                    // 2. Lógica de empilhamento (Apenas no momento da aprovação)
                    if ($newStatus === 'approved' && $payment->status !== 'approved' && $payment->type === 'mensalidade') {

                        // Busca o último aprovado que ainda não expirou
                        $lastApproved = Payment::where('user_id', $payment->user_id)
                            ->where('type', 'mensalidade')
                            ->where('status', 'approved')
                            ->where('id', '!=', $payment->id)
                            ->where('date_of_expiration', '>', now())
                            ->orderBy('date_of_expiration', 'desc')
                            ->first();

                        // Se existe um plano ativo, a nova data começa onde a outra termina
                        $startDate = $lastApproved ? $lastApproved->date_of_expiration : now();

                        // Adiciona a quantidade de meses comprada ao ponto de partida
                        $updateData['date_of_expiration'] = $startDate->addMonths((int)$payment->quantity);
                    }

                    // 3. Atualiza o banco de dados
                    $payment->update($updateData);

                    $updated = true;
                    Log::info('Pagamento atualizado com sucesso.', [
                        'payment_id_local' => $paymentId,
                        'payment_id_mp' => $resourceId,
                        'status_mp' => $mpPayment->status,
                        'status_db' => $newStatus,
                        'attempt' => $attempt + 1
                    ]);
                } else {
                    $attempt++;
                    Log::warning("Pagamento não encontrado no DB, retry #$attempt em 10s", [
                        'external_reference' => $externalReference,
                        'payment_id_mp' => $resourceId
                    ]);
                    sleep(10); // espera 1 minuto antes de tentar novamente
                }
            }

            if (!$updated) {
                Log::error('Falha ao atualizar pagamento após várias tentativas.', [
                    'external_reference' => $externalReference,
                    'payment_id_mp' => $resourceId
                ]);
            }

            return response()->json(['status' => 'received']);
        } catch (MPApiException $e) {
            Log::error('Erro na API do Mercado Pago (MPApiException):', [
                'payment_id' => $resourceId,
                'status' => $e->getApiResponse()?->getStatusCode(),
                'response' => $e->getApiResponse()?->getContent()
            ]);
            return response()->json(['error' => 'Erro ao processar notificação'], 500);
        } catch (\Exception $e) {
            Log::error('Erro interno desconhecido no webhook:', ['erro' => $e->getMessage()]);
            return response()->json(['error' => 'Erro interno do servidor'], 500);
        }
    }

    /**
     * Mapeia os status do Mercado Pago para os status internos.
     */
    protected function mapMercadoPagoStatus(string $mpStatus): string
    {
        return match ($mpStatus) {
            'approved' => 'approved',
            'in_process' => 'pending',
            'rejected', 'cancelled' => 'cancelled',
            'refunded' => 'refunded',
            'charged_back' => 'charged_back',
            default => 'pending',
        };
    }


    /**
     * Sincroniza um pagamento específico (opcional) e sempre retorna a lista completa.
     * GET /pagamentos/sincronizar/{preferenceId?}
     */
    // public function sincronizar(Request $request, $preferenceId = null)
    // {
    //     $updated = false;
    //     $updatedPaymentId = null;
    //     $messages = [];
    //     $user = $request->user();

    //     if ($preferenceId) {
    //         // Tenta encontrar o pagamento local
    //         $payment = Payment::where('preference_id', $preferenceId)->first();

    //         if ($payment) {
    //             // Exemplo: atualizar status recebido via query string (opcional)
    //             // Você pode também chamar a API do Mercado Pago aqui para confirmar status verdadeiro.
    //             if ($request->has('status')) {
    //                 $payment->status = $request->input('status');
    //             } else {
    //                 // Se quiser, consulte a API do Mercado Pago aqui e atualize $payment->status conforme retorno.
    //                 // Ex: $mpStatus = $this->consultaMercadoPago($preferenceId);
    //                 // $payment->status = $mpStatus ?? $payment->status;
    //             }

    //             $payment->save();
    //             $updated = true;
    //             $updatedPaymentId = $payment->id;
    //             $messages[] = "Pagamento com preference_id {$preferenceId} atualizado.";
    //         } else {
    //             $messages[] = "Pagamento com preference_id {$preferenceId} não encontrado localmente.";
    //             // Opcional: criar registro local a partir dos dados do request
    //             // Payment::create([...]);
    //         }
    //     } else {
    //         $messages[] = "Nenhum preference_id informado — retornando apenas a lista.";
    //     }

    //     // Retorna apenas os pagamentos do usuário logado
    //     $payments = Payment::where('user_id', $user->id)
    //         ->orderBy('created_at', 'desc')
    //         ->get();

    //     // Saídas (Gastos de créditos)
    //     $creditUsages = CreditUsage::where('user_id', $user->id)
    //         ->orderBy('created_at', 'desc')
    //         ->get();

    //     $wallet = collect();

    //     $wallet = $wallet->merge(
    //         $payments->map(fn($p) => [
    //             'id' => $p->id,
    //             'preference_id' => $p->preference_id,
    //             'type' => 'entrada',
    //             'updated' => $updated,
    //             'updated_payment_id' => $updatedPaymentId,
    //             'messages' => $messages,
    //             'amount' => $p->quantity * $p->unit_price,
    //             'description' => $p->description,
    //             'created_at' => $p->created_at,
    //             'status' => $p->status,
    //         ])
    //     );

    //     $wallet = $wallet->merge(
    //         $creditUsages->map(fn($u) => [
    //             'id' => $u->id,
    //             'type' => 'saida',
    //             'amount' => $u->cost,
    //             'description' => $u->description,
    //             'created_at' => $u->created_at,
    //         ])
    //     );

    //     $wallet = $wallet->sortByDesc('created_at')->values();

    //     // 1. Calcular o Total de Entradas (Pagamentos)
    //     $totalEntradas = $payments->sum(function ($p) {
    //         // Certifique-se de que a lógica de cálculo aqui corresponde à lógica no mapeamento da carteira
    //         // return $p->quantity * $p->unit_price;
    //         return $p->status === 'approved' ? ($p->quantity * $p->unit_price) : 0;
    //     });

    //     // 2. Calcular o Total de Gastos (Saídas/Usos de Crédito)
    //     $totalGastos = $creditUsages->sum('cost');

    //     // 3. Calcular o Saldo Restante
    //     $saldoRestante = $totalEntradas - $totalGastos;

    //     // transforma a collection em paginação
    //     $page = (int) ($request->get('page') ?: 1);
    //     $perPage = 5;

    //     $paginator = new \Illuminate\Pagination\LengthAwarePaginator(
    //         $wallet->slice(($page - 1) * $perPage, $perPage)->values(),
    //         $wallet->count(),
    //         $perPage,
    //         $page,
    //         ['path' => request()->url()]
    //     );

    //     return response()->json([
    //         'updated' => $updated,
    //         'messages' => $messages,
    //         'wallet' => $paginator->toArray(),
    //         'resumo_carteira' => [
    //             'total_entradas' => $totalEntradas,
    //             'total_gastos' => $totalGastos,
    //             'saldo_restante' => $saldoRestante,
    //         ]
    //     ]);
    // }
    public function sincronizar(Request $request, $preferenceId = null)
    {
        $updated = false;
        $updatedPaymentId = null;
        $messages = [];
        $user = $request->user();

        if ($preferenceId) {
            $payment = Payment::where('preference_id', $preferenceId)->first();

            if ($payment) {
                if ($request->has('status')) {
                    $payment->status = $request->input('status');
                }

                $payment->save();
                $updated = true;
                $updatedPaymentId = $payment->id;
                $messages[] = "Pagamento com preference_id {$preferenceId} atualizado.";
            } else {
                $messages[] = "Pagamento com preference_id {$preferenceId} não encontrado localmente.";
            }
        } else {
            $messages[] = "Nenhum preference_id informado — retornando apenas a lista.";
        }

        // Retorna apenas os pagamentos do usuário logado
        $payments = Payment::where('user_id', $user->id)
            ->orderBy('created_at', 'desc')
            ->get();

        // Saídas (Gastos de créditos)
        $creditUsages = CreditUsage::where('user_id', $user->id)
            ->orderBy('created_at', 'desc')
            ->get();

        $wallet = collect();

        // 1. Mapeia as ENTRADAS
        $wallet = $wallet->merge(
            $payments->map(fn($p) => [
                'id' => $p->id,
                'preference_id' => $p->preference_id,
                'type' => 'entrada',
                'updated' => $updated,
                'updated_payment_id' => $updatedPaymentId,
                'messages' => $messages,
                'amount' => $p->quantity * $p->unit_price,
                'description' => $p->description,
                'created_at' => $p->created_at,
                'status' => $p->status,
            ])
        );

        // 2. Mapeia os GASTOS COMUNS (CreditUsage)
        $wallet = $wallet->merge(
            $creditUsages->map(fn($u) => [
                'id' => $u->id,
                'type' => 'saida',
                'amount' => $u->cost,
                'description' => $u->description,
                'created_at' => $u->created_at,
                'status' => 'approved', // Considerando que todos os usos de crédito são aprovados
            ])
        );

        // 3. Mapeia MENSALIDADES VIGENTES/PASSADAS como SAÍDAS
        // Consideramos mensalidades aprovadas cuja data já chegou/passou (mês atual ou anterior)
        $mensalidadesGastos = $payments->filter(function ($p) {
            $isMensalidade = $p->type === 'mensalidade'; // Assumindo coluna/atributo 'type' no Payment
            $isAprovado = $p->status === 'approved';

            // Checa se a data da mensalidade NÃO é de um mês futuro
            // Ex: se criada no mês atual ou passado, já conta como gasto
            $naoEhFuturo = $p->created_at->startOfMonth()->lte(now()->startOfMonth());

            return $isMensalidade && $isAprovado && $naoEhFuturo;
        });

        $wallet = $wallet->merge(
            $mensalidadesGastos->map(fn($m) => [
                'id' => 'sub_' . $m->id,
                'type' => 'saida',
                'amount' => $m->quantity * $m->unit_price,
                'description' => "Cobrança de Mensalidade: " . $m->description,
                'status' => 'approved',
                'created_at' => $m->created_at,
            ])
        );

        $wallet = $wallet->sortByDesc('created_at')->values();

        // --- CÁLCULOS DO RESUMO ---

        // 1. Total Entradas (Apenas aprovados)
        $totalEntradas = $payments->sum(function ($p) {
            return $p->status === 'approved' ? ($p->quantity * $p->unit_price) : 0;
        });

        // 2. Total Gastos (Créditos avulsos + Mensalidades dos meses vigentes/passados)
        $gastosCredito = $creditUsages->sum('cost');
        $gastosMensalidades = $mensalidadesGastos->sum(fn($m) => $m->quantity * $m->unit_price);

        $totalGastos = $gastosCredito + $gastosMensalidades;

        // 3. Saldo Restante
        $saldoRestante = $totalEntradas - $totalGastos;

        // Paginação
        $page = (int) ($request->get('page') ?: 1);
        $perPage = 5;

        $paginator = new \Illuminate\Pagination\LengthAwarePaginator(
            $wallet->slice(($page - 1) * $perPage, $perPage)->values(),
            $wallet->count(),
            $perPage,
            $page,
            ['path' => request()->url()]
        );

        return response()->json([
            'updated' => $updated,
            'messages' => $messages,
            'wallet' => $paginator->toArray(),
            'resumo_carteira' => [
                'total_entradas' => $totalEntradas,
                'total_gastos' => $totalGastos,
                'saldo_restante' => $saldoRestante,
            ]
        ]);
    }


    public function storeManual(Request $request)
    {
        // Validação dos dados vindos do formulário manual
        $validated = $request->validate([
            'user_id'    => 'required|exists:users,id',
            'description' => 'required|string',
            'quantity'   => 'required|integer|min:1',
            'unit_price' => 'required|numeric',
            'type'       => 'required|string', // Ex: 'mensalidade'
            'status'     => 'required|string',
        ]);

        // Criação seguindo o seu padrão original
        $payment = \App\Models\Payment::create([
            'preference_id'      => 'MANUAL-' . strtoupper(uniqid()),
            'user_id'            => $validated['user_id'],
            'description'        => $validated['description'],
            'quantity'           => (int)$validated['quantity'],
            'unit_price'         => $validated['unit_price'],
            'type'               => $validated['type'],
            'status'             => $validated['status'],
            'date_created'       => now(),
            'date_of_expiration' => $validated['type'] === 'mensalidade'
                ? now()->addMonths((int)$validated['quantity'])
                : null,
        ]);

        return back()->with('success', 'Pagamento manual registrado!');
    }

    /**
     * Remove uma intenção de compra (pagamento pendente).
     */
    public function destroy($id)
    {
        try {
            $payment = Payment::findOrFail($id);

            // Opcional: Impedir de deletar se já estiver aprovado
            if ($payment->status === 'approved') {
                return back()->with('error', 'Não é possível apagar um pagamento já aprovado.');
            }

            $payment->delete();

            return back()->with('success', 'Intenção de compra removida com sucesso!');
        } catch (\Exception $e) {
            return back()->with('error', 'Erro ao tentar remover o registro.');
        }
    }

    /* 
    *
     */
}
