import { useState, type FormEvent } from 'react';
import { Check, Loader2, Save, Trash2 } from 'lucide-react';
import type { PortalSourceId, PortalSourceInfo, ProfileConfig } from '../types';

interface ProfileViewProps {
  profile: ProfileConfig;
  sources: PortalSourceInfo[];
  onSaveProfile: (updated: Omit<ProfileConfig, 'id' | 'atualizado_em'>) => Promise<void>;
  onResetDatabase: () => Promise<void>;
}

const PRESETS: Array<{
  label: string;
  nome_perfil: string;
  areas_interesse: string;
  salario_minimo: number;
  escolaridade: string;
  perfil_candidato: string;
}> = [
  {
    label: 'TI, Software & Dados',
    nome_perfil: 'Analista de Tecnologia & Dados',
    areas_interesse:
      'Tecnologia da Informação, Desenvolvimento, Sistemas, Dados, Analista, Engenharia, Software, TI',
    salario_minimo: 5000,
    escolaridade: 'Superior',
    perfil_candidato:
      'Formação superior em Ciência da Computação ou Sistemas de Informação. Experiência com Python, SQL, bancos de dados relacionais, APIs REST e análise de dados. Interesse em cargos públicos ou vagas de tecnologia com atuação em desenvolvimento, dados ou infraestrutura.',
  },
  {
    label: 'Jurídico, Controle & Fiscal',
    nome_perfil: 'Analista Jurídico / Auditoria e Controle',
    areas_interesse: 'Direito, Advogado, Procurador, Auditor, Fiscal, Analista Judiciário, Jurídico',
    salario_minimo: 6000,
    escolaridade: 'Superior',
    perfil_candidato:
      'Bacharel em Direito com registro na OAB e conhecimentos em Direito Administrativo, Constitucional e Tributário. Experiência em análise de processos, pareceres e fiscalização pública.',
  },
  {
    label: 'Administrativo & Gestão',
    nome_perfil: 'Assistente e Analista Administrativo',
    areas_interesse: 'Administrativo, Gestão, Assistente, Técnico Administrativo, Recursos Humanos, Contabilidade',
    salario_minimo: 3000,
    escolaridade: 'Todos',
    perfil_candidato:
      'Experiência em rotinas administrativas, atendimento ao público, gestão documental, planilhas avançadas e organização de processos internos em órgãos públicos ou empresas.',
  },
  {
    label: 'Saúde & Enfermagem',
    nome_perfil: 'Profissional da Área de Saúde',
    areas_interesse: 'Saúde, Enfermeiro, Técnico em Enfermagem, Médico, Farmacêutico, Psicólogo, Fisioterapeuta',
    salario_minimo: 3500,
    escolaridade: 'Todos',
    perfil_candidato:
      'Profissional da área da saúde com registro em conselho de classe ativo, vivência em atenção básica, pronto-atendimento hospitalar e protocolos do SUS.',
  },
];

export function ProfileView({
  profile,
  sources,
  onSaveProfile,
  onResetDatabase,
}: ProfileViewProps) {
  const [nomePerfil, setNomePerfil] = useState(profile.nome_perfil);
  const [areasInteresse, setAreasInteresse] = useState(profile.areas_interesse);
  const [salarioMinimo, setSalarioMinimo] = useState(String(profile.salario_minimo));
  const [incluirSemSalario, setIncluirSemSalario] = useState(profile.incluir_sem_salario);
  const [escolaridade, setEscolaridade] = useState(profile.escolaridade);
  const [estados, setEstados] = useState(profile.estados);
  const [perfilCandidato, setPerfilCandidato] = useState(profile.perfil_candidato);
  const [fontePadrao, setFontePadrao] = useState<PortalSourceId>(profile.fonte_padrao);

  const [saving, setSaving] = useState(false);
  const [savedNotice, setSavedNotice] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [confirmReset, setConfirmReset] = useState(false);
  const [resetting, setResetting] = useState(false);

  function applyPreset(preset: (typeof PRESETS)[number]) {
    setNomePerfil(preset.nome_perfil);
    setAreasInteresse(preset.areas_interesse);
    setSalarioMinimo(String(preset.salario_minimo));
    setEscolaridade(preset.escolaridade);
    setPerfilCandidato(preset.perfil_candidato);
    setSavedNotice(false);
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setSaving(true);
    setErrorMsg(null);
    setSavedNotice(false);

    try {
      await onSaveProfile({
        nome_perfil: nomePerfil,
        areas_interesse: areasInteresse,
        salario_minimo: Math.max(0, Number(salarioMinimo) || 0),
        incluir_sem_salario: incluirSemSalario,
        escolaridade,
        estados,
        perfil_candidato: perfilCandidato,
        fonte_padrao: fontePadrao,
      });
      setSavedNotice(true);
      setTimeout(() => setSavedNotice(false), 3500);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Erro ao salvar perfil.');
    } finally {
      setSaving(false);
    }
  }

  async function handleConfirmReset() {
    setResetting(true);
    try {
      await onResetDatabase();
      setConfirmReset(false);
    } finally {
      setResetting(false);
    }
  }

  return (
    <div className="max-w-3xl space-y-6">
      <div className="border-b border-slate-200 pb-5">
        <h2 className="text-xl font-semibold tracking-tight text-slate-900">
          Perfil do Candidato e Critérios de Filtragem
        </h2>
        <p className="mt-1 text-sm text-slate-600">
          Defina os filtros determinísticos aplicados após o web scraping e descreva o perfil usado pelo Google Gemini para justificar cada combinação.
        </p>
      </div>

      {/* Modelos rápidos */}
      <div className="rounded-lg border border-slate-200 bg-white p-5">
        <p className="text-xs font-medium text-slate-500">
          Carregar modelo pronto de perfil
        </p>
        <div className="mt-3 flex flex-wrap gap-2">
          {PRESETS.map((preset) => (
            <button
              key={preset.label}
              type="button"
              onClick={() => applyPreset(preset)}
              className="rounded-md border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-medium text-slate-700 transition-colors hover:border-blue-300 hover:bg-blue-50 hover:text-blue-800 whitespace-nowrap shrink-0 cursor-pointer"
            >
              {preset.label}
            </button>
          ))}
        </div>
      </div>

      <form onSubmit={handleSubmit} className="space-y-5 rounded-lg border border-slate-200 bg-white p-6">
        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
          <div>
            <label htmlFor="nome_perfil" className="block text-xs font-medium text-slate-700">
              Nome do perfil objetivo
            </label>
            <input
              id="nome_perfil"
              type="text"
              required
              value={nomePerfil}
              onChange={(e) => setNomePerfil(e.target.value)}
              className="mt-1.5 w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20"
            />
          </div>

          <div>
            <label htmlFor="fonte_padrao" className="block text-xs font-medium text-slate-700">
              Portal padrão de coleta
            </label>
            <select
              id="fonte_padrao"
              value={fontePadrao}
              onChange={(e) => setFontePadrao(e.target.value as PortalSourceId)}
              className="mt-1.5 w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20"
            >
              {sources.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.nome}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div>
          <label htmlFor="areas_interesse" className="block text-xs font-medium text-slate-700">
            Áreas de atuação e palavras-chave (separadas por vírgula)
          </label>
          <input
            id="areas_interesse"
            type="text"
            value={areasInteresse}
            onChange={(e) => setAreasInteresse(e.target.value)}
            placeholder="Ex.: Tecnologia da Informação, Desenvolvimento, Analista, Dados (deixe vazio para aceitar todas)"
            className="mt-1.5 w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20"
          />
          <p className="mt-1 text-xs text-slate-500">
            Se preenchido, apenas vagas com ao menos uma palavra-chave no título, órgão ou cargos passam pelo filtro. Deixe em branco para coletar todas as áreas.
          </p>
        </div>

        <div className="grid grid-cols-1 gap-5 sm:grid-cols-3">
          <div>
            <label htmlFor="salario_minimo" className="block text-xs font-medium text-slate-700">
              Salário mínimo (R$)
            </label>
            <input
              id="salario_minimo"
              type="number"
              min="0"
              step="100"
              value={salarioMinimo}
              onChange={(e) => setSalarioMinimo(e.target.value)}
              className="mt-1.5 w-full rounded-md border border-slate-300 bg-white px-3 py-2 font-mono text-sm text-slate-900 tabular-nums focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20"
            />
          </div>

          <div>
            <label htmlFor="escolaridade" className="block text-xs font-medium text-slate-700">
              Escolaridade desejada
            </label>
            <select
              id="escolaridade"
              value={escolaridade}
              onChange={(e) => setEscolaridade(e.target.value)}
              className="mt-1.5 w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20"
            >
              <option value="Todos">Todos os níveis</option>
              <option value="Superior">Nível Superior</option>
              <option value="Técnico">Nível Técnico</option>
              <option value="Médio">Nível Médio</option>
              <option value="Fundamental">Nível Fundamental</option>
            </select>
          </div>

          <div>
            <label htmlFor="estados" className="block text-xs font-medium text-slate-700">
              Estados / UF aceitos
            </label>
            <input
              id="estados"
              type="text"
              value={estados}
              onChange={(e) => setEstados(e.target.value)}
              placeholder="Todos ou SP, RJ, MG, DF"
              className="mt-1.5 w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20"
            />
          </div>
        </div>

        <label className="flex items-center gap-2.5 text-sm text-slate-700 cursor-pointer">
          <input
            type="checkbox"
            checked={incluirSemSalario}
            onChange={(e) => setIncluirSemSalario(e.target.checked)}
            className="h-4 w-4 rounded border-slate-300 text-blue-700 focus:ring-blue-600"
          />
          <span>
            Incluir editais sem valor salarial explícito no resumo (ex.: &quot;A consultar no edital&quot;)
          </span>
        </label>

        <div>
          <label htmlFor="perfil_candidato" className="block text-xs font-medium text-slate-700">
            Descrição detalhada do perfil (enviada ao Google Gemini)
          </label>
          <textarea
            id="perfil_candidato"
            rows={4}
            required
            value={perfilCandidato}
            onChange={(e) => setPerfilCandidato(e.target.value)}
            className="mt-1.5 w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm leading-relaxed text-slate-900 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20"
          />
        </div>

        {errorMsg && (
          <p className="rounded-md border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700">
            {errorMsg}
          </p>
        )}

        <div className="flex flex-wrap items-center justify-between gap-4 border-t border-slate-200 pt-4">
          <div className="text-xs text-slate-500">
            {savedNotice ? (
              <span className="inline-flex items-center gap-1.5 font-medium text-emerald-700">
                <Check className="h-4 w-4" />
                Perfil atualizado e filtros reaplicados no SQLite.
              </span>
            ) : (
              <span>Alterações atualizam imediatamente o código Python gerado.</span>
            )}
          </div>

          <button
            type="submit"
            disabled={saving}
            className="inline-flex items-center gap-2 rounded-lg bg-blue-700 px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-blue-800 disabled:opacity-60 whitespace-nowrap shrink-0 cursor-pointer"
          >
            {saving ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                <span>Salvando...</span>
              </>
            ) : (
              <>
                <Save className="h-4 w-4" />
                <span>Salvar Perfil e Filtros</span>
              </>
            )}
          </button>
        </div>
      </form>

      {/* Limpeza controlada do banco para testes de deduplicação */}
      <div className="flex flex-col gap-3 rounded-lg border border-slate-200 bg-white p-5 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h3 className="text-sm font-semibold text-slate-900">Reiniciar Banco de Dados SQLite</h3>
          <p className="mt-0.5 text-xs text-slate-600">
            Remove todas as vagas e logs de execução armazenados para testar uma coleta limpa do zero. O seu perfil é mantido.
          </p>
        </div>

        {!confirmReset ? (
          <button
            type="button"
            onClick={() => setConfirmReset(true)}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs font-medium text-rose-700 transition-colors hover:border-rose-200 hover:bg-rose-50 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Trash2 className="h-3.5 w-3.5" />
            <span>Limpar Registros</span>
          </button>
        ) : (
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setConfirmReset(false)}
              className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-600 hover:bg-slate-50 cursor-pointer"
            >
              Cancelar
            </button>
            <button
              type="button"
              onClick={handleConfirmReset}
              disabled={resetting}
              className="rounded-lg bg-rose-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-rose-700 disabled:opacity-60 cursor-pointer"
            >
              {resetting ? 'Limpando...' : 'Confirmar limpeza'}
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
