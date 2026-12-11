# Distill — Full-Stack AI Web Scraper & Summarizer

Distill is a full-stack AI web scraping and summarization application built with **Next.js (App Router)**, **TypeScript**, and **Tailwind CSS**. Paste any public webpage URL and Distill fetches the HTML, extracts clean main text with **Cheerio**, and generates a structured **TL;DR + key bullet points** summary using **Google Gemini 2.5 Flash**.

---

## Features

- **Minimalist Glassmorphism UI**: Clean white/slate Apple-inspired interface with Indigo (`#4F46E5`) and Emerald/Teal (`#00C7B1`) accents.
- **Client & Server URL Validation**: Validates `http://` and `https://` URLs on both the client and backend API.
- **Lightweight HTML Scraping**: Server-side `fetch` with a standard User-Agent and a 10-second timeout; strips `<script>`, `<style>`, `<nav>`, `<footer>`, `<header>`, `<noscript>`, and `<svg>` tags via `cheerio`, normalizes whitespace, and safely truncates at 15,000 characters.
- **Structured AI Summaries**: Uses the official `@google/genai` SDK (`gemini-2.5-flash`) with JSON schema output to return a crisp TL;DR and 4–6 key takeaways.
- **One-Click Copy & Graceful Error Handling**: Copy the formatted summary to your clipboard in one click, with explicit loading indicators and actionable error messages for unreachable or invalid URLs.

---

## Tech Stack

- **Framework**: Next.js (App Router) & React
- **Language**: TypeScript
- **Styling**: Tailwind CSS & `lucide-react` icons
- **HTML Scraping**: Native `fetch` + `cheerio`
- **AI Model**: Google Gemini (`gemini-2.5-flash`) via `@google/genai`

---

## Running Locally (Frontend + Backend API)

Both the frontend (`app/page.tsx`) and the backend API route (`app/api/summarize/route.ts`) run together in a single Next.js server.

### 1. Install Dependencies

```bash
npm install
```

### 2. Configure Your Free `GEMINI_API_KEY`

1. Get a free API key from **Google AI Studio**:
   - Visit [https://aistudio.google.com/apikey](https://aistudio.google.com/apikey)
   - Sign in with your Google account and click **Create API key**.
2. Create a file named **`.env.local`** in the **project root directory** (the same directory as `package.json` and `.env.example`).
3. Add your key to `.env.local`:

```env
GEMINI_API_KEY=your_actual_gemini_api_key_here
```

> **Note:** `.env.local` is automatically ignored by Git (`.gitignore`) so your API key is never committed. You can also copy `.env.example` as a starting template:
>
> ```bash
> cp .env.example .env.local
> ```

### 3. Start the Development Server

```bash
npm run dev
```

Open [http://localhost:3000](http://localhost:3000) in your browser.

- **Frontend UI**: `http://localhost:3000`
- **Backend API Endpoint**: `POST http://localhost:3000/api/summarize` with JSON body `{ "url": "https://example.com" }`

### 4. Production Build Check

```bash
npm run build
npm run start
```

---

## Deploying to Vercel

### Option A: One-Click / GitHub Dashboard Deploy

1. Push this repository to GitHub, GitLab, or Bitbucket.
2. Go to [https://vercel.com/new](https://vercel.com/new) and import your repository.
3. Under **Environment Variables**, add:
   - **Name**: `GEMINI_API_KEY`
   - **Value**: your Google AI Studio API key
   - **Environments**: Production, Preview, and Development
4. Click **Deploy**.

### Option B: Vercel CLI Deploy

```bash
npm install -g vercel
vercel
```

Add your environment variable via the CLI (or in **Project Settings → Environment Variables** in the Vercel dashboard):

```bash
vercel env add GEMINI_API_KEY
```

Then deploy to production:

```bash
vercel --prod
```

---

## Project Structure

```text
.
├── app/
│   ├── api/
│   │   └── summarize/
│   │       └── route.ts   # POST /api/summarize (fetch + cheerio + Gemini 2.5 Flash)
│   ├── globals.css        # Tailwind CSS v4 styles & subtle animations
│   ├── layout.tsx         # Root layout, Geist fonts & metadata
│   └── page.tsx           # Minimalist Apple-inspired frontend UI
├── .env.example           # Environment variable template
├── .env.local             # (Create this in project root) Your local GEMINI_API_KEY
├── package.json
└── README.md
```
