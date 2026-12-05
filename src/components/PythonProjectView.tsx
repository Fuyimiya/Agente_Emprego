import { useMemo, useState } from 'react';
import { Check, Copy, Download, FileCode2 } from 'lucide-react';
import type { ProfileConfig } from '../types';
import { buildPythonProjectFiles, downloadPythonProjectZip } from '../utils/pythonGenerator';

interface PythonProjectViewProps {
  profile: ProfileConfig;
}

export function PythonProjectView({ profile }: PythonProjectViewProps) {
  const files = useMemo(() => buildPythonProjectFiles(profile), [profile]);
  const [selectedPath, setSelectedPath] = useState<string>('main.py');
  const [copiedPath, setCopiedPath] = useState<string | null>(null);
  const [downloading, setDownloading] = useState(false);

  const activeFile = files.find((f) => f.path === selectedPath) ?? files[0];
  const lines = activeFile.content.split('\n');

  async function handleCopy() {
    try {
      await navigator.clipboard.writeText(activeFile.content);
      setCopiedPath(activeFile.path);
      setTimeout(() => setCopiedPath(null), 2000);
    } catch {
      // Clipboard API indisponível no contexto
    }
  }

  async function handleDownloadZip() {
    setDownloading(true);
    try {
      await downloadPythonProjectZip(profile);
    } finally {
      setDownloading(false);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 border-b border-slate-200 pb-5 sm:flex-row sm:items-end sm:justify-between">
        <div className="max-w-2xl">
          <h2 className="text-xl font-semibold tracking-tight text-slate-900">
            Código-Fonte em Python para Portfólio
          </h2>
          <p className="mt-1 text-sm text-slate-600">
            Projeto completo gerado dinamicamente com os critérios do seu perfil ({profile.nome_perfil}),
            organizado em módulos para web scraping, deduplicação em SQLite e avaliação com Google Gemini.
          </p>
        </div>

        <button
          type="button"
          onClick={handleDownloadZip}
          disabled={downloading}
          className="inline-flex items-center justify-center gap-2 rounded-lg bg-blue-700 px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-blue-800 disabled:opacity-60 whitespace-nowrap shrink-0 cursor-pointer"
        >
          <Download className="h-4 w-4" />
          <span>{downloading ? 'Compactando...' : 'Baixar Projeto (.zip)'}</span>
        </button>
      </div>

      {/* Mapa das 4 habilidades */}
      <div className="grid grid-cols-1 gap-px overflow-hidden rounded-lg border border-slate-200 bg-slate-200 sm:grid-cols-2 lg:grid-cols-4">
        <div className="bg-white p-4">
          <p className="text-xs font-medium text-slate-500">01. Web Scraping</p>
          <p className="mt-1 font-mono text-sm font-semibold text-slate-900">scraper.py</p>
          <p className="mt-1 text-xs text-slate-600">
            Requisições HTTP com requests, extração HTML com BeautifulSoup e parser de salários em R$.
          </p>
        </div>
        <div className="bg-white p-4">
          <p className="text-xs font-medium text-slate-500">02. Banco de Dados</p>
          <p className="mt-1 font-mono text-sm font-semibold text-slate-900">database.py</p>
          <p className="mt-1 text-xs text-slate-600">
            Tabela SQLite com índice único por hash de URL para nunca repetir uma vaga já coletada.
          </p>
        </div>
        <div className="bg-white p-4">
          <p className="text-xs font-medium text-slate-500">03. Boas Práticas</p>
          <p className="mt-1 font-mono text-sm font-semibold text-slate-900">config.py · filters.py</p>
          <p className="mt-1 text-xs text-slate-600">
            Separação por responsabilidades, dataclasses imutáveis, type hints e normalização sem acentos.
          </p>
        </div>
        <div className="bg-white p-4">
          <p className="text-xs font-medium text-slate-500">04. IA Generativa</p>
          <p className="mt-1 font-mono text-sm font-semibold text-slate-900">ai_evaluator.py</p>
          <p className="mt-1 text-xs text-slate-600">
            Integração com google-genai e schema Pydantic retornando veredito e justificativa.
          </p>
        </div>
      </div>

      {/* Explorador de arquivos e visualizador de código */}
      <div className="grid grid-cols-1 overflow-hidden rounded-lg border border-slate-200 bg-white lg:grid-cols-[260px_1fr]">
        <aside className="border-b border-slate-200 bg-slate-50/70 p-3 lg:border-b-0 lg:border-r">
          <p className="px-2 pb-2 text-xs font-medium text-slate-500">
            Arquivos do projeto ({files.length})
          </p>
          <nav className="space-y-1">
            {files.map((file) => {
              const isSelected = file.path === activeFile.path;
              return (
                <button
                  key={file.path}
                  type="button"
                  onClick={() => setSelectedPath(file.path)}
                  className={`flex w-full items-center justify-between gap-2 rounded-md px-2.5 py-2 text-left text-xs transition-colors cursor-pointer ${
                    isSelected
                      ? 'bg-white font-semibold text-blue-700 shadow-xs ring-1 ring-slate-200'
                      : 'text-slate-700 hover:bg-slate-100'
                  }`}
                >
                  <span className="flex items-center gap-2 truncate font-mono">
                    <FileCode2 className="h-3.5 w-3.5 shrink-0 text-slate-400" />
                    <span className="truncate">{file.path}</span>
                  </span>
                  <span className="shrink-0 text-[11px] font-normal text-slate-400">
                    {file.skill.split(' ')[0]}
                  </span>
                </button>
              );
            })}
          </nav>
        </aside>

        <div className="flex min-w-0 flex-col bg-slate-950 text-slate-100">
          <div className="flex items-center justify-between gap-4 border-b border-slate-800 px-4 py-2.5">
            <div className="flex min-w-0 items-center gap-2 text-xs">
              <span className="font-mono font-medium text-slate-100 truncate">{activeFile.path}</span>
              <span className="text-slate-600" aria-hidden="true">·</span>
              <span className="text-slate-400 truncate">{activeFile.title}</span>
              <span className="text-slate-600" aria-hidden="true">·</span>
              <span className="font-mono text-slate-500 tabular-nums shrink-0">{lines.length} linhas</span>
            </div>

            <button
              type="button"
              onClick={handleCopy}
              className="inline-flex items-center gap-1.5 rounded-md border border-slate-700 bg-slate-900 px-2.5 py-1 text-xs font-medium text-slate-200 transition-colors hover:bg-slate-800 whitespace-nowrap shrink-0 cursor-pointer"
            >
              {copiedPath === activeFile.path ? (
                <>
                  <Check className="h-3.5 w-3.5 text-emerald-400" />
                  <span>Copiado</span>
                </>
              ) : (
                <>
                  <Copy className="h-3.5 w-3.5 text-slate-400" />
                  <span>Copiar arquivo</span>
                </>
              )}
            </button>
          </div>

          <div className="max-h-[540px] overflow-auto p-4 font-mono text-[13px] leading-relaxed">
            <table className="w-full border-collapse">
              <tbody>
                {lines.map((line, idx) => (
                  <tr key={idx} className="hover:bg-slate-900/70">
                    <td className="w-10 select-none pr-4 text-right text-xs text-slate-600 tabular-nums">
                      {idx + 1}
                    </td>
                    <td className="whitespace-pre text-slate-200">{line || ' '}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
}
