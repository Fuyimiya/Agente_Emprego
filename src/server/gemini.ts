import { GoogleGenAI, Type } from '@google/genai';
import type { EvaluationVerdict, OpportunityRecord, ProfileConfig } from '../types.ts';

export interface GeminiEvaluation {
  compativel: boolean;
  veredito: EvaluationVerdict;
  justificativa: string;
  requisitos_chave: string[];
  proximos_passos: string;
}

function getGeminiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    throw new Error(
      'Chave GEMINI_API_KEY não configurada no servidor. Verifique o painel Settings > Secrets.',
    );
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function isTransientHighDemandError(err: unknown): boolean {
  const msg = err instanceof Error ? err.message : String(err);
  return (
    msg.includes('503') ||
    msg.includes('UNAVAILABLE') ||
    msg.includes('high demand') ||
    msg.includes('429') ||
    msg.includes('RESOURCE_EXHAUSTED')
  );
}

function formatGeminiError(err: unknown): Error {
  const raw = err instanceof Error ? err.message : String(err);
  if (raw.includes('503') || raw.includes('UNAVAILABLE') || raw.includes('high demand')) {
    return new Error(
      'O serviço do Google Gemini está com pico temporário de demanda (503). Aguarde alguns instantes e clique em "Avaliar com Gemini" ou "Avaliar Pendentes".',
    );
  }
  if (raw.includes('429') || raw.includes('RESOURCE_EXHAUSTED')) {
    return new Error(
      'Limite temporário de requisições do Gemini atingido (429). Aguarde alguns segundos antes de avaliar mais vagas.',
    );
  }
  if (raw.includes('403') || raw.includes('PERMISSION_DENIED') || raw.includes('API_KEY_INVALID')) {
    return new Error(
      'Chave da API Gemini inválida ou sem permissão. Verifique a configuração em Settings > Secrets.',
    );
  }
  return err instanceof Error ? err : new Error(raw);
}

async function callGeminiModel(
  ai: GoogleGenAI,
  model: string,
  prompt: string,
) {
  return ai.models.generateContent({
    model,
    contents: prompt,
    config: {
      systemInstruction:
        'Responda estritamente no formato JSON especificado, em português do Brasil claro, objetivo e sem exageros.',
      responseMimeType: 'application/json',
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          compativel: {
            type: Type.BOOLEAN,
            description: 'true se a vaga é uma boa combinação para o perfil, false caso contrário.',
          },
          veredito: {
            type: Type.STRING,
            description:
              'Exatamente uma das opções: "Alta Compatibilidade", "Compatibilidade Moderada" ou "Baixa Compatibilidade".',
          },
          justificativa: {
            type: Type.STRING,
            description: 'Explicação clara em 2 a 4 frases comparando a vaga ao perfil.',
          },
          requisitos_chave: {
            type: Type.ARRAY,
            items: { type: Type.STRING },
            description: 'Lista curta com 2 a 4 requisitos ou destaques da oportunidade.',
          },
          proximos_passos: {
            type: Type.STRING,
            description: 'Recomendação prática para o candidato.',
          },
        },
        required: ['compativel', 'veredito', 'justificativa', 'requisitos_chave', 'proximos_passos'],
      },
    },
  });
}

export async function evaluateOpportunityWithGemini(
  opp: Pick<
    OpportunityRecord,
    'titulo' | 'orgao' | 'estado' | 'vagas_qtd' | 'salario_texto' | 'cargos' | 'escolaridade' | 'prazo_inscricao' | 'fonte'
  >,
  profile: ProfileConfig,
): Promise<GeminiEvaluation> {
  const ai = getGeminiClient();

  const prompt = `
Você é um consultor especialista em concursos públicos e carreira em tecnologia no Brasil.
Avalie se a oportunidade coletada abaixo é uma boa combinação para o perfil do candidato e forneça uma justificativa objetiva em português do Brasil.

=== PERFIL DO CANDIDATO ===
Objetivo: ${profile.nome_perfil}
Áreas de interesse: ${profile.areas_interesse}
Salário mínimo desejado: R$ ${profile.salario_minimo.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}
Escolaridade alvo: ${profile.escolaridade}
Estados aceitos: ${profile.estados}
Descrição completa do perfil:
${profile.perfil_candidato}

=== OPORTUNIDADE COLETADA ===
Título / Edital: ${opp.titulo}
Órgão / Empresa: ${opp.orgao}
Fonte: ${opp.fonte}
Localidade / UF: ${opp.estado}
Vagas: ${opp.vagas_qtd}
Remuneração informada: ${opp.salario_texto}
Cargos / Descrição: ${opp.cargos}
Escolaridade exigida: ${opp.escolaridade}
Prazo de inscrição: ${opp.prazo_inscricao}

Instruções:
- Seja honesto e criterioso. Se os cargos listados não tiverem relação clara com o perfil, marque compativel = false e veredito = "Baixa Compatibilidade".
- Se houver aderência parcial ou vagas amplas com possibilidade de aproveitamento, use "Compatibilidade Moderada".
- Se houver forte aderência entre formação/área, salário e cargos, marque compativel = true e veredito = "Alta Compatibilidade".
- Na justificativa (2 a 4 frases diretas), cite explicitamente os cargos, a remuneração e o alinhamento com o perfil informado.
- Em requisitos_chave, extraia 2 a 4 pontos principais prováveis ou explícitos da oportunidade.
- Em proximos_passos, sugira 1 ação prática (ex.: ler o edital para checar conteúdo programático de TI, verificar taxa/prazo de inscrição, etc.).
`.trim();

  const attemptPlan: Array<{ model: string; delayMs: number }> = [
    { model: 'gemini-4-hydrogen', delayMs: 0 },
    { model: 'gemini-4-hydrogen', delayMs: 1200 },
    { model: 'gemini-3.1-flash-lite', delayMs: 1500 },
  ];

  let responseText = '';
  let lastError: unknown = null;

  for (const step of attemptPlan) {
    if (step.delayMs > 0) {
      await sleep(step.delayMs);
    }
    try {
      const response = await callGeminiModel(ai, step.model, prompt);
      responseText = (response.text ?? '').trim();
      if (responseText) {
        lastError = null;
        break;
      }
      lastError = new Error('O Gemini retornou uma resposta vazia ao avaliar a oportunidade.');
    } catch (err) {
      lastError = err;
      if (!isTransientHighDemandError(err)) {
        throw formatGeminiError(err);
      }
    }
  }

  if (lastError) {
    throw formatGeminiError(lastError);
  }

  const parsed = JSON.parse(responseText) as Partial<GeminiEvaluation>;
  const allowedVerdicts: EvaluationVerdict[] = [
    'Alta Compatibilidade',
    'Compatibilidade Moderada',
    'Baixa Compatibilidade',
  ];
  const veredito: EvaluationVerdict = allowedVerdicts.includes(parsed.veredito as EvaluationVerdict)
    ? (parsed.veredito as EvaluationVerdict)
    : parsed.compativel
      ? 'Alta Compatibilidade'
      : 'Baixa Compatibilidade';

  return {
    compativel: Boolean(parsed.compativel),
    veredito,
    justificativa: String(parsed.justificativa || 'Avaliação concluída.'),
    requisitos_chave: Array.isArray(parsed.requisitos_chave)
      ? parsed.requisitos_chave.slice(0, 5).map((r) => String(r))
      : [],
    proximos_passos: String(parsed.proximos_passos || 'Consultar o edital completo no link oficial.'),
  };
}
