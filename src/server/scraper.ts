import crypto from 'crypto';
import { load } from 'cheerio';
import type { PortalSourceId, PortalSourceInfo } from '../types.ts';

export const PORTAL_SOURCES: PortalSourceInfo[] = [
  {
    id: 'pci_nacional',
    nome: 'PCI Concursos — Nacional & Geral',
    url: 'https://www.pciconcursos.com.br/concursos/',
    descricao: 'Editais federais, estaduais e municipais publicados no portal PCI Concursos.',
  },
  {
    id: 'pci_sudeste',
    nome: 'PCI Concursos — Região Sudeste',
    url: 'https://www.pciconcursos.com.br/concursos/sudeste/',
    descricao: 'Concursos abertos em SP, RJ, MG e ES coletados do PCI Concursos.',
  },
  {
    id: 'pci_sul',
    nome: 'PCI Concursos — Região Sul',
    url: 'https://www.pciconcursos.com.br/concursos/sul/',
    descricao: 'Concursos abertos no PR, SC e RS coletados do PCI Concursos.',
  },
  {
    id: 'pci_nordeste',
    nome: 'PCI Concursos — Região Nordeste',
    url: 'https://www.pciconcursos.com.br/concursos/nordeste/',
    descricao: 'Concursos abertos nos estados do Nordeste coletados do PCI Concursos.',
  },
  {
    id: 'g1_concursos',
    nome: 'G1 Concursos e Emprego (RSS)',
    url: 'https://g1.globo.com/rss/g1/concursos-e-emprego/',
    descricao: 'Feed oficial de notícias e editais do portal G1 Concursos e Emprego.',
  },
];

export interface ScrapedOpportunity {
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
}

function cleanText(raw: string): string {
  return raw.replace(/\s+/g, ' ').trim();
}

function sanitizeHttpUrl(rawUrl: string): string | null {
  try {
    const parsed = new URL(rawUrl);
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      return parsed.toString();
    }
    return null;
  } catch {
    return null;
  }
}

export function hashUrl(url: string): string {
  return crypto.createHash('sha256').update(url.trim().toLowerCase()).digest('hex');
}

export function parseSalaryBRL(text: string): number | null {
  const matches = [...text.matchAll(/R\$\s*([\d.]+(?:,\d{2})?)/gi)];
  if (matches.length === 0) return null;

  let highest = 0;
  for (const m of matches) {
    const normalized = m[1].replace(/\./g, '').replace(',', '.');
    const val = parseFloat(normalized);
    if (!Number.isNaN(val) && val > highest) {
      highest = val;
    }
  }
  return highest > 0 ? highest : null;
}

function parsePciHtml(html: string, sourceName: string, limit = 36): ScrapedOpportunity[] {
  const $ = load(html);
  const results: ScrapedOpportunity[] = [];
  const seenInBatch = new Set<string>();

  $('.ca').each((_, el) => {
    if (results.length >= limit) return false;

    const anchor = $(el).children('a').first();
    const rawHref = anchor.attr('href') || '';
    const safeUrl = sanitizeHttpUrl(rawHref);
    if (!safeUrl) return;

    const urlHash = hashUrl(safeUrl);
    if (seenInBatch.has(urlHash)) return;
    seenInBatch.add(urlHash);

    const orgao = cleanText(anchor.text()) || 'Órgão não informado';
    const titulo = cleanText(anchor.attr('title') || '') || orgao;

    const estadoRaw = cleanText($(el).find('.cc').text().replace(/\u00a0/g, ' '));
    const estado = estadoRaw || 'Nacional';

    const cdEl = $(el).find('.cd').first();
    const spanLevel1 = cdEl.children('span').first();
    const spanLevel2 = spanLevel1.find('span').first();

    const escolaridade = cleanText(spanLevel2.text()) || 'Não informada';

    const span1Clone = spanLevel1.clone();
    span1Clone.find('span').remove();
    const cargos = cleanText(span1Clone.text()) || 'Diversos cargos';

    const cdClone = cdEl.clone();
    cdClone.find('span').remove();
    const vagasESalario = cleanText(cdClone.text());

    const vagasMatch = vagasESalario.match(/^(\d[\d.]*\s*vagas?|Cadastro reserva)/i);
    const vagasQtd = vagasMatch ? cleanText(vagasMatch[0]) : 'Vagas no edital';

    const salarioNum = parseSalaryBRL(vagasESalario) ?? parseSalaryBRL(titulo);
    const salarioMatch = vagasESalario.match(/(?:até\s*)?R\$\s*[\d.]+(?:,\d{2})?/i);
    const salarioTexto = salarioMatch
      ? cleanText(salarioMatch[0])
      : salarioNum
        ? `R$ ${salarioNum.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}`
        : 'A consultar no edital';

    const prazoInscricao = cleanText($(el).find('.ce').text()) || 'Em andamento';

    results.push({
      url_hash: urlHash,
      titulo,
      orgao,
      fonte: sourceName,
      estado,
      vagas_qtd: vagasQtd,
      salario_texto: salarioTexto,
      salario_num: salarioNum,
      cargos,
      escolaridade,
      prazo_inscricao: prazoInscricao,
      url: safeUrl,
    });
  });

  return results;
}

function parseG1Rss(xml: string, sourceName: string, limit = 30): ScrapedOpportunity[] {
  const $ = load(xml, { xmlMode: true });
  const results: ScrapedOpportunity[] = [];
  const seenInBatch = new Set<string>();

  $('item').each((_, el) => {
    if (results.length >= limit) return false;

    const rawLink = cleanText($(el).find('link').text());
    const safeUrl = sanitizeHttpUrl(rawLink);
    if (!safeUrl) return;

    const urlHash = hashUrl(safeUrl);
    if (seenInBatch.has(urlHash)) return;
    seenInBatch.add(urlHash);

    const titulo = cleanText($(el).find('title').text()) || 'Oportunidade G1';
    const descHtml = $(el).find('description').text() || '';
    const descText = cleanText(load(descHtml).text());
    const pubDateRaw = cleanText($(el).find('pubDate').text());

    const salarioNum = parseSalaryBRL(`${titulo} ${descText}`);
    const salarioMatch = `${titulo} ${descText}`.match(/(?:até\s*)?R\$\s*[\d.]+(?:,\d{2})?/i);
    const salarioTexto = salarioMatch
      ? cleanText(salarioMatch[0])
      : salarioNum
        ? `R$ ${salarioNum.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}`
        : 'Consultar matéria';

    const vagasMatch = `${titulo} ${descText}`.match(/(\d[\d.]*\s*vagas?)/i);
    const vagasQtd = vagasMatch ? cleanText(vagasMatch[1]) : 'Ver edital';

    let prazo = 'Publicado recentemente';
    if (pubDateRaw) {
      const d = new Date(pubDateRaw);
      if (!Number.isNaN(d.getTime())) {
        prazo = `Publ. ${d.toLocaleDateString('pt-BR')}`;
      }
    }

    results.push({
      url_hash: urlHash,
      titulo,
      orgao: 'G1 Concursos e Emprego',
      fonte: sourceName,
      estado: 'Nacional',
      vagas_qtd: vagasQtd,
      salario_texto: salarioTexto,
      salario_num: salarioNum,
      cargos: descText ? descText.slice(0, 140) : titulo,
      escolaridade: 'Consultar edital',
      prazo_inscricao: prazo,
      url: safeUrl,
    });
  });

  return results;
}

export async function scrapePortal(sourceId: PortalSourceId): Promise<ScrapedOpportunity[]> {
  const source = PORTAL_SOURCES.find((s) => s.id === sourceId);
  if (!source) {
    throw new Error(`Fonte de coleta inválida: ${sourceId}`);
  }

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 15000);

  try {
    const response = await fetch(source.url, {
      signal: controller.signal,
      headers: {
        'User-Agent': 'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36',
        Accept: 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
        'Accept-Language': 'pt-BR,pt;q=0.9,en;q=0.8',
      },
    });

    if (!response.ok) {
      throw new Error(`Falha ao acessar ${source.nome} (HTTP ${response.status}).`);
    }

    const body = await response.text();
    if (source.id === 'g1_concursos') {
      return parseG1Rss(body, source.nome);
    }
    return parsePciHtml(body, source.nome);
  } finally {
    clearTimeout(timeout);
  }
}
