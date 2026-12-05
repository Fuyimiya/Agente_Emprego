export type PortalSourceId =
  | 'pci_nacional'
  | 'pci_sudeste'
  | 'pci_sul'
  | 'pci_nordeste'
  | 'g1_concursos';

export interface PortalSourceInfo {
  id: PortalSourceId;
  nome: string;
  url: string;
  descricao: string;
}

export interface ProfileConfig {
  id: number;
  nome_perfil: string;
  areas_interesse: string;
  salario_minimo: number;
  incluir_sem_salario: boolean;
  escolaridade: string;
  estados: string;
  perfil_candidato: string;
  fonte_padrao: PortalSourceId;
  atualizado_em: string;
}

export type EvaluationVerdict =
  | 'Alta Compatibilidade'
  | 'Compatibilidade Moderada'
  | 'Baixa Compatibilidade';

export interface OpportunityRecord {
  id: number;
  url_hash: string;
  titulo: string;
  orgao: string;
  fonte: string;
  estado: string;
  vagas_qtd: string;
  salario_texto: string;
  salario_num: number | null;
  cargos: string;
  escolaridade: string;
  prazo_inscricao: string;
  url: string;
  passou_filtro: boolean;
  motivo_filtro: string;
  avaliada_ia: boolean;
  compativel: boolean | null;
  veredito: EvaluationVerdict | null;
  justificativa: string | null;
  requisitos_chave: string[];
  proximos_passos: string | null;
  arquivada: boolean;
  coletada_em: string;
}

export interface ExecutionLog {
  id: number;
  fonte: string;
  total_coletadas: number;
  duplicadas_ignoradas: number;
  novas_salvas: number;
  filtradas_criterios: number;
  avaliadas_gemini: number;
  compativeis_ia: number;
  executada_em: string;
}

export interface DashboardResponse {
  profile: ProfileConfig;
  sources: PortalSourceInfo[];
  opportunities: OpportunityRecord[];
  executions: ExecutionLog[];
  stats: {
    total_banco: number;
    passaram_filtro: number;
    avaliadas_ia: number;
    compativeis: number;
    ultima_execucao: string | null;
  };
}

export interface RunAgentResponse {
  execution: ExecutionLog;
  novas_oportunidades: OpportunityRecord[];
  gemini_erro: string | null;
}
