<?php

namespace App\Http\Controllers;

use Illuminate\Http\Request;
use Illuminate\Support\Facades\Http;
use Inertia\Inertia;

class TextoToImageController extends Controller
{
    private const MODEL = 'black-forest-labs/flux-3-image';
    private const PRECO_USD = ['768sq' => 0.041, '1k' => 0.048, '1.5k' => 0.07, '2k' => 0.10, '4k' => 0.607];

    public function index()
    {
        return Inertia::render('TextoToImage/Index');
    }

    public function gerar(Request $request)
    {
        $grounding = filter_var(
            $request->input('grounding', false),
            FILTER_VALIDATE_BOOLEAN
        );

        $d = $request->validate([
            'prompt' => 'required|string|min:5',
            'resolution' => 'in:768sq,1k,1.5k,2k,4k',
            'aspect_ratio' => 'nullable|string',
            'grounding' => 'nullable',
            'seed' => 'nullable|integer',
        ]);


        return $this->chamar([
            'prompt' => $d['prompt'],
            'resolution' => $d['resolution'] ?? '1k',
            'aspect_ratio' => $d['aspect_ratio'] ?? '4:5',
            'grounding' => $grounding,
            'safety_tolerance' => 2,
            'seed' => $d['seed'] ?? null,
        ]);
    }

    public function editar(Request $request)
    {

        $grounding = filter_var(
            $request->input('grounding', false),
            FILTER_VALIDATE_BOOLEAN
        );

        $d = $request->validate([
            'prompt' => 'required|string|min:5',
            'image' => 'required|file|image|max:20480',
            'resolution' => 'in:768sq,1k,1.5k,2k,4k',
            'grounding' => 'nullable',
            'seed' => 'nullable|integer',
        ]);
        return $this->chamar([
            'prompt' => $d['prompt'],
            'images' => [$this->toBase64($request->file('image'))],
            'resolution' => $d['resolution'] ?? '1k',
            'aspect_ratio' => 'auto',
            'grounding' => $grounding,
            'safety_tolerance' => 2,
            'seed' => $d['seed'] ?? null,
        ]);
    }

    public function combinar(Request $request)
    {
        $d = $request->validate([
            'prompt' => 'required|string|min:5',
            'images' => 'required|array|min:2|max:10',
            'images.*' => 'file|image|max:20480',
            'resolution' => 'in:768sq,1k,1.5k,2k,4k',
            'aspect_ratio' => 'nullable|string',
        ]);
        $imgs = collect($request->file('images'))->map(fn($f) => $this->toBase64($f))->values()->all();
        return $this->chamar([
            'prompt' => $d['prompt'],
            'images' => $imgs,
            'resolution' => $d['resolution'] ?? '1k',
            'aspect_ratio' => $d['aspect_ratio'] ?? '4:5',
            'grounding' => false,
            'safety_tolerance' => 2,
        ]);
    }

    private function chamar(array $input)
    {

        $input = array_filter($input, fn($v) => $v !== null);
        $r = Http::withToken(env('REPLICATE_API_TOKEN'))
            ->post('https://api.replicate.com/v1/models/' . self::MODEL . '/predictions', ['input' => $input]);
        if (!$r->successful()) return response()->json(['error' => 'Falha Replicate', 'details' => $r->json()], 500);
        $p = $r->json();

        return response()->json([
            'replicate_id' => $p['id'],
            'output_base64_or_url' => $p['output'] ?? null,
            'status' => $p['status'],
            'custo_estimado_usd' => self::PRECO_USD[$input['resolution'] ?? '1k'],
        ]);
    }

    /**
     * Consulta o status de uma previsão no Replicate.
     */
    public function status(string $id)
    {
        $response = Http::withToken(env('REPLICATE_API_TOKEN'))
            ->get("https://api.replicate.com/v1/predictions/{$id}");

        return response()->json($response->json(), $response->status());
    }

    private function toBase64($file): string
    {
        return "data:" . $file->getMimeType() . ";base64," . base64_encode(file_get_contents($file->getRealPath()));
    }
}
