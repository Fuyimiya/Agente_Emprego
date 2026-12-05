import { Database } from 'lucide-react';
import type { ExecutionLog } from '../types';

interface DatabaseHistoryViewProps {
  executions: ExecutionLog[];
  totalBanco: number;
  onRunAgent: () => void;
  running: boolean;
}

export function DatabaseHistoryView({
  executions,
  totalBanco,
  onRunAgent,
  running,
}: DatabaseHistoryViewProps) {
  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 border-b border-slate-200 pb-5 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h2 className="text-xl font-semibold tracking-tight text-slate-900">
            Banco SQLite e Histórico de Execuções
          </h2>
          <p className="mt-1 text-sm text-slate-600">
            Cada oportunidade recebe um hash SHA-256 único da URL (<code className="font-mono text-xs text-slate-800">url_hash UNIQUE</code>). Nas execuções seguintes, editais já salvos são ignorados automaticamente.
          </p>
        </div>

        <div className="text-xs text-slate-500 font-mono tabular-nums whitespace-nowrap shrink-0">
          {totalBanco} registros persistidos em agente_vagas.db
        </div>
      </div>

      {executions.length === 0 ? (
        <div className="flex flex-col items-center justify-center rounded-lg border border-slate-200 bg-white px-6 py-12 text-center">
          <Database className="h-8 w-8 text-slate-300" />
          <h3 className="mt-3 text-sm font-semibold text-slate-900">
            Nenhuma execução registrada no SQLite
          </h3>
          <p className="mt-1 max-w-md text-xs text-slate-500">
            Execute o agente pela primeira vez para coletar vagas do portal escolhido. Na segunda execução, você verá o contador de duplicadas ignoradas funcionar na prática.
          </p>
          <button
            type="button"
            onClick={onRunAgent}
            disabled={running}
            className="mt-4 rounded-lg bg-blue-700 px-4 py-2 text-xs font-medium text-white hover:bg-blue-800 disabled:opacity-60 cursor-pointer"
          >
            {running ? 'Executando...' : 'Executar Primeira Coleta'}
          </button>
        </div>
      ) : (
        <div className="overflow-hidden rounded-lg border border-slate-200 bg-white">
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-slate-500">
                  <th className="px-4 py-3 font-medium">Execução</th>
                  <th className="px-4 py-3 font-medium">Portal Coletado</th>
                  <th className="px-4 py-3 text-right font-medium">Coletadas</th>
                  <th className="px-4 py-3 text-right font-medium">Duplicadas Ignoradas</th>
                  <th className="px-4 py-3 text-right font-medium">Novas Salvas</th>
                  <th className="px-4 py-3 text-right font-medium">Aprovadas Filtro</th>
                  <th className="px-4 py-3 text-right font-medium">Avaliadas Gemini</th>
                  <th className="px-4 py-3 text-right font-medium">Compatíveis</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {executions.map((ex) => (
                  <tr key={ex.id} className="hover:bg-slate-50/70">
                    <td className="px-4 py-3 font-mono text-slate-600 tabular-nums whitespace-nowrap">
                      #{ex.id} · {new Date(ex.executada_em).toLocaleString('pt-BR')}
                    </td>
                    <td className="px-4 py-3 font-medium text-slate-900">{ex.fonte}</td>
                    <td className="px-4 py-3 text-right font-mono text-slate-700 tabular-nums">
                      {ex.total_coletadas}
                    </td>
                    <td className="px-4 py-3 text-right font-mono text-amber-700 tabular-nums">
                      {ex.duplicadas_ignoradas}
                    </td>
                    <td className="px-4 py-3 text-right font-mono font-medium text-slate-900 tabular-nums">
                      {ex.novas_salvas}
                    </td>
                    <td className="px-4 py-3 text-right font-mono text-slate-700 tabular-nums">
                      {ex.filtradas_criterios}
                    </td>
                    <td className="px-4 py-3 text-right font-mono text-slate-700 tabular-nums">
                      {ex.avaliadas_gemini}
                    </td>
                    <td className="px-4 py-3 text-right font-mono font-semibold text-emerald-700 tabular-nums">
                      {ex.compativeis_ia}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
