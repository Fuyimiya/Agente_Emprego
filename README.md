# EditalRadar — Agente_Emprego

Agente de busca de vagas e concursos com web scraping, SQLite e Google Gemini.

## O que é

O EditalRadar é um agente inteligente que busca vagas de emprego e concursos públicos em sites como PCI Concursos, Concursos no Brasil, Gupy e LinkedIn. A partir da descrição do projeto em `metadata.json`, ele analisa editais em PDF com o Google Gemini para extrair e classificar as informações das vagas.

## O que faz

- Busca vagas de emprego e concursos públicos (`src/scraper.ts` e a rota `/api/search-jobs` em `server.ts`).
- Analisa editais em PDF com o Google Gemini (`src/geminiService.ts` e a rota `/api/analyze-edital`).
- Armazena os dados em SQLite (`src/db.ts`, com `better-sqlite3`).
- Exporta os resultados para Excel e permite baixar o edital em arquivo ZIP (rotas `/api/export-excel` e `/api/download-edital-zip`).
- Apresenta a interface web do agente (`src/App.tsx` e os componentes em `src/components/`).

## Tecnologias

Tecnologias e bibliotecas que aparecem nos arquivos do repositório:

- TypeScript
- React e React DOM
- Vite, com `@vitejs/plugin-react`
- Tailwind CSS, com `@tailwindcss/vite`
- Express
- Cheerio (web scraping)
- SQLite, com `better-sqlite3`
- Google Gemini, com `@google/genai`
- dotenv, JSZip, Lucide React e Motion

O arquivo `requirements.txt` também lista dependências Python: `requests`, `beautifulsoup4`, `google-genai`, `python-dotenv` e `pydantic`.

## Como rodar

Os comandos abaixo são os scripts definidos em `package.json`:

```bash
npm install
npm run dev
```

O script `dev` (e também o `start`) executa `tsx server.ts`. O servidor usa a porta `3000` por padrão, ou a porta definida na variável de ambiente `PORT`.

Antes de rodar, configure as variáveis indicadas em `.env.example`:

- `GEMINI_API_KEY`
- `APP_URL`

Outros scripts disponíveis em `package.json`:

```bash
npm run build    # vite build
npm run preview  # vite preview
npm run lint     # tsc --noEmit
```
