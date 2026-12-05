import {
  Archive,
  ArchiveRestore,
  Bot,
  CheckCircle2,
  ExternalLink,
  Loader2,
  MinusCircle,
  XCircle,
} from 'lucide-react';
import type { OpportunityRecord } from '../types';

interface OpportunityInspectorProps {
  opportunity: OpportunityRecord | null;
  evaluatingId: number | null;
  onEvaluate: (id: number) => void;
  onToggleArchive: (id: number, archived: boolean) => void;
}

function VerdictLabel({ opp }: { opp: OpportunityRecord }) {
  if (!opp.avaliada_ia) {
    return (
      <span className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-600">
        <MinusCircle className="h-4 w-4 text-slate-400" />
        <span>Aguardando avaliação do Gemini</span>
      </span>
    );
  }

  if (opp.veredito === 'Alta Compatibilidade') {
    return (
      <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-700">
        <CheckCircle2 className="h-4 w-4 text-emerald-600" />
        <span>Alta Compatibilidade</span>
      </span>
    );
  }

  if (opp.veredito === 'Compatibilidade Moderada') {
    return (
      <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-amber-700">
        <MinusCircle className="h-4 w-4 text-amber-600" />
        <span>Compatibilidade Moderada</span>
      </span>
    );
  }

  return (
    <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-rose-700">
      <XCircle className="h-4 w-4 text-rose-600" />
      <span>Baixa Compatibilidade</span>
    </span>
  );
}

export function OpportunityInspector({
  opportunity,
  evaluatingId,
  onEvaluate,
  onToggleArchive,
}: OpportunityInspectorProps) {
  if (!opportunity) {
    return (
      <div className="flex h-full min-h-[380px] flex-col items-center justify-center rounded-lg border border-slate-200 bg-white p-8 text-center">
        <Bot className="h-8 w-8 text-slate-300" />
        <h3 className="mt-3 text-sm font-semibold text-slate-900">
          Selecione uma oportunidade
        </h3>
        <p className="mt-1 max-w-xs text-xs text-slate-500">
          Clique em qualquer linha da tabela para ver os detalhes coletados, o motivo do filtro e a justificativa do Google Gemini.
        </p>
      </div>
    );
  }

  const isEvaluating = evaluatingId === opportunity.id;

  return (
    <div className="flex flex-col overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xs">
      {/* Cabeçalho do inspetor */}
      <div className="border-b border-slate-200 bg-gradient-to-b from-slate-50/80 to-white p-5">
        <div className="flex items-center gap-2 text-xs text-slate-500">
          <span className="font-medium text-blue-700">{opportunity.fonte}</span>
          <span aria-hidden="true">·</span>
          <span>{opportunity.estado || 'Nacional'}</span>
          <span aria-hidden="true">·</span>
          <span className="font-mono tabular-nums">#{opportunity.id}</span>
        </div>

        <h3 className="mt-2 text-base font-semibold leading-snug text-slate-900">
          {opportunity.orgao}
        </h3>
        <p className="mt-1 text-sm text-slate-600">{opportunity.titulo}</p>

        <div className="mt-4 flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => onEvaluate(opportunity.id)}
            disabled={isEvaluating}
            className="inline-flex items-center gap-1.5 rounded-lg bg-gradient-to-r from-blue-600 to-indigo-600 px-3.5 py-2 text-xs font-semibold text-white shadow-sm shadow-blue-600/20 transition-all hover:from-blue-700 hover:to-indigo-700 disabled:opacity-60 whitespace-nowrap shrink-0 cursor-pointer"
          >
            {isEvaluating ? (
              <>
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
                <span>Avaliando...</span>
              </>
            ) : (
              <>
                <Bot className="h-3.5 w-3.5" />
                <span>{opportunity.avaliada_ia ? 'Reavaliar com Gemini' : 'Avaliar com Gemini'}</span>
              </>
            )}
          </button>

          <a
            href={opportunity.url}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50 whitespace-nowrap shrink-0"
          >
            <span>Abrir Portal</span>
            <ExternalLink className="h-3.5 w-3.5 text-slate-400" />
          </a>

          <button
            type="button"
            onClick={() => onToggleArchive(opportunity.id, !opportunity.arquivada)}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-600 transition-colors hover:bg-slate-50 whitespace-nowrap shrink-0 cursor-pointer"
          >
            {opportunity.arquivada ? (
              <>
                <ArchiveRestore className="h-3.5 w-3.5" />
                <span>Restaurar</span>
              </>
            ) : (
              <>
                <Archive className="h-3.5 w-3.5" />
                <span>Arquivar</span>
              </>
            )}
          </button>
        </div>
      </div>

      {/* Dados estruturados extraídos pelo scraper */}
      <dl className="grid grid-cols-2 gap-x-4 gap-y-3 border-b border-slate-200 bg-slate-50/50 p-5 text-xs">
        <div>
          <dt className="text-slate-500">Remuneração</dt>
          <dd className="mt-0.5 font-mono font-semibold text-slate-900 tabular-nums">
            {opportunity.salario_texto || 'A consultar'}
          </dd>
        </div>
        <div>
          <dt className="text-slate-500">Vagas</dt>
          <dd className="mt-0.5 font-medium text-slate-900 tabular-nums">
            {opportunity.vagas_qtd || 'Ver edital'}
          </dd>
        </div>
        <div>
          <dt className="text-slate-500">Escolaridade</dt>
          <dd className="mt-0.5 font-medium text-slate-900">
            {opportunity.escolaridade || 'Não informada'}
          </dd>
        </div>
        <div>
          <dt className="text-slate-500">Inscrições até</dt>
          <dd className="mt-0.5 font-mono font-medium text-slate-900 tabular-nums">
            {opportunity.prazo_inscricao || 'Em andamento'}
          </dd>
        </div>
        <div className="col-span-2">
          <dt className="text-slate-500">Cargos detectados</dt>
          <dd className="mt-0.5 font-medium text-slate-900">
            {opportunity.cargos || 'Diversos'}
          </dd>
        </div>
        <div className="col-span-2">
          <dt className="text-slate-500">Resultado do filtro determinístico</dt>
          <dd
            className={`mt-0.5 font-medium ${
              opportunity.passou_filtro ? 'text-emerald-700' : 'text-slate-600'
            }`}
          >
            {opportunity.motivo_filtro}
          </dd>
        </div>
      </dl>

      {/* Análise do Google Gemini */}
      <div className="space-y-4 p-5">
        <div className="flex items-center justify-between gap-2">
          <h4 className="text-xs font-semibold text-slate-500">
            Avaliação Google Gemini
          </h4>
          <VerdictLabel opp={opportunity} />
        </div>

        {opportunity.avaliada_ia ? (
          <>
            <div
              className={`rounded-lg border p-3.5 ${
                opportunity.veredito === 'Alta Compatibilidade'
                  ? 'border-emerald-200 bg-emerald-50/70'
                  : opportunity.veredito === 'Compatibilidade Moderada'
                    ? 'border-amber-200 bg-amber-50/70'
                    : 'border-rose-200 bg-rose-50/70'
              }`}
            >
              <p className="text-sm leading-relaxed text-slate-800">
                {opportunity.justificativa}
              </p>
            </div>

            {opportunity.requisitos_chave.length > 0 && (
              <div className="border-t border-slate-100 pt-3">
                <p className="text-xs font-medium text-slate-500">
                  Pontos e requisitos identificados
                </p>
                <ul className="mt-2 space-y-1.5 text-xs text-slate-700">
                  {opportunity.requisitos_chave.map((req, idx) => (
                    <li key={idx} className="flex items-start gap-2">
                      <span className="mt-1.5 h-1 w-1 shrink-0 rounded-full bg-slate-400" />
                      <span>{req}</span>
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {opportunity.proximos_passos && (
              <div className="border-t border-slate-100 pt-3">
                <p className="text-xs font-medium text-slate-500">Próximo passo recomendado</p>
                <p className="mt-1 text-xs leading-relaxed text-slate-700">
                  {opportunity.proximos_passos}
                </p>
              </div>
            )}
          </>
        ) : (
          <div className="rounded-md border border-slate-200 bg-slate-50 p-4 text-xs text-slate-600">
            Esta oportunidade foi armazenada no SQLite, mas ainda não foi analisada pelo Google Gemini.
            Clique em <strong>Avaliar com Gemini</strong> acima para gerar o parecer de compatibilidade com o seu perfil.
          </div>
        )}
      </div>
    </div>
  );
}
