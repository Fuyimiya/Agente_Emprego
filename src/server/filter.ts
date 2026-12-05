import type { ProfileConfig } from '../types.ts';
import type { ScrapedOpportunity } from './scraper.ts';

function normalizeText(value: string): string {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();
}

export interface FilterResult {
  passou: boolean;
  motivo: string;
}

export function evaluateOpportunityFilter(
  opp: Pick<
    ScrapedOpportunity,
    'titulo' | 'orgao' | 'cargos' | 'salario_num' | 'escolaridade' | 'estado'
  >,
  profile: ProfileConfig,
): FilterResult {
  const reasons: string[] = [];

  // 1. Filtro de salário mínimo
  if (profile.salario_minimo > 0) {
    if (opp.salario_num === null) {
      if (!profile.incluir_sem_salario) {
        return {
          passou: false,
          motivo: 'Salário não informado no resumo e opção de incluir sem salário está desativada.',
        };
      }
      reasons.push('salário a consultar');
    } else if (opp.salario_num < profile.salario_minimo) {
      return {
        passou: false,
        motivo: `Salário (R$ ${opp.salario_num.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}) abaixo do mínimo de R$ ${profile.salario_minimo.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}.`,
      };
    } else {
      reasons.push(
        `salário R$ ${opp.salario_num.toLocaleString('pt-BR', { minimumFractionDigits: 2 })} ≥ mínimo`,
      );
    }
  }

  // 2. Filtro de escolaridade
  const targetEsc = normalizeText(profile.escolaridade);
  if (targetEsc && targetEsc !== 'todos') {
    const oppEsc = normalizeText(opp.escolaridade);
    const isUnknown = !oppEsc || oppEsc.includes('nao informad') || oppEsc.includes('consultar');
    if (!isUnknown && !oppEsc.includes(targetEsc)) {
      return {
        passou: false,
        motivo: `Escolaridade "${opp.escolaridade}" diferente de "${profile.escolaridade}".`,
      };
    }
  }

  // 3. Filtro de estado / UF
  const targetStatesRaw = profile.estados
    .split(/[,;/]+/)
    .map((s) => normalizeText(s))
    .filter(Boolean);

  if (targetStatesRaw.length > 0 && !targetStatesRaw.includes('todos')) {
    const oppState = normalizeText(opp.estado);
    const isNational = !oppState || oppState === 'nacional' || oppState === 'br';
    const matchesState =
      isNational ||
      targetStatesRaw.some((uf) => oppState.includes(uf));
    if (!matchesState) {
      return {
        passou: false,
        motivo: `UF "${opp.estado}" fora dos estados configurados (${profile.estados}).`,
      };
    }
  }

  // 4. Filtro de área de atuação / palavras-chave (com fronteira de palavra)
  const keywords = profile.areas_interesse
    .split(/[,;\n]+/)
    .map((k) => normalizeText(k))
    .filter((k) => k.length >= 2);

  if (keywords.length > 0) {
    const searchable = normalizeText(`${opp.titulo} ${opp.orgao} ${opp.cargos}`);
    const matchedKeywords = keywords.filter((kw) => {
      const escaped = kw.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      const regex = new RegExp(`(?:^|[^a-z0-9])${escaped}(?:$|[^a-z0-9])`);
      return regex.test(searchable);
    });
    if (matchedKeywords.length === 0) {
      return {
        passou: false,
        motivo: 'Nenhuma palavra-chave da área de interesse encontrada no título ou cargos.',
      };
    }
    reasons.push(`área: ${matchedKeywords.slice(0, 3).join(', ')}`);
  }

  return {
    passou: true,
    motivo: reasons.length > 0 ? `Aprovado nos critérios (${reasons.join(' · ')})` : 'Aprovado nos critérios configurados',
  };
}
