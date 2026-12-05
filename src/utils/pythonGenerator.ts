import JSZip from 'jszip';
import type { ProfileConfig } from '../types';

export interface PythonProjectFile {
  path: string;
  title: string;
  skill: string;
  content: string;
}

function escapePyString(val: string): string {
  return val.replace(/\\/g, '\\\\').replace(/"/g, '\\"').replace(/\n/g, '\\n');
}

export function buildPythonProjectFiles(profile: ProfileConfig): PythonProjectFile[] {
  const keywordsList = profile.areas_interesse
    .split(/[,;\n]+/)
    .map((k) => k.trim())
    .filter(Boolean);

  const statesList = profile.estados
    .split(/[,;/]+/)
    .map((s) => s.trim())
    .filter(Boolean);

  const portalUrl =
    profile.fonte_padrao === 'pci_sudeste'
      ? 'https://www.pciconcursos.com.br/concursos/sudeste/'
      : profile.fonte_padrao === 'pci_sul'
        ? 'https://www.pciconcursos.com.br/concursos/sul/'
        : profile.fonte_padrao === 'pci_nordeste'
          ? 'https://www.pciconcursos.com.br/concursos/nordeste/'
          : 'https://www.pciconcursos.com.br/concursos/';

  const configPy = `"""Configurações do agente, critérios de filtragem e perfil do candidato."""

from dataclasses import dataclass, field


@dataclass(frozen=True)
class AgentConfig:
    portal_url: str = "${portalUrl}"
    db_path: str = "oportunidades.db"
    gemini_model: str = "gemini-2.5-flash"
    request_timeout_sec: int = 15
    max_avaliacoes_por_execucao: int = 10

    # Critérios de filtragem definidos pelo usuário
    nome_perfil: str = "${escapePyString(profile.nome_perfil)}"
    areas_interesse: tuple[str, ...] = (${keywordsList.map((k) => `"${escapePyString(k)}"`).join(', ')}${keywordsList.length === 1 ? ',' : ''})
    salario_minimo: float = ${Number(profile.salario_minimo) || 0}.0
    incluir_sem_salario: bool = ${profile.incluir_sem_salario ? 'True' : 'False'}
    escolaridade_alvo: str = "${escapePyString(profile.escolaridade)}"
    estados_aceitos: tuple[str, ...] = (${statesList.map((s) => `"${escapePyString(s)}"`).join(', ')}${statesList.length === 1 ? ',' : ''})

    # Perfil usado pelo Google Gemini para avaliar aderência
    perfil_candidato: str = (
        "${escapePyString(profile.perfil_candidato)}"
    )


DEFAULT_CONFIG = AgentConfig()
`;

  const scraperPy = `"""Módulo de web scraping para coletar concursos publicados no PCI Concursos."""

from __future__ import annotations

import hashlib
import re
from dataclasses import dataclass
from typing import Optional

import requests
from bs4 import BeautifulSoup


@dataclass
class Oportunidade:
    url_hash: str
    titulo: str
    orgao: str
    estado: str
    vagas: str
    salario_texto: str
    salario_num: Optional[float]
    cargos: str
    escolaridade: str
    prazo_inscricao: str
    url: str


def _limpar_texto(texto: str) -> str:
    return re.sub(r"\\s+", " ", texto).strip()


def _gerar_hash_url(url: str) -> str:
    return hashlib.sha256(url.strip().lower().encode("utf-8")).hexdigest()


def extrair_salario_brl(texto: str) -> Optional[float]:
    """Extrai o maior valor monetário em reais (R$) presente no texto."""
    encontrados = re.findall(r"R\\$\\s*([\\d.]+(?:,\\d{2})?)", texto, flags=re.IGNORECASE)
    maior = 0.0
    for valor in encontrados:
        normalizado = valor.replace(".", "").replace(",", ".")
        try:
            num = float(normalizado)
            if num > maior:
                maior = num
        except ValueError:
            continue
    return maior if maior > 0 else None


def coletar_oportunidades(url: str, timeout: int = 15, limite: int = 35) -> list[Oportunidade]:
    """Visita o portal alvo, baixa o HTML e extrai os editais publicados."""
    headers = {
        "User-Agent": (
            "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 "
            "(KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36"
        ),
        "Accept-Language": "pt-BR,pt;q=0.9",
    }

    resposta = requests.get(url, headers=headers, timeout=timeout)
    resposta.raise_for_status()

    soup = BeautifulSoup(resposta.text, "html.parser")
    oportunidades: list[Oportunidade] = []
    vistas_no_lote: set[str] = set()

    for bloco in soup.select(".ca"):
        if len(oportunidades) >= limite:
            break

        link_el = bloco.find("a", recursive=False)
        if not link_el or not link_el.get("href"):
            continue

        link = str(link_el["href"]).strip()
        if not link.startswith(("http://", "https://")):
            continue

        url_hash = _gerar_hash_url(link)
        if url_hash in vistas_no_lote:
            continue
        vistas_no_lote.add(url_hash)

        orgao = _limpar_texto(link_el.get_text()) or "Órgão não informado"
        titulo = _limpar_texto(str(link_el.get("title") or orgao))

        cc_el = bloco.select_one(".cc")
        estado = _limpar_texto(cc_el.get_text().replace("\\xa0", " ")) if cc_el else ""
        estado = estado or "Nacional"

        cd_el = bloco.select_one(".cd")
        escolaridade = "Não informada"
        cargos = "Diversos cargos"
        vagas = "Ver edital"
        salario_texto = "A consultar"
        salario_num: Optional[float] = None

        if cd_el:
            span_cargos = cd_el.find("span", recursive=False)
            if span_cargos:
                span_esc = span_cargos.find("span")
                if span_esc:
                    escolaridade = _limpar_texto(span_esc.get_text()) or escolaridade
                    span_esc.decompose()
                cargos = _limpar_texto(span_cargos.get_text()) or cargos
                span_cargos.decompose()

            resumo = _limpar_texto(cd_el.get_text())
            match_vagas = re.match(r"^(\\d[\\d.]*\\s*vagas?|Cadastro reserva)", resumo, re.IGNORECASE)
            if match_vagas:
                vagas = _limpar_texto(match_vagas.group(0))

            salario_num = extrair_salario_brl(resumo) or extrair_salario_brl(titulo)
            match_sal = re.search(r"(?:até\\s*)?R\\$\\s*[\\d.]+(?:,\\d{2})?", resumo, re.IGNORECASE)
            if match_sal:
                salario_texto = _limpar_texto(match_sal.group(0))

        ce_el = bloco.select_one(".ce")
        prazo = _limpar_texto(ce_el.get_text()) if ce_el else "Em andamento"

        oportunidades.append(
            Oportunidade(
                url_hash=url_hash,
                titulo=titulo,
                orgao=orgao,
                estado=estado,
                vagas=vagas,
                salario_texto=salario_texto,
                salario_num=salario_num,
                cargos=cargos,
                escolaridade=escolaridade,
                prazo_inscricao=prazo,
                url=link,
            )
        )

    return oportunidades
`;

  const databasePy = `"""Persistência em SQLite para impedir que oportunidades já vistas se repitam."""

from __future__ import annotations

import sqlite3
from datetime import datetime, timezone
from typing import Optional

from scraper import Oportunidade


class VagasDatabase:
    def __init__(self, db_path: str = "oportunidades.db") -> None:
        self.conn = sqlite3.connect(db_path)
        self.conn.row_factory = sqlite3.Row
        self._criar_tabelas()

    def _criar_tabelas(self) -> None:
        with self.conn:
            self.conn.execute(
                """
                CREATE TABLE IF NOT EXISTS oportunidades (
                    id INTEGER PRIMARY KEY AUTOINCREMENT,
                    url_hash TEXT UNIQUE NOT NULL,
                    titulo TEXT NOT NULL,
                    orgao TEXT NOT NULL,
                    estado TEXT,
                    vagas TEXT,
                    salario_texto TEXT,
                    salario_num REAL,
                    cargos TEXT,
                    escolaridade TEXT,
                    prazo_inscricao TEXT,
                    url TEXT NOT NULL,
                    passou_filtro INTEGER NOT NULL DEFAULT 0,
                    motivo_filtro TEXT,
                    compativel INTEGER,
                    veredito TEXT,
                    justificativa TEXT,
                    coletada_em TEXT NOT NULL
                )
                """
            )

    def ja_existe(self, url_hash: str) -> bool:
        cursor = self.conn.execute(
            "SELECT 1 FROM oportunidades WHERE url_hash = ? LIMIT 1",
            (url_hash,),
        )
        return cursor.fetchone() is not None

    def salvar_oportunidade(
        self,
        op: Oportunidade,
        passou_filtro: bool,
        motivo_filtro: str,
        compativel: Optional[bool] = None,
        veredito: Optional[str] = None,
        justificativa: Optional[str] = None,
    ) -> int:
        agora = datetime.now(timezone.utc).isoformat()
        with self.conn:
            cursor = self.conn.execute(
                """
                INSERT INTO oportunidades (
                    url_hash, titulo, orgao, estado, vagas, salario_texto,
                    salario_num, cargos, escolaridade, prazo_inscricao, url,
                    passou_filtro, motivo_filtro, compativel, veredito,
                    justificativa, coletada_em
                ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                """,
                (
                    op.url_hash,
                    op.titulo,
                    op.orgao,
                    op.estado,
                    op.vagas,
                    op.salario_texto,
                    op.salario_num,
                    op.cargos,
                    op.escolaridade,
                    op.prazo_inscricao,
                    op.url,
                    1 if passou_filtro else 0,
                    motivo_filtro,
                    None if compativel is None else (1 if compativel else 0),
                    veredito,
                    justificativa,
                    agora,
                ),
            )
            return int(cursor.lastrowid)

    def fechar(self) -> None:
        self.conn.close()
`;

  const filtersPy = `"""Filtragem determinística por área de atuação, salário mínimo, escolaridade e UF."""

from __future__ import annotations

import re
import unicodedata

from config import AgentConfig
from scraper import Oportunidade


def _normalizar(texto: str) -> str:
    nfkd = unicodedata.normalize("NFKD", texto)
    sem_acentos = "".join(c for c in nfkd if not unicodedata.combining(c))
    return sem_acentos.lower().strip()


def filtrar_oportunidade(op: Oportunidade, cfg: AgentConfig) -> tuple[bool, str]:
    """Retorna (aprovada, motivo) segundo os critérios configurados."""
    # 1. Salário mínimo
    if cfg.salario_minimo > 0:
        if op.salario_num is None:
            if not cfg.incluir_sem_salario:
                return False, "Salário não informado no resumo."
        elif op.salario_num < cfg.salario_minimo:
            return (
                False,
                f"Salário R$ {op.salario_num:,.2f} abaixo do mínimo (R$ {cfg.salario_minimo:,.2f}).",
            )

    # 2. Escolaridade
    alvo_esc = _normalizar(cfg.escolaridade_alvo)
    if alvo_esc and alvo_esc != "todos":
        esc_op = _normalizar(op.escolaridade)
        desconhecida = not esc_op or "nao informad" in esc_op or "consultar" in esc_op
        if not desconhecida and alvo_esc not in esc_op:
            return False, f"Escolaridade '{op.escolaridade}' diferente de '{cfg.escolaridade_alvo}'."

    # 3. Estados aceitos
    estados_cfg = [_normalizar(uf) for uf in cfg.estados_aceitos if _normalizar(uf)]
    if estados_cfg and "todos" not in estados_cfg:
        uf_op = _normalizar(op.estado)
        if uf_op not in ("", "nacional", "br") and not any(uf in uf_op for uf in estados_cfg):
            return False, f"Estado '{op.estado}' fora da lista aceita."

    # 4. Área de atuação / palavras-chave (com fronteira de palavra)
    chaves = [_normalizar(k) for k in cfg.areas_interesse if len(_normalizar(k)) >= 2]
    if chaves:
        texto_busca = _normalizar(f"{op.titulo} {op.orgao} {op.cargos}")
        encontradas = [
            k for k in chaves
            if re.search(rf"(?:^|[^a-z0-9]){re.escape(k)}(?:$|[^a-z0-9])", texto_busca)
        ]
        if not encontradas:
            return False, "Nenhuma palavra-chave de área encontrada."
        return True, f"Aprovada (palavras-chave: {', '.join(encontradas[:3])})"

    return True, "Aprovada nos critérios configurados."
`;

  const aiEvaluatorPy = `"""Avaliação semântica de compatibilidade usando o SDK oficial google-genai."""

from __future__ import annotations

import os
from typing import Literal

from google import genai
from google.genai import types
from pydantic import BaseModel

from config import AgentConfig
from scraper import Oportunidade


class AvaliacaoGemini(BaseModel):
    compativel: bool
    veredito: Literal[
        "Alta Compatibilidade",
        "Compatibilidade Moderada",
        "Baixa Compatibilidade",
    ]
    justificativa: str
    requisitos_chave: list[str]
    proximos_passos: str


def avaliar_com_gemini(op: Oportunidade, cfg: AgentConfig) -> AvaliacaoGemini:
    """Envia a oportunidade e o perfil do candidato para o Google Gemini avaliar."""
    api_key = os.getenv("GEMINI_API_KEY")
    if not api_key:
        raise RuntimeError("Defina a variável de ambiente GEMINI_API_KEY antes de executar.")

    client = genai.Client(api_key=api_key)

    prompt = f"""
Avalie se a oportunidade de concurso/emprego abaixo combina com o perfil do candidato.

PERFIL DO CANDIDATO ({cfg.nome_perfil}):
- Áreas de interesse: {", ".join(cfg.areas_interesse)}
- Salário mínimo desejado: R$ {cfg.salario_minimo:,.2f}
- Escolaridade alvo: {cfg.escolaridade_alvo}
- Descrição do perfil: {cfg.perfil_candidato}

OPORTUNIDADE COLETADA:
- Título: {op.titulo}
- Órgão: {op.orgao}
- Estado: {op.estado}
- Vagas: {op.vagas}
- Salário: {op.salario_texto}
- Cargos: {op.cargos}
- Escolaridade: {op.escolaridade}
- Inscrições até: {op.prazo_inscricao}
""".strip()

    response = client.models.generate_content(
        model=cfg.gemini_model,
        contents=prompt,
        config=types.GenerateContentConfig(
            system_instruction=(
                "Você é um consultor de carreira e concursos públicos no Brasil. "
                "Seja criterioso, objetivo e responda em português do Brasil."
            ),
            response_mime_type="application/json",
            response_schema=AvaliacaoGemini,
        ),
    )

    if not response.parsed:
        raise RuntimeError("Não foi possível estruturar a resposta retornada pelo Gemini.")
    return response.parsed
`;

  const mainPy = `"""Ponto de entrada do agente de busca e avaliação de vagas com Google Gemini."""

from __future__ import annotations

from dotenv import load_dotenv

from ai_evaluator import avaliar_com_gemini
from config import DEFAULT_CONFIG
from database import VagasDatabase
from filters import filtrar_oportunidade
from scraper import coletar_oportunidades


def executar_agente() -> None:
    load_dotenv()
    cfg = DEFAULT_CONFIG
    db = VagasDatabase(cfg.db_path)

    print(f"Iniciando coleta em: {cfg.portal_url}")
    coletadas = coletar_oportunidades(cfg.portal_url, timeout=cfg.request_timeout_sec)
    print(f"Total coletado no portal: {len(coletadas)}")

    duplicadas = 0
    novas = 0
    aprovadas = 0
    avaliadas = 0
    compativeis = 0

    try:
        for op in coletadas:
            # 1. Deduplicação: nunca repetir uma oportunidade já salva no SQLite
            if db.ja_existe(op.url_hash):
                duplicadas += 1
                continue

            novas += 1
            passou, motivo = filtrar_oportunidade(op, cfg)
            compativel = None
            veredito = None
            justificativa = None

            # 2. Avaliação com IA apenas para oportunidades novas que passaram nos filtros
            if passou:
                aprovadas += 1
                if avaliadas < cfg.max_avaliacoes_por_execucao:
                    try:
                        avaliacao = avaliar_com_gemini(op, cfg)
                        avaliadas += 1
                        compativel = avaliacao.compativel
                        veredito = avaliacao.veredito
                        justificativa = avaliacao.justificativa
                        if compativel:
                            compativeis += 1
                        print(f"\\n[IA: {veredito}] {op.orgao} — {op.salario_texto}")
                        print(f"Justificativa: {justificativa}")
                        print(f"Link: {op.url}")
                    except Exception as exc:
                        print(f"Aviso ao avaliar '{op.orgao}' com Gemini: {exc}")

            db.salvar_oportunidade(
                op=op,
                passou_filtro=passou,
                motivo_filtro=motivo,
                compativel=compativel,
                veredito=veredito,
                justificativa=justificativa,
            )
    finally:
        db.fechar()

    print("\\n--- Resumo da Execução ---")
    print(f"Coletadas: {len(coletadas)} | Duplicadas ignoradas: {duplicadas}")
    print(f"Novas salvas: {novas} | Aprovadas nos critérios: {aprovadas}")
    print(f"Avaliadas pelo Gemini: {avaliadas} | Compatíveis: {compativeis}")


if __name__ == "__main__":
    executar_agente()
`;

  const requirementsTxt = `requests>=2.32.0
beautifulsoup4>=4.12.3
google-genai>=1.0.0
python-dotenv>=1.0.1
pydantic>=2.8.0
`;

  const envExample = `# Obtenha sua chave gratuita no Google AI Studio: https://aistudio.google.com/apikey
GEMINI_API_KEY="sua_chave_gemini_aqui"
`;

  const readmeMd = `# Agente de Busca de Vagas e Concursos com Python + Google Gemini

Projeto modular que automatiza a coleta diária de concursos públicos e oportunidades, evita duplicidades com SQLite, aplica filtros de área/salário e utiliza o Google Gemini para avaliar a compatibilidade com o seu perfil profissional.

## Habilidades praticadas
1. **Web Scraping** (\`scraper.py\`): Extração de HTML real com \`requests\` e \`BeautifulSoup\`, além de parser de salários em BRL (\`R$\`).
2. **Banco de Dados** (\`database.py\`): Persistência em SQLite com restrição \`UNIQUE(url_hash)\` para nunca repetir oportunidades já vistas.
3. **Boas Práticas** (\`config.py\`, \`filters.py\`): Separação de responsabilidades, tipagem estática (\`dataclasses\`, \`type hints\`) e normalização de texto sem acentos.
4. **IA Generativa** (\`ai_evaluator.py\`): Integração com o SDK oficial \`google-genai\` usando saída JSON estruturada via Pydantic.

## Como executar localmente

\`\`\`bash
python -m venv .venv
source .venv/bin/activate  # No Windows: .venv\\Scripts\\activate
pip install -r requirements.txt
cp .env.example .env
# Adicione sua GEMINI_API_KEY no arquivo .env
python main.py
\`\`\`
`;

  return [
    { path: 'main.py', title: 'Orquestrador Principal', skill: 'Arquitetura & Fluxo', content: mainPy },
    { path: 'scraper.py', title: 'Coleta Web (Scraping)', skill: 'Web Scraping', content: scraperPy },
    { path: 'database.py', title: 'Banco SQLite (Deduplicação)', skill: 'Banco de Dados', content: databasePy },
    { path: 'filters.py', title: 'Filtros de Critérios', skill: 'Boas Práticas', content: filtersPy },
    { path: 'ai_evaluator.py', title: 'Avaliação Google Gemini', skill: 'IA Generativa', content: aiEvaluatorPy },
    { path: 'config.py', title: 'Perfil & Parâmetros', skill: 'Configuração', content: configPy },
    { path: 'requirements.txt', title: 'Dependências Python', skill: 'Ambiente', content: requirementsTxt },
    { path: '.env.example', title: 'Variáveis de Ambiente', skill: 'Segurança', content: envExample },
    { path: 'README.md', title: 'Documentação do Portfólio', skill: 'Portfólio', content: readmeMd },
  ];
}

export async function downloadPythonProjectZip(profile: ProfileConfig): Promise<void> {
  const files = buildPythonProjectFiles(profile);
  const zip = new JSZip();
  const root = zip.folder('agente-busca-vagas-python');
  if (!root) return;

  for (const file of files) {
    root.file(file.path, file.content);
  }

  const blob = await zip.generateAsync({ type: 'blob' });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = 'agente-busca-vagas-python.zip';
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
  URL.revokeObjectURL(url);
}
