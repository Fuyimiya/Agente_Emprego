<p align="center">
  <img src="https://raw.githubusercontent.com/Fuyimiya/Fuyimiya/main/assets/banner-fujimiya.jpg" alt="FUJIMIYA — Sonhe. Crie. Evolua." width="100%" /><br/><img src="https://capsule-render.vercel.app/api?type=rect&color=0:111111,35:542A78,70:7B2FF7,100:FF2E9A&height=12" width="100%" alt="" />
</p>

<h1 align="center">🖤💜 FUJIMIYA 💜🖤</h1>

<p align="center">
  <strong>Sonhe. Crie. Evolua.</strong><br />
  <em>夢みて、創って、進化する。</em>
</p>

<p align="center">
  <img src="https://img.shields.io/badge/FUJIMIYA-111111?style=for-the-badge" alt="FUJIMIYA" />
  <img src="https://img.shields.io/badge/Sonhe._Crie._Evolua.-FF2E9A?style=for-the-badge" alt="Sonhe. Crie. Evolua." />
</p>

<p align="center"><strong>🤖 Agente_Emprego — EditalRadar</strong></p>

---

# EditalRadar — Agente_Emprego

Agente de busca de vagas e concursos com web scraping, SQLite e Google Gemini.

## O que é

Conforme a descrição em `metadata.json`, o EditalRadar é um agente inteligente que busca oportunidades de trabalho e editais de concursos, cruza os requisitos das vagas com o perfil do candidato e organiza as candidaturas em um dashboard.

## O que faz

- Executa o agente de busca de vagas e concursos (rota `POST /api/agent/run` em `server.ts`, com o código do servidor em `src/server/`).
- Coleta informações por web scraping (`src/server/scraper.ts`, com Cheerio).
- Usa o Google Gemini no agente (`src/server/agent.ts`, com `@google/genai`).
- Armazena os dados em SQLite (`src/server/db.ts`, com `node:sqlite`).
- Mantém o perfil do candidato e os dados do dashboard (rotas `GET /api/dashboard` e `PUT /api/profile`).
- Permite arquivar vagas (rota `POST /api/jobs/:id/archive`).
- Apresenta a interface web do agente (`src/App.tsx` e os componentes em `src/components/`).

## Tecnologias

Tecnologias e bibliotecas que aparecem nos arquivos do repositório:

- TypeScript
- React e React DOM
- Vite, com `@vitejs/plugin-react`
- Tailwind CSS, com `@tailwindcss/vite`
- Express
- Cheerio (web scraping)
- SQLite, com `node:sqlite`
- Google Gemini, com `@google/genai`
- dotenv, JSZip, Lucide React e Motion

O arquivo `requirements.txt` também lista dependências Python: `requests`, `beautifulsoup4`, `google-genai` e `python-dotenv`.

## Como rodar

Os comandos abaixo usam os scripts definidos em `package.json`:

```bash
npm install
npm run dev
```

O script `dev` executa `tsx server.ts`.

---

<p align="center"><em>🖤💜 <strong>FUJIMIYA</strong> — Sonhe. Crie. Evolua. 💜🖤</em></p>
