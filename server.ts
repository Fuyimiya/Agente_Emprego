import 'dotenv/config';
import express from 'express';
import fs from 'fs';
import path from 'path';
import { createServer as createViteServer } from 'vite';
import {
  getOpportunityById,
  getProfile,
  getStats,
  insertExecutionLog,
  insertOpportunity,
  listExecutions,
  listOpportunities,
  opportunityExists,
  resetDatabaseRecords,
  saveOpportunityEvaluation,
  setOpportunityArchived,
  updateOpportunityFilterStatus,
  updateProfile,
} from './src/server/db.ts';
import { evaluateOpportunityFilter } from './src/server/filter.ts';
import { evaluateOpportunityWithGemini } from './src/server/gemini.ts';
import { PORTAL_SOURCES, scrapePortal } from './src/server/scraper.ts';
import type { OpportunityRecord, PortalSourceId } from './src/types.ts';

const PORT = 3000;

async function createApp() {
  const app = express();
  app.use(express.json({ limit: '1mb' }));

  // Sincroniza status de filtro das vagas salvas com a regra atual do perfil
  try {
    const currentProfile = getProfile();
    for (const opp of listOpportunities()) {
      const resFilter = evaluateOpportunityFilter(opp, currentProfile);
      if (opp.passou_filtro !== resFilter.passou || opp.motivo_filtro !== resFilter.motivo) {
        updateOpportunityFilterStatus(opp.id, resFilter.passou, resFilter.motivo);
      }
    }
  } catch {
    // Segue inicialização normal caso o banco ainda esteja vazio
  }

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, timestamp: new Date().toISOString() });
  });

  app.get('/api/dashboard', (_req, res) => {
    try {
      const profile = getProfile();
      const opportunities = listOpportunities();
      const executions = listExecutions();
      const stats = getStats();
      res.json({
        profile,
        sources: PORTAL_SOURCES,
        opportunities,
        executions,
        stats,
      });
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Erro ao carregar dados do banco SQLite.';
      res.status(500).json({ error: message });
    }
  });

  app.put('/api/profile', (req, res) => {
    try {
      const body = req.body ?? {};
      const validSourceIds = new Set<string>(PORTAL_SOURCES.map((s) => s.id));
      const fontePadrao: PortalSourceId = validSourceIds.has(String(body.fonte_padrao))
        ? (String(body.fonte_padrao) as PortalSourceId)
        : 'pci_nacional';

      const salarioMinimo = Number(body.salario_minimo);
      if (Number.isNaN(salarioMinimo) || salarioMinimo < 0) {
        res.status(400).json({ error: 'Salário mínimo inválido.' });
        return;
      }

      const nomePerfil = String(body.nome_perfil ?? '').trim();
      const perfilCandidato = String(body.perfil_candidato ?? '').trim();
      if (!nomePerfil || !perfilCandidato) {
        res.status(400).json({ error: 'Nome do perfil e descrição do candidato são obrigatórios.' });
        return;
      }

      const updated = updateProfile({
        nome_perfil: nomePerfil.slice(0, 120),
        areas_interesse: String(body.areas_interesse ?? '').slice(0, 600),
        salario_minimo: salarioMinimo,
        incluir_sem_salario: Boolean(body.incluir_sem_salario),
        escolaridade: String(body.escolaridade ?? 'Todos').slice(0, 60),
        estados: String(body.estados ?? 'Todos').slice(0, 120),
        perfil_candidato: perfilCandidato.slice(0, 2500),
        fonte_padrao: fontePadrao,
      });

      // Reaplicar filtros locais nas vagas já salvas (sem apagar avaliações já feitas)
      const all = listOpportunities();
      for (const opp of all) {
        const filterRes = evaluateOpportunityFilter(opp, updated);
        updateOpportunityFilterStatus(opp.id, filterRes.passou, filterRes.motivo);
      }

      res.json({ profile: updated });
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Erro ao salvar perfil.';
      res.status(500).json({ error: message });
    }
  });

  app.post('/api/agent/run', async (req, res) => {
    try {
      const profile = getProfile();
      const requestedSource = String(req.body?.sourceId || profile.fonte_padrao);
      const sourceInfo = PORTAL_SOURCES.find((s) => s.id === requestedSource);
      if (!sourceInfo) {
        res.status(400).json({ error: 'Portal selecionado não é suportado.' });
        return;
      }

      const scraped = await scrapePortal(sourceInfo.id);
      let duplicadasIgnoradas = 0;
      let filtradasCriterios = 0;
      const novasSalvas: OpportunityRecord[] = [];

      for (const item of scraped) {
        if (opportunityExists(item.url_hash)) {
          duplicadasIgnoradas += 1;
          continue;
        }

        const filterResult = evaluateOpportunityFilter(item, profile);
        if (filterResult.passou) {
          filtradasCriterios += 1;
        }

        const inserted = insertOpportunity({
          ...item,
          passou_filtro: filterResult.passou,
          motivo_filtro: filterResult.motivo,
        });
        novasSalvas.push(inserted);
      }

      const paraAvaliar = novasSalvas.filter((o) => o.passou_filtro).slice(0, 5);
      let avaliadasGemini = 0;
      let compativeisIa = 0;
      let geminiErro: string | null = null;

      for (const opp of paraAvaliar) {
        try {
          const evaluation = await evaluateOpportunityWithGemini(opp, profile);
          const updated = saveOpportunityEvaluation(opp.id, evaluation);
          avaliadasGemini += 1;
          if (updated.compativel) {
            compativeisIa += 1;
          }
          const idx = novasSalvas.findIndex((o) => o.id === updated.id);
          if (idx !== -1) {
            novasSalvas[idx] = updated;
          }
        } catch (err) {
          if (!geminiErro) {
            geminiErro =
              err instanceof Error ? err.message : 'Erro ao consultar o Google Gemini.';
          }
          break;
        }
      }

      const execution = insertExecutionLog({
        fonte: sourceInfo.nome,
        total_coletadas: scraped.length,
        duplicadas_ignoradas: duplicadasIgnoradas,
        novas_salvas: novasSalvas.length,
        filtradas_criterios: filtradasCriterios,
        avaliadas_gemini: avaliadasGemini,
        compativeis_ia: compativeisIa,
      });

      res.json({
        execution,
        novas_oportunidades: novasSalvas,
        gemini_erro: geminiErro,
      });
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Erro durante a execução do agente.';
      res.status(502).json({ error: message });
    }
  });

  app.post('/api/jobs/evaluate-pending', async (_req, res) => {
    try {
      const profile = getProfile();
      const pending = listOpportunities()
        .filter((o) => !o.arquivada && o.passou_filtro && !o.avaliada_ia)
        .slice(0, 5);

      let avaliadas = 0;
      let geminiErro: string | null = null;

      for (const opp of pending) {
        try {
          const evaluation = await evaluateOpportunityWithGemini(opp, profile);
          saveOpportunityEvaluation(opp.id, evaluation);
          avaliadas += 1;
        } catch (err) {
          geminiErro = err instanceof Error ? err.message : 'Erro ao avaliar pendentes.';
          break;
        }
      }

      res.json({ avaliadas, gemini_erro: geminiErro });
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Erro ao avaliar pendentes.';
      res.status(502).json({ error: message });
    }
  });

  app.post('/api/jobs/:id/evaluate', async (req, res) => {
    try {
      const id = Number(req.params.id);
      if (!Number.isInteger(id) || id <= 0) {
        res.status(400).json({ error: 'ID de vaga inválido.' });
        return;
      }

      const opp = getOpportunityById(id);
      if (!opp) {
        res.status(404).json({ error: 'Oportunidade não encontrada no banco.' });
        return;
      }

      const profile = getProfile();
      const evaluation = await evaluateOpportunityWithGemini(opp, profile);
      const updated = saveOpportunityEvaluation(id, evaluation);
      res.json({ opportunity: updated });
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Erro ao avaliar oportunidade com o Gemini.';
      res.status(502).json({ error: message });
    }
  });

  app.patch('/api/jobs/:id/archive', (req, res) => {
    try {
      const id = Number(req.params.id);
      if (!Number.isInteger(id) || id <= 0) {
        res.status(400).json({ error: 'ID inválido.' });
        return;
      }

      const archived = Boolean(req.body?.archived);
      const updated = setOpportunityArchived(id, archived);
      if (!updated) {
        res.status(404).json({ error: 'Oportunidade não encontrada.' });
        return;
      }
      res.json({ opportunity: updated });
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Erro ao atualizar registro.';
      res.status(500).json({ error: message });
    }
  });

  app.delete('/api/database/reset', (_req, res) => {
    try {
      resetDatabaseRecords();
      res.json({ ok: true });
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Erro ao limpar banco de dados.';
      res.status(500).json({ error: message });
    }
  });

  const isProd = process.env.NODE_ENV === 'production';
  const distDir = path.resolve(process.cwd(), 'dist');

  if (isProd && fs.existsSync(distDir)) {
    app.use(express.static(distDir));
    app.get('*all', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  } else {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`EditalRadar server running at http://localhost:${PORT}`);
  });
}

createApp().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
