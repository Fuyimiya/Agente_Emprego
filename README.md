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

O arquivo `requirements.txt` também lista dependências Python: `requests`, `beautifulsoup4`, `google-genai`, `python-dotenv` e `pydantic`.

## Como rodar

Os comandos abaixo usam os scripts definidos em `package.json`:

```bash
npm install
npm run dev
```

O script `dev` (e também o `start`) executa `tsx server.ts`. O servidor usa a porta `3000`, definida em `server.ts`.

Antes de rodar, configure as variáveis indicadas em `.env.example`:

- `GEMINI_API_KEY`
- `APP_URL`

Outros scripts disponíveis em `package.json`:

```bash
npm run build
npm run preview
npm run lint
```
