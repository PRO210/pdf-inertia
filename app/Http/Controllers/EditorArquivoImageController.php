<?php

namespace App\Http\Controllers;

use Inertia\Inertia;

class EditorArquivoImageController extends Controller
{
    /**
     * Exibe o editor de arquivos de imagem.
     */
    public function index()
    {
        return Inertia::render('EditorArquivoImage/Index');
    }
}