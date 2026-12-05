import { useCallback, useEffect, useState } from 'react';
import {
  Code2,
  Database,
  LayoutDashboard,
  Loader2,
  Menu,
  Play,
  SlidersHorizontal,
  X,
} from 'lucide-react';
import { BrandLogo } from './components/BrandLogo';
import { DashboardView } from './components/DashboardView';
import { DatabaseHistoryView } from './components/DatabaseHistoryView';
import { ProfileView } from './components/ProfileView';
import { PythonProjectView } from './components/PythonProjectView';
import type {
  DashboardResponse,
  PortalSourceId,
  ProfileConfig,
  RunAgentResponse,
} from './types';

type ActiveView = 'dashboard' | 'database' | 'profile' | 'python';

const NAV_ITEMS: Array<{ id: ActiveView; label: string; icon: typeof LayoutDashboard }> = [
  { id: 'dashboard', label: 'Painel do Agente', icon: LayoutDashboard },
  { id: 'database', label: 'Banco & Histórico', icon: Database },
  { id: 'profile', label: 'Perfil e Filtros', icon: SlidersHorizontal },
  { id: 'python', label: 'Projeto Python', icon: Code2 },
];

export default function App() {
  const [activeView, setActiveView] = useState<ActiveView>('dashboard');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const [data, setData] = useState<DashboardResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [selectedSource, setSelectedSource] = useState<PortalSourceId>('pci_nacional');
  const [runningAgent, setRunningAgent] = useState(false);
  const [runError, setRunError] = useState<string | null>(null);
  const [geminiWarning, setGeminiWarning] = useState<string | null>(null);
  const [evaluatingId, setEvaluatingId] = useState<number | null>(null);
  const [evaluatingPending, setEvaluatingPending] = useState(false);

  const fetchDashboard = useCallback(async (syncSource = false) => {
    try {
      const res = await fetch('/api/dashboard');
      if (!res.ok) {
        const body = (await res.json().catch(() => ({}))) as { error?: string };
        throw new Error(body.error || `Erro HTTP ${res.status}`);
      }
      const payload = (await res.json()) as DashboardResponse;
      setData(payload);
      if (syncSource && payload.profile?.fonte_padrao) {
        setSelectedSource(payload.profile.fonte_padrao);
      }
      setLoadError(null);
    } catch (err) {
      setLoadError(err instanceof Error ? err.message : 'Erro ao conectar com o servidor.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void fetchDashboard(true);
  }, [fetchDashboard]);

  async function handleRunAgent() {
    setRunningAgent(true);
    setRunError(null);
    setGeminiWarning(null);
    try {
      const res = await fetch('/api/agent/run', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ sourceId: selectedSource }),
      });
      const body = (await res.json().catch(() => ({}))) as Partial<RunAgentResponse> & {
        error?: string;
      };
      if (!res.ok) {
        throw new Error(body.error || `Falha na execução (HTTP ${res.status})`);
      }
      if (body.gemini_erro) {
        setGeminiWarning(body.gemini_erro);
      }
      await fetchDashboard(false);
      setActiveView('dashboard');
    } catch (err) {
      setRunError(err instanceof Error ? err.message : 'Falha ao executar o agente.');
    } finally {
      setRunningAgent(false);
    }
  }

  async function handleEvaluateOne(id: number) {
    setEvaluatingId(id);
    setGeminiWarning(null);
    try {
      const res = await fetch(`/api/jobs/${id}/evaluate`, { method: 'POST' });
      const body = (await res.json().catch(() => ({}))) as { error?: string };
      if (!res.ok) {
        throw new Error(body.error || `Erro HTTP ${res.status}`);
      }
      await fetchDashboard(false);
    } catch (err) {
      setGeminiWarning(err instanceof Error ? err.message : 'Erro ao avaliar com Gemini.');
    } finally {
      setEvaluatingId(null);
    }
  }

  async function handleEvaluatePending() {
    setEvaluatingPending(true);
    setGeminiWarning(null);
    try {
      const res = await fetch('/api/jobs/evaluate-pending', { method: 'POST' });
      const body = (await res.json().catch(() => ({}))) as {
        avaliadas?: number;
        gemini_erro?: string | null;
        error?: string;
      };
      if (!res.ok) {
        throw new Error(body.error || `Erro HTTP ${res.status}`);
      }
      if (body.gemini_erro) {
        setGeminiWarning(body.gemini_erro);
      }
      await fetchDashboard(false);
    } catch (err) {
      setGeminiWarning(err instanceof Error ? err.message : 'Erro ao avaliar pendentes.');
    } finally {
      setEvaluatingPending(false);
    }
  }

  async function handleToggleArchive(id: number, archived: boolean) {
    const res = await fetch(`/api/jobs/${id}/archive`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ archived }),
    });
    if (res.ok) {
      await fetchDashboard(false);
    }
  }

  async function handleSaveProfile(updated: Omit<ProfileConfig, 'id' | 'atualizado_em'>) {
    const res = await fetch('/api/profile', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(updated),
    });
    const body = (await res.json().catch(() => ({}))) as { error?: string };
    if (!res.ok) {
      throw new Error(body.error || `Erro HTTP ${res.status}`);
    }
    setSelectedSource(updated.fonte_padrao);
    await fetchDashboard(false);
  }

  async function handleResetDatabase() {
    const res = await fetch('/api/database/reset', { method: 'DELETE' });
    if (res.ok) {
      setGeminiWarning(null);
      setRunError(null);
      await fetchDashboard(false);
    }
  }

  const activeNavLabel = NAV_ITEMS.find((n) => n.id === activeView)?.label ?? 'Painel do Agente';

  return (
    <div className="canvas-ambient min-h-screen text-slate-900 flex">
      {/* Sidebar Desktop */}
      <aside className="sidebar-surface hidden lg:flex lg:w-[252px] lg:shrink-0 lg:flex-col lg:border-r lg:border-slate-800/80 text-slate-200">
        <div className="flex h-16 items-center gap-3 border-b border-white/10 px-6">
          <BrandLogo className="h-8 w-8 shrink-0 shadow-sm shadow-blue-950/60" />
          <span className="font-display text-lg font-bold tracking-tight text-white whitespace-nowrap">
            EditalRadar
          </span>
        </div>

        <nav className="flex-1 space-y-1.5 p-4">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = activeView === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveView(item.id)}
                className={`flex w-full items-center gap-3 rounded-lg px-3.5 py-2.5 text-sm font-medium transition-all whitespace-nowrap cursor-pointer ${
                  active
                    ? 'bg-gradient-to-r from-blue-600 to-indigo-600 text-white shadow-md shadow-blue-950/50'
                    : 'text-slate-300 hover:bg-white/8 hover:text-white'
                }`}
              >
                <Icon className={`h-4 w-4 shrink-0 ${active ? 'text-cyan-200' : 'text-slate-400'}`} />
                <span>{item.label}</span>
              </button>
            );
          })}
        </nav>

        {data && (
          <div className="m-4 rounded-xl border border-white/10 bg-white/[0.04] p-4 text-xs">
            <p className="font-medium text-slate-400">Resumo SQLite</p>
            <dl className="mt-3 space-y-2.5">
              <div className="flex items-center justify-between">
                <dt className="text-slate-300">Salvas no banco</dt>
                <dd className="font-mono font-semibold text-white tabular-nums">
                  {data.stats.total_banco}
                </dd>
              </div>
              <div className="flex items-center justify-between">
                <dt className="text-slate-300">Aprovadas filtro</dt>
                <dd className="font-mono font-semibold text-cyan-300 tabular-nums">
                  {data.stats.passaram_filtro}
                </dd>
              </div>
              <div className="flex items-center justify-between">
                <dt className="text-slate-300">Compatíveis (IA)</dt>
                <dd className="font-mono font-semibold text-emerald-400 tabular-nums">
                  {data.stats.compativeis}
                </dd>
              </div>
            </dl>
          </div>
        )}
      </aside>

      {/* Drawer Mobile */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-40 flex lg:hidden">
          <div
            className="fixed inset-0 bg-slate-950/60 backdrop-blur-[1px]"
            onClick={() => setMobileMenuOpen(false)}
          />
          <aside className="sidebar-surface relative z-50 flex w-64 flex-col text-slate-200 shadow-2xl">
            <div className="flex h-16 items-center justify-between border-b border-white/10 px-5">
              <div className="flex items-center gap-2.5">
                <BrandLogo className="h-7 w-7 shrink-0" />
                <span className="font-display text-lg font-bold tracking-tight text-white">
                  EditalRadar
                </span>
              </div>
              <button
                type="button"
                aria-label="Fechar menu"
                onClick={() => setMobileMenuOpen(false)}
                className="rounded-md p-1.5 text-slate-400 hover:bg-white/10 hover:text-white"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <nav className="flex-1 space-y-1.5 p-4">
              {NAV_ITEMS.map((item) => {
                const Icon = item.icon;
                const active = activeView === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      setActiveView(item.id);
                      setMobileMenuOpen(false);
                    }}
                    className={`flex w-full items-center gap-3 rounded-lg px-3.5 py-2.5 text-sm font-medium transition-all whitespace-nowrap ${
                      active
                        ? 'bg-gradient-to-r from-blue-600 to-indigo-600 text-white shadow-md'
                        : 'text-slate-300 hover:bg-white/8 hover:text-white'
                    }`}
                  >
                    <Icon className="h-4 w-4 shrink-0" />
                    <span>{item.label}</span>
                  </button>
                );
              })}
            </nav>
          </aside>
        </div>
      )}

      {/* Área Principal */}
      <div className="flex min-w-0 flex-1 flex-col">
        <div className="h-[3px] w-full bg-gradient-to-r from-blue-600 via-indigo-500 to-cyan-500" />
        <header className="flex h-16 items-center justify-between gap-8 border-b border-slate-200/90 bg-white/95 px-4 backdrop-blur-sm sm:px-8">
          <div className="flex min-w-0 items-center gap-3">
            <button
              type="button"
              aria-label="Abrir navegação"
              onClick={() => setMobileMenuOpen(true)}
              className="rounded-md p-2 text-slate-600 hover:bg-slate-100 lg:hidden"
            >
              <Menu className="h-5 w-5" />
            </button>
            <div className="flex items-center gap-2 text-sm whitespace-nowrap truncate">
              <span className="font-medium text-slate-400 hidden sm:inline">EditalRadar</span>
              <span className="text-slate-300 hidden sm:inline" aria-hidden="true">/</span>
              <h1 className="font-display font-semibold text-slate-900 truncate">
                {activeNavLabel}
              </h1>
            </div>
          </div>

          <button
            type="button"
            onClick={handleRunAgent}
            disabled={runningAgent || loading}
            className="inline-flex items-center gap-2 rounded-lg bg-gradient-to-r from-blue-600 to-indigo-600 px-4 py-2 text-xs font-semibold text-white shadow-sm shadow-blue-600/20 transition-all hover:from-blue-700 hover:to-indigo-700 disabled:opacity-60 whitespace-nowrap shrink-0 cursor-pointer"
          >
            {runningAgent ? (
              <>
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
                <span>Executando...</span>
              </>
            ) : (
              <>
                <Play className="h-3.5 w-3.5" />
                <span>Executar Agente</span>
              </>
            )}
          </button>
        </header>

        <main className="mx-auto w-full max-w-[1280px] flex-1 px-4 py-6 sm:px-8">
          {runError && (
            <div className="mb-6 rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-xs text-rose-800">
              <strong>Erro na coleta:</strong> {runError}
            </div>
          )}

          {loading ? (
            <div className="space-y-4">
              <div className="h-28 animate-pulse rounded-lg border border-slate-200 bg-white" />
              <div className="h-80 animate-pulse rounded-lg border border-slate-200 bg-white" />
            </div>
          ) : loadError || !data ? (
            <div className="rounded-lg border border-rose-200 bg-white p-6 text-sm text-rose-700">
              {loadError || 'Não foi possível carregar os dados iniciais.'}
            </div>
          ) : (
            <>
              {activeView === 'dashboard' && (
                <DashboardView
                  profile={data.profile}
                  sources={data.sources}
                  opportunities={data.opportunities}
                  latestExecution={data.executions[0] ?? null}
                  selectedSource={selectedSource}
                  onChangeSource={setSelectedSource}
                  running={runningAgent}
                  evaluatingId={evaluatingId}
                  evaluatingPending={evaluatingPending}
                  geminiWarning={geminiWarning}
                  onRunAgent={handleRunAgent}
                  onEvaluateOne={handleEvaluateOne}
                  onEvaluatePending={handleEvaluatePending}
                  onToggleArchive={handleToggleArchive}
                  onGoToProfile={() => setActiveView('profile')}
                />
              )}

              {activeView === 'database' && (
                <DatabaseHistoryView
                  executions={data.executions}
                  totalBanco={data.stats.total_banco}
                  onRunAgent={handleRunAgent}
                  running={runningAgent}
                />
              )}

              {activeView === 'profile' && (
                <ProfileView
                  profile={data.profile}
                  sources={data.sources}
                  onSaveProfile={handleSaveProfile}
                  onResetDatabase={handleResetDatabase}
                />
              )}

              {activeView === 'python' && <PythonProjectView profile={data.profile} />}
            </>
          )}
        </main>
      </div>
    </div>
  );
}
