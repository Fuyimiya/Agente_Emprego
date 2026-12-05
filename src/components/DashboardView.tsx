import { useMemo, useState } from 'react';
import {
  CheckCircle2,
  Loader2,
  MinusCircle,
  Play,
  Radar,
  Search,
  SlidersHorizontal,
  XCircle,
} from 'lucide-react';
import type {
  ExecutionLog,
  OpportunityRecord,
  PortalSourceId,
  PortalSourceInfo,
  ProfileConfig,
} from '../types';
import { OpportunityInspector } from './OpportunityInspector';

type FilterTab = 'all' | 'filtered' | 'compatible' | 'archived';

interface DashboardViewProps {
  profile: ProfileConfig;
  sources: PortalSourceInfo[];
  opportunities: OpportunityRecord[];
  latestExecution: ExecutionLog | null;
  selectedSource: PortalSourceId;
  onChangeSource: (source: PortalSourceId) => void;
  running: boolean;
  evaluatingId: number | null;
  evaluatingPending: boolean;
  geminiWarning: string | null;
  onRunAgent: () => void;
  onEvaluateOne: (id: number) => void;
  onEvaluatePending: () => void;
  onToggleArchive: (id: number, archived: boolean) => void;
  onGoToProfile: () => void;
}

function StatusCell({ opp }: { opp: OpportunityRecord }) {
  if (opp.avaliada_ia) {
    if (opp.veredito === 'Alta Compatibilidade') {
      return (
        <span className="inline-flex items-center gap-1.5 text-xs font-medium text-emerald-700 whitespace-nowrap">
          <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-emerald-600" />
          <span>Alta</span>
        </span>
      );
    }
    if (opp.veredito === 'Compatibilidade Moderada') {
      return (
        <span className="inline-flex items-center gap-1.5 text-xs font-medium text-amber-700 whitespace-nowrap">
          <MinusCircle className="h-3.5 w-3.5 shrink-0 text-amber-600" />
          <span>Moderada</span>
        </span>
      );
    }
    return (
      <span className="inline-flex items-center gap-1.5 text-xs font-medium text-rose-700 whitespace-nowrap">
        <XCircle className="h-3.5 w-3.5 shrink-0 text-rose-600" />
        <span>Baixa</span>
      </span>
    );
  }

  if (opp.passou_filtro) {
    return (
      <span className="inline-flex items-center gap-1.5 text-xs text-blue-700 whitespace-nowrap">
        <MinusCircle className="h-3.5 w-3.5 shrink-0 text-blue-600" />
        <span>Aprovada · Pendente IA</span>
      </span>
    );
  }

  return (
    <span className="text-xs text-slate-500 whitespace-nowrap">
      Filtrada fora
    </span>
  );
}

export function DashboardView({
  profile,
  sources,
  opportunities,
  latestExecution,
  selectedSource,
  onChangeSource,
  running,
  evaluatingId,
  evaluatingPending,
  geminiWarning,
  onRunAgent,
  onEvaluateOne,
  onEvaluatePending,
  onToggleArchive,
  onGoToProfile,
}: DashboardViewProps) {
  const [filterTab, setFilterTab] = useState<FilterTab>('filtered');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedId, setSelectedId] = useState<number | null>(null);

  const counts = useMemo(() => {
    const active = opportunities.filter((o) => !o.arquivada);
    return {
      all: active.length,
      compatible: active.filter((o) => o.compativel === true).length,
      filtered: active.filter((o) => o.passou_filtro).length,
      pending_filtered: active.filter((o) => o.passou_filtro && !o.avaliada_ia).length,
      archived: opportunities.filter((o) => o.arquivada).length,
    };
  }, [opportunities]);

  const filteredList = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return opportunities.filter((opp) => {
      if (filterTab === 'archived') {
        if (!opp.arquivada) return false;
      } else {
        if (opp.arquivada) return false;
        if (filterTab === 'compatible' && opp.compativel !== true) return false;
        if (filterTab === 'filtered' && !opp.passou_filtro) return false;
      }

      if (!q) return true;
      return (
        opp.orgao.toLowerCase().includes(q) ||
        opp.titulo.toLowerCase().includes(q) ||
        opp.cargos.toLowerCase().includes(q) ||
        opp.estado.toLowerCase().includes(q)
      );
    });
  }, [opportunities, filterTab, searchQuery]);

  const selectedOpportunity = useMemo(() => {
    if (filteredList.length === 0) return null;
    return filteredList.find((o) => o.id === selectedId) ?? filteredList[0];
  }, [filteredList, selectedId]);

  return (
    <div className="space-y-6">
      {/* Barra de execução do agente */}
      <section className="rounded-xl border border-slate-200/90 bg-white p-5 shadow-xs">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div className="min-w-0">
            <h2 className="text-lg font-semibold tracking-tight text-slate-900">
              Coleta Automatizada e Avaliação com Gemini
            </h2>
            <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-slate-600">
              <span className="font-semibold text-indigo-700">{profile.nome_perfil}</span>
              <span aria-hidden="true">·</span>
              <span className="font-mono font-medium text-slate-800 tabular-nums">
                Mín. R$ {profile.salario_minimo.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}
              </span>
              <span aria-hidden="true">·</span>
              <span>Escolaridade: {profile.escolaridade}</span>
              <span aria-hidden="true">·</span>
              <button
                type="button"
                onClick={onGoToProfile}
                className="inline-flex items-center gap-1 font-medium text-blue-600 hover:text-blue-800 hover:underline cursor-pointer"
              >
                <SlidersHorizontal className="h-3 w-3" />
                <span>Ajustar filtros</span>
              </button>
            </div>
          </div>

          <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center shrink-0">
            <select
              aria-label="Portal de coleta"
              value={selectedSource}
              onChange={(e) => onChangeSource(e.target.value as PortalSourceId)}
              disabled={running}
              className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-800 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20"
            >
              {sources.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.nome}
                </option>
              ))}
            </select>

            <button
              type="button"
              onClick={onRunAgent}
              disabled={running}
              className="inline-flex items-center justify-center gap-2 rounded-lg bg-gradient-to-r from-blue-600 to-cyan-600 px-4 py-2 text-xs font-semibold text-white shadow-sm shadow-blue-600/20 transition-all hover:from-blue-700 hover:to-cyan-700 disabled:opacity-60 whitespace-nowrap shrink-0 cursor-pointer"
            >
              {running ? (
                <>
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  <span>Coletando e Avaliando...</span>
                </>
              ) : (
                <>
                  <Play className="h-3.5 w-3.5" />
                  <span>Executar Agente Agora</span>
                </>
              )}
            </button>
          </div>
        </div>

        {/* Última execução do pipeline */}
        {latestExecution && (
          <div className="mt-5 grid grid-cols-2 gap-px overflow-hidden rounded-lg border border-slate-200 bg-slate-200 sm:grid-cols-4">
            <div className="border-t-2 border-t-blue-600 bg-white px-4 py-3">
              <p className="text-[11px] font-medium text-slate-500">Coletadas no portal</p>
              <p className="mt-0.5 font-mono text-xl font-semibold text-blue-700 tabular-nums">
                {latestExecution.total_coletadas}
              </p>
            </div>
            <div className="border-t-2 border-t-amber-500 bg-white px-4 py-3">
              <p className="text-[11px] font-medium text-slate-500">Duplicadas ignoradas</p>
              <p className="mt-0.5 font-mono text-xl font-semibold text-amber-600 tabular-nums">
                {latestExecution.duplicadas_ignoradas}
              </p>
            </div>
            <div className="border-t-2 border-t-indigo-600 bg-white px-4 py-3">
              <p className="text-[11px] font-medium text-slate-500">Aprovadas nos critérios</p>
              <p className="mt-0.5 font-mono text-xl font-semibold text-indigo-700 tabular-nums">
                {latestExecution.filtradas_criterios}
              </p>
            </div>
            <div className="border-t-2 border-t-emerald-600 bg-white px-4 py-3">
              <p className="text-[11px] font-medium text-slate-500">Compatíveis (Gemini)</p>
              <p className="mt-0.5 font-mono text-xl font-semibold text-emerald-600 tabular-nums">
                {latestExecution.compativeis_ia}
              </p>
            </div>
          </div>
        )}
      </section>

      {geminiWarning && (
        <div className="flex flex-col gap-2 rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-xs text-amber-900 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <strong>Aviso na avaliação com Gemini:</strong> {geminiWarning}
          </div>
          {counts.pending_filtered > 0 && (
            <button
              type="button"
              onClick={onEvaluatePending}
              disabled={evaluatingPending}
              className="rounded-md bg-amber-800 px-3 py-1.5 text-xs font-medium text-white hover:bg-amber-900 disabled:opacity-60 whitespace-nowrap shrink-0 cursor-pointer"
            >
              {evaluatingPending
                ? 'Avaliando pendentes...'
                : `Avaliar Pendentes (${counts.pending_filtered})`}
            </button>
          )}
        </div>
      )}

      {!geminiWarning && counts.pending_filtered > 0 && (
        <div className="flex flex-col gap-2 rounded-lg border border-blue-200 bg-blue-50/70 px-4 py-3 text-xs text-blue-900 sm:flex-row sm:items-center sm:justify-between">
          <span>
            Existem <strong>{counts.pending_filtered}</strong> oportunidades aprovadas no filtro que ainda aguardam análise do Google Gemini.
          </span>
          <button
            type="button"
            onClick={onEvaluatePending}
            disabled={evaluatingPending}
            className="rounded-md bg-blue-700 px-3 py-1.5 text-xs font-medium text-white hover:bg-blue-800 disabled:opacity-60 whitespace-nowrap shrink-0 cursor-pointer"
          >
            {evaluatingPending ? 'Avaliando pendentes...' : 'Avaliar Próximas 5 com Gemini'}
          </button>
        </div>
      )}

      {/* Área principal: tabela + inspetor lateral */}
      {opportunities.length === 0 ? (
        <div className="flex flex-col items-center justify-center rounded-lg border border-slate-200 bg-white px-6 py-16 text-center">
          <Radar className="h-9 w-9 text-slate-300" />
          <h3 className="mt-3 text-base font-semibold text-slate-900">
            Banco de oportunidades vazio
          </h3>
          <p className="mt-1.5 max-w-md text-sm text-slate-600">
            Clique no botão abaixo para o agente visitar o portal selecionado, extrair os editais reais, gravar no SQLite e avaliar com o Google Gemini as vagas que combinam com o seu perfil.
          </p>
          <button
            type="button"
            onClick={onRunAgent}
            disabled={running}
            className="mt-5 inline-flex items-center gap-2 rounded-lg bg-blue-700 px-4 py-2.5 text-sm font-medium text-white transition-colors hover:bg-blue-800 disabled:opacity-60 cursor-pointer"
          >
            {running ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                <span>Executando coleta...</span>
              </>
            ) : (
              <>
                <Play className="h-4 w-4" />
                <span>Executar Primeira Coleta</span>
              </>
            )}
          </button>
        </div>
      ) : (
        <div className="space-y-4">
          {/* Controles de filtro e busca */}
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex flex-wrap items-center gap-1 rounded-lg border border-slate-200 bg-white p-1 shadow-xs">
              {(
                [
                  { id: 'filtered', label: `Aprovadas no Filtro (${counts.filtered})` },
                  { id: 'compatible', label: `Compatíveis IA (${counts.compatible})` },
                  { id: 'all', label: `Todas Coletadas (${counts.all})` },
                  { id: 'archived', label: `Arquivadas (${counts.archived})` },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setFilterTab(tab.id)}
                  className={`rounded-md px-3 py-1.5 text-xs font-medium transition-all whitespace-nowrap shrink-0 cursor-pointer ${
                    filterTab === tab.id
                      ? 'bg-gradient-to-r from-blue-600 to-indigo-600 text-white shadow-xs'
                      : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            <div className="relative w-full sm:w-72">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Buscar órgão, cargo ou UF..."
                className="w-full rounded-lg border border-slate-200 bg-white py-2 pl-8 pr-3 text-xs text-slate-900 shadow-xs placeholder:text-slate-400 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 items-start gap-6 xl:grid-cols-[1fr_400px]">
            {/* Tabela de alta densidade */}
            <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xs">
              {filteredList.length === 0 ? (
                <div className="p-10 text-center text-xs text-slate-500">
                  Nenhuma oportunidade encontrada para o filtro atual.
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full border-collapse text-left text-xs">
                    <thead>
                      <tr className="border-b border-slate-200 bg-slate-50/90 text-slate-600">
                        <th className="px-4 py-3 font-semibold">Órgão / Cargos</th>
                        <th className="px-3 py-3 font-semibold">Local · Nível</th>
                        <th className="px-3 py-3 text-right font-semibold">Remuneração</th>
                        <th className="px-4 py-3 font-semibold">Avaliação Gemini</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {filteredList.map((opp) => {
                        const isSelected = selectedOpportunity?.id === opp.id;
                        return (
                          <tr
                            key={opp.id}
                            onClick={() => setSelectedId(opp.id)}
                            className={`cursor-pointer transition-colors ${
                              isSelected ? 'bg-blue-50/90' : 'hover:bg-slate-50'
                            }`}
                          >
                            <td className="px-4 py-3">
                              <p className={`font-semibold line-clamp-1 ${isSelected ? 'text-blue-900' : 'text-slate-900'}`}>
                                {opp.orgao}
                              </p>
                              <p className="mt-0.5 text-[11px] text-slate-500 line-clamp-1">
                                {opp.cargos}
                              </p>
                            </td>
                            <td className="px-3 py-3 text-slate-600 whitespace-nowrap">
                              <span>{opp.estado || 'Nacional'}</span>
                              <span className="mx-1 text-slate-300" aria-hidden="true">·</span>
                              <span>{opp.escolaridade || 'N/I'}</span>
                            </td>
                            <td className="px-3 py-3 text-right font-mono font-semibold text-slate-900 tabular-nums whitespace-nowrap">
                              {opp.salario_texto || 'A consultar'}
                            </td>
                            <td className="px-4 py-3">
                              <StatusCell opp={opp} />
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </div>

            {/* Inspetor detalhado */}
            <div className="xl:sticky xl:top-6">
              <OpportunityInspector
                opportunity={selectedOpportunity}
                evaluatingId={evaluatingId}
                onEvaluate={onEvaluateOne}
                onToggleArchive={onToggleArchive}
              />
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
