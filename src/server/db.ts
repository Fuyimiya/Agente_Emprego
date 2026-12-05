import fs from 'fs';
import path from 'path';
import { DatabaseSync } from 'node:sqlite';
import type {
  EvaluationVerdict,
  ExecutionLog,
  OpportunityRecord,
  PortalSourceId,
  ProfileConfig,
} from '../types.ts';

const DATA_DIR = path.resolve(process.cwd(), 'data');
fs.mkdirSync(DATA_DIR, { recursive: true });

const DB_PATH = path.join(DATA_DIR, 'agente_vagas.db');
const db = new DatabaseSync(DB_PATH);

db.exec(`
  PRAGMA journal_mode = WAL;

  CREATE TABLE IF NOT EXISTS config_perfil (
    id INTEGER PRIMARY KEY CHECK (id = 1),
    nome_perfil TEXT NOT NULL,
    areas_interesse TEXT NOT NULL,
    salario_minimo REAL NOT NULL DEFAULT 0,
    incluir_sem_salario INTEGER NOT NULL DEFAULT 1,
    escolaridade TEXT NOT NULL DEFAULT 'Todos',
    estados TEXT NOT NULL DEFAULT 'Todos',
    perfil_candidato TEXT NOT NULL,
    fonte_padrao TEXT NOT NULL DEFAULT 'pci_nacional',
    atualizado_em TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS vagas (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    url_hash TEXT UNIQUE NOT NULL,
    titulo TEXT NOT NULL,
    orgao TEXT NOT NULL,
    fonte TEXT NOT NULL,
    estado TEXT NOT NULL DEFAULT '',
    vagas_qtd TEXT NOT NULL DEFAULT '',
    salario_texto TEXT NOT NULL DEFAULT '',
    salario_num REAL,
    cargos TEXT NOT NULL DEFAULT '',
    escolaridade TEXT NOT NULL DEFAULT '',
    prazo_inscricao TEXT NOT NULL DEFAULT '',
    url TEXT NOT NULL,
    passou_filtro INTEGER NOT NULL DEFAULT 0,
    motivo_filtro TEXT NOT NULL DEFAULT '',
    avaliada_ia INTEGER NOT NULL DEFAULT 0,
    compativel INTEGER,
    veredito TEXT,
    justificativa TEXT,
    requisitos_chave TEXT NOT NULL DEFAULT '[]',
    proximos_passos TEXT,
    arquivada INTEGER NOT NULL DEFAULT 0,
    coletada_em TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS execucoes (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    fonte TEXT NOT NULL,
    total_coletadas INTEGER NOT NULL,
    duplicadas_ignoradas INTEGER NOT NULL,
    novas_salvas INTEGER NOT NULL,
    filtradas_criterios INTEGER NOT NULL,
    avaliadas_gemini INTEGER NOT NULL,
    compativeis_ia INTEGER NOT NULL,
    executada_em TEXT NOT NULL
  );
`);

function ensureDefaultProfile(): void {
  const existing = db.prepare('SELECT id FROM config_perfil WHERE id = 1').get();
  if (!existing) {
    const now = new Date().toISOString();
    db.prepare(`
      INSERT INTO config_perfil (
        id, nome_perfil, areas_interesse, salario_minimo, incluir_sem_salario,
        escolaridade, estados, perfil_candidato, fonte_padrao, atualizado_em
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      1,
      'Analista de Tecnologia & Dados',
      'Tecnologia da Informação, Desenvolvimento, Sistemas, Dados, Analista, Engenharia, Software, TI',
      5000,
      1,
      'Superior',
      'Todos',
      'Formação superior em Ciência da Computação / Sistemas de Informação. Experiência com Python, SQL, bancos de dados relacionais, APIs REST e análise de dados. Interesse em cargos públicos ou vagas de tecnologia com atuação em desenvolvimento, dados ou infraestrutura.',
      'pci_nacional',
      now,
    );
  }
}

ensureDefaultProfile();

function mapProfileRow(row: Record<string, unknown>): ProfileConfig {
  return {
    id: Number(row.id),
    nome_perfil: String(row.nome_perfil),
    areas_interesse: String(row.areas_interesse),
    salario_minimo: Number(row.salario_minimo),
    incluir_sem_salario: Boolean(row.incluir_sem_salario),
    escolaridade: String(row.escolaridade),
    estados: String(row.estados),
    perfil_candidato: String(row.perfil_candidato),
    fonte_padrao: String(row.fonte_padrao) as PortalSourceId,
    atualizado_em: String(row.atualizado_em),
  };
}

function mapOpportunityRow(row: Record<string, unknown>): OpportunityRecord {
  let reqs: string[] = [];
  try {
    const parsed = JSON.parse(String(row.requisitos_chave || '[]'));
    if (Array.isArray(parsed)) {
      reqs = parsed.map((item) => String(item));
    }
  } catch {
    reqs = [];
  }

  return {
    id: Number(row.id),
    url_hash: String(row.url_hash),
    titulo: String(row.titulo),
    orgao: String(row.orgao),
    fonte: String(row.fonte),
    estado: String(row.estado || ''),
    vagas_qtd: String(row.vagas_qtd || ''),
    salario_texto: String(row.salario_texto || ''),
    salario_num: row.salario_num === null || row.salario_num === undefined ? null : Number(row.salario_num),
    cargos: String(row.cargos || ''),
    escolaridade: String(row.escolaridade || ''),
    prazo_inscricao: String(row.prazo_inscricao || ''),
    url: String(row.url),
    passou_filtro: Boolean(row.passou_filtro),
    motivo_filtro: String(row.motivo_filtro || ''),
    avaliada_ia: Boolean(row.avaliada_ia),
    compativel: row.compativel === null || row.compativel === undefined ? null : Boolean(row.compativel),
    veredito: (row.veredito as EvaluationVerdict | null) ?? null,
    justificativa: row.justificativa ? String(row.justificativa) : null,
    requisitos_chave: reqs,
    proximos_passos: row.proximos_passos ? String(row.proximos_passos) : null,
    arquivada: Boolean(row.arquivada),
    coletada_em: String(row.coletada_em),
  };
}

export function getProfile(): ProfileConfig {
  const row = db.prepare('SELECT * FROM config_perfil WHERE id = 1').get() as Record<string, unknown>;
  return mapProfileRow(row);
}

export function updateProfile(input: Omit<ProfileConfig, 'id' | 'atualizado_em'>): ProfileConfig {
  const now = new Date().toISOString();
  db.prepare(`
    UPDATE config_perfil
    SET nome_perfil = ?,
        areas_interesse = ?,
        salario_minimo = ?,
        incluir_sem_salario = ?,
        escolaridade = ?,
        estados = ?,
        perfil_candidato = ?,
        fonte_padrao = ?,
        atualizado_em = ?
    WHERE id = 1
  `).run(
    input.nome_perfil.trim(),
    input.areas_interesse.trim(),
    Math.max(0, Number(input.salario_minimo) || 0),
    input.incluir_sem_salario ? 1 : 0,
    input.escolaridade.trim() || 'Todos',
    input.estados.trim() || 'Todos',
    input.perfil_candidato.trim(),
    input.fonte_padrao,
    now,
  );

  return getProfile();
}

export function opportunityExists(urlHash: string): boolean {
  const row = db.prepare('SELECT 1 FROM vagas WHERE url_hash = ?').get(urlHash);
  return Boolean(row);
}

export interface NewOpportunityInsert {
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
}

export function insertOpportunity(item: NewOpportunityInsert): OpportunityRecord {
  const now = new Date().toISOString();
  const result = db.prepare(`
    INSERT INTO vagas (
      url_hash, titulo, orgao, fonte, estado, vagas_qtd,
      salario_texto, salario_num, cargos, escolaridade, prazo_inscricao,
      url, passou_filtro, motivo_filtro, coletada_em
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(
    item.url_hash,
    item.titulo,
    item.orgao,
    item.fonte,
    item.estado,
    item.vagas_qtd,
    item.salario_texto,
    item.salario_num,
    item.cargos,
    item.escolaridade,
    item.prazo_inscricao,
    item.url,
    item.passou_filtro ? 1 : 0,
    item.motivo_filtro,
    now,
  );

  const inserted = db
    .prepare('SELECT * FROM vagas WHERE id = ?')
    .get(Number(result.lastInsertRowid)) as Record<string, unknown>;
  return mapOpportunityRow(inserted);
}

export function getOpportunityById(id: number): OpportunityRecord | null {
  const row = db.prepare('SELECT * FROM vagas WHERE id = ?').get(id) as Record<string, unknown> | undefined;
  return row ? mapOpportunityRow(row) : null;
}

export function saveOpportunityEvaluation(
  id: number,
  evaluation: {
    compativel: boolean;
    veredito: EvaluationVerdict;
    justificativa: string;
    requisitos_chave: string[];
    proximos_passos: string;
  },
): OpportunityRecord {
  db.prepare(`
    UPDATE vagas
    SET avaliada_ia = 1,
        compativel = ?,
        veredito = ?,
        justificativa = ?,
        requisitos_chave = ?,
        proximos_passos = ?
    WHERE id = ?
  `).run(
    evaluation.compativel ? 1 : 0,
    evaluation.veredito,
    evaluation.justificativa,
    JSON.stringify(evaluation.requisitos_chave),
    evaluation.proximos_passos,
    id,
  );

  const row = db.prepare('SELECT * FROM vagas WHERE id = ?').get(id) as Record<string, unknown>;
  return mapOpportunityRow(row);
}

export function updateOpportunityFilterStatus(id: number, passou: boolean, motivo: string): void {
  db.prepare('UPDATE vagas SET passou_filtro = ?, motivo_filtro = ? WHERE id = ?').run(
    passou ? 1 : 0,
    motivo,
    id,
  );
}

export function setOpportunityArchived(id: number, archived: boolean): OpportunityRecord | null {
  db.prepare('UPDATE vagas SET arquivada = ? WHERE id = ?').run(archived ? 1 : 0, id);
  return getOpportunityById(id);
}

export function listOpportunities(): OpportunityRecord[] {
  const rows = db
    .prepare('SELECT * FROM vagas ORDER BY id DESC LIMIT 250')
    .all() as Record<string, unknown>[];
  return rows.map(mapOpportunityRow);
}

export function insertExecutionLog(log: Omit<ExecutionLog, 'id' | 'executada_em'>): ExecutionLog {
  const now = new Date().toISOString();
  const result = db.prepare(`
    INSERT INTO execucoes (
      fonte, total_coletadas, duplicadas_ignoradas, novas_salvas,
      filtradas_criterios, avaliadas_gemini, compativeis_ia, executada_em
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)
  `).run(
    log.fonte,
    log.total_coletadas,
    log.duplicadas_ignoradas,
    log.novas_salvas,
    log.filtradas_criterios,
    log.avaliadas_gemini,
    log.compativeis_ia,
    now,
  );

  const row = db
    .prepare('SELECT * FROM execucoes WHERE id = ?')
    .get(Number(result.lastInsertRowid)) as Record<string, unknown>;

  return {
    id: Number(row.id),
    fonte: String(row.fonte),
    total_coletadas: Number(row.total_coletadas),
    duplicadas_ignoradas: Number(row.duplicadas_ignoradas),
    novas_salvas: Number(row.novas_salvas),
    filtradas_criterios: Number(row.filtradas_criterios),
    avaliadas_gemini: Number(row.avaliadas_gemini),
    compativeis_ia: Number(row.compativeis_ia),
    executada_em: String(row.executada_em),
  };
}

export function listExecutions(): ExecutionLog[] {
  const rows = db
    .prepare('SELECT * FROM execucoes ORDER BY id DESC LIMIT 15')
    .all() as Record<string, unknown>[];
  return rows.map((row) => ({
    id: Number(row.id),
    fonte: String(row.fonte),
    total_coletadas: Number(row.total_coletadas),
    duplicadas_ignoradas: Number(row.duplicadas_ignoradas),
    novas_salvas: Number(row.novas_salvas),
    filtradas_criterios: Number(row.filtradas_criterios),
    avaliadas_gemini: Number(row.avaliadas_gemini),
    compativeis_ia: Number(row.compativeis_ia),
    executada_em: String(row.executada_em),
  }));
}

export function getStats(): {
  total_banco: number;
  passaram_filtro: number;
  avaliadas_ia: number;
  compativeis: number;
  ultima_execucao: string | null;
} {
  const counts = db.prepare(`
    SELECT
      COUNT(*) as total_banco,
      COALESCE(SUM(CASE WHEN passou_filtro = 1 THEN 1 ELSE 0 END), 0) as passaram_filtro,
      COALESCE(SUM(CASE WHEN avaliada_ia = 1 THEN 1 ELSE 0 END), 0) as avaliadas_ia,
      COALESCE(SUM(CASE WHEN compativel = 1 THEN 1 ELSE 0 END), 0) as compativeis
    FROM vagas
    WHERE arquivada = 0
  `).get() as Record<string, unknown>;

  const lastRun = db
    .prepare('SELECT executada_em FROM execucoes ORDER BY id DESC LIMIT 1')
    .get() as Record<string, unknown> | undefined;

  return {
    total_banco: Number(counts.total_banco || 0),
    passaram_filtro: Number(counts.passaram_filtro || 0),
    avaliadas_ia: Number(counts.avaliadas_ia || 0),
    compativeis: Number(counts.compativeis || 0),
    ultima_execucao: lastRun ? String(lastRun.executada_em) : null,
  };
}

export function resetDatabaseRecords(): void {
  db.exec('DELETE FROM vagas; DELETE FROM execucoes;');
}
