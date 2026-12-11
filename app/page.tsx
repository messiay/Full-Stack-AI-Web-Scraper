"use client";

import { useState, type FormEvent } from "react";
import {
  AlertCircle,
  ArrowUpRight,
  Check,
  Copy,
  FileText,
  Globe,
  Loader2,
  Sparkles,
  X,
} from "lucide-react";

interface SummaryResult {
  url: string;
  title: string;
  tldr: string;
  keyPoints: string[];
  metadata: {
    domain: string;
    scrapedCharacters: number;
    truncated: boolean;
    model: string;
  };
}

const EXAMPLE_URLS = [
  {
    label: "Paul Graham: Great Work",
    url: "https://paulgraham.com/greatwork.html",
  },
  {
    label: "MDN: Fetch API",
    url: "https://developer.mozilla.org/en-US/docs/Web/API/Fetch_API",
  },
  {
    label: "Next.js Docs",
    url: "https://nextjs.org/docs",
  },
];

function validateHttpUrl(input: string): string | null {
  const trimmed = input.trim();
  if (!trimmed) {
    return "Please paste a webpage URL to summarize.";
  }

  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    return "Please enter a valid URL starting with http:// or https://.";
  }

  if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
    return "Only http:// and https:// URLs are supported.";
  }

  if (!parsed.hostname || !parsed.hostname.includes(".")) {
    return "Please enter a valid public domain name (e.g., https://example.com).";
  }

  return null;
}

export default function HomePage() {
  const [url, setUrl] = useState("");
  const [validationError, setValidationError] = useState<string | null>(null);
  const [apiError, setApiError] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [result, setResult] = useState<SummaryResult | null>(null);
  const [copied, setCopied] = useState(false);

  async function summarizeUrl(targetUrl: string) {
    const clientError = validateHttpUrl(targetUrl);
    if (clientError) {
      setValidationError(clientError);
      setApiError(null);
      return;
    }

    setValidationError(null);
    setApiError(null);
    setResult(null);
    setCopied(false);
    setIsLoading(true);

    try {
      const response = await fetch("/api/summarize", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ url: targetUrl.trim() }),
      });

      const data = (await response.json()) as SummaryResult & { error?: string };

      if (!response.ok) {
        setApiError(
          data.error || "Unable to summarize this webpage. Please try another URL."
        );
        return;
      }

      setResult(data);
    } catch {
      setApiError(
        "Network error while contacting the server. Please check your connection and try again."
      );
    } finally {
      setIsLoading(false);
    }
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    void summarizeUrl(url);
  }

  function handleExampleClick(exampleUrl: string) {
    setUrl(exampleUrl);
    setValidationError(null);
    setApiError(null);
  }

  async function handleCopy() {
    if (!result) return;

    const formatted = [
      result.title,
      result.url,
      "",
      "TL;DR",
      result.tldr,
      "",
      "Key Takeaways",
      ...result.keyPoints.map((point) => `• ${point}`),
    ].join("\n");

    try {
      await navigator.clipboard.writeText(formatted);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setApiError("Could not copy to clipboard. Please copy the text manually.");
    }
  }

  return (
    <div className="relative min-h-screen flex flex-col overflow-x-hidden bg-[#F8FAFC]">
      {/* Subtle Apple-style ambient background highlights */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 overflow-hidden"
      >
        <div className="absolute -top-36 left-1/2 -translate-x-1/2 h-[420px] w-[720px] rounded-full bg-[#4F46E5]/[0.06] blur-3xl" />
        <div className="absolute top-64 -right-24 h-[340px] w-[340px] rounded-full bg-[#00C7B1]/[0.08] blur-3xl" />
        <div className="absolute bottom-0 -left-24 h-[300px] w-[300px] rounded-full bg-[#4F46E5]/[0.04] blur-3xl" />
      </div>

      {/* Minimalist Top Bar */}
      <header className="relative z-10 w-full border-b border-slate-200/70 bg-white/65 backdrop-blur-xl">
        <div className="mx-auto flex max-w-4xl items-center justify-between px-6 py-4">
          <div className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-[#4F46E5] text-white shadow-sm shadow-[#4F46E5]/25">
              <Sparkles className="h-4 w-4" />
            </div>
            <span className="text-[15px] font-semibold tracking-tight text-slate-900">
              Distill
            </span>
          </div>

          <div className="inline-flex items-center gap-1.5 rounded-full border border-slate-200/80 bg-white/80 px-3 py-1 text-xs font-medium text-slate-600 shadow-xs">
            <span className="h-1.5 w-1.5 rounded-full bg-[#00C7B1]" />
            Gemini 2.5 Flash
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="relative z-10 mx-auto flex w-full max-w-3xl flex-1 flex-col px-6 pt-14 pb-20 sm:pt-20">
        {/* Hero */}
        <section className="text-center">
          <h1 className="text-4xl font-semibold tracking-tight text-slate-900 sm:text-5xl">
            Read the web in{" "}
            <span className="text-[#4F46E5]">seconds</span>.
          </h1>
          <p className="mx-auto mt-4 max-w-xl text-base leading-relaxed text-slate-600 sm:text-[17px]">
            Paste any article or webpage URL. We extract the core text and distill it into a crisp TL;DR and high-signal takeaways.
          </p>
        </section>

        {/* Glassmorphism Input Card */}
        <section className="mt-10 rounded-3xl border border-slate-200/80 bg-white/75 p-4 shadow-[0_8px_30px_rgb(15,23,42,0.05)] backdrop-blur-xl sm:p-5">
          <form onSubmit={handleSubmit} noValidate>
            <label htmlFor="webpage-url" className="sr-only">
              Webpage URL
            </label>
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
              <div className="relative flex-1">
                <Globe className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <input
                  id="webpage-url"
                  type="url"
                  inputMode="url"
                  autoComplete="url"
                  placeholder="https://example.com/article"
                  value={url}
                  disabled={isLoading}
                  onChange={(e) => {
                    setUrl(e.target.value);
                    if (validationError) setValidationError(null);
                  }}
                  className={`w-full rounded-2xl border bg-white/90 py-3.5 pl-11 pr-10 text-[15px] text-slate-900 placeholder:text-slate-400 transition-all focus:outline-none focus:ring-4 disabled:cursor-not-allowed disabled:opacity-60 ${
                    validationError
                      ? "border-rose-300 focus:border-rose-400 focus:ring-rose-500/10"
                      : "border-slate-200/90 focus:border-[#4F46E5] focus:ring-[#4F46E5]/10"
                  }`}
                />
                {url && !isLoading && (
                  <button
                    type="button"
                    aria-label="Clear URL"
                    onClick={() => {
                      setUrl("");
                      setValidationError(null);
                    }}
                    className="absolute right-3 top-1/2 -translate-y-1/2 rounded-full p-1 text-slate-400 transition-colors hover:bg-slate-100 hover:text-slate-600"
                  >
                    <X className="h-4 w-4" />
                  </button>
                )}
              </div>

              <button
                type="submit"
                disabled={isLoading}
                className="inline-flex h-[52px] shrink-0 items-center justify-center gap-2 rounded-2xl bg-[#4F46E5] px-6 text-[15px] font-medium text-white shadow-sm shadow-[#4F46E5]/25 transition-all hover:bg-[#4338CA] active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-70"
              >
                {isLoading ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    <span>Loading...</span>
                  </>
                ) : (
                  <>
                    <Sparkles className="h-4 w-4" />
                    <span>Summarize</span>
                  </>
                )}
              </button>
            </div>

            {/* Client-side Validation Error */}
            {validationError && (
              <p
                role="alert"
                className="mt-3 flex items-center gap-1.5 px-1 text-sm text-rose-600"
              >
                <AlertCircle className="h-4 w-4 shrink-0" />
                <span>{validationError}</span>
              </p>
            )}
          </form>

          {/* Example URL Pills */}
          <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-slate-100 pt-3.5 text-xs text-slate-500">
            <span className="font-medium text-slate-400">Try an example:</span>
            {EXAMPLE_URLS.map((item) => (
              <button
                key={item.url}
                type="button"
                disabled={isLoading}
                onClick={() => handleExampleClick(item.url)}
                className="rounded-full border border-slate-200/80 bg-slate-50/80 px-3 py-1 font-medium text-slate-600 transition-colors hover:border-[#00C7B1]/50 hover:bg-[#00C7B1]/[0.08] hover:text-slate-900 disabled:opacity-50"
              >
                {item.label}
              </button>
            ))}
          </div>
        </section>

        {/* Explicit Loading State Card */}
        {isLoading && (
          <section
            aria-live="polite"
            className="animate-fade-in mt-8 rounded-3xl border border-slate-200/80 bg-white/75 p-8 text-center shadow-[0_8px_30px_rgb(15,23,42,0.04)] backdrop-blur-xl"
          >
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-[#4F46E5]/[0.08] text-[#4F46E5]">
              <Loader2 className="h-6 w-6 animate-spin" />
            </div>
            <p className="mt-4 text-base font-semibold text-slate-900">
              Loading...
            </p>
            <p className="mt-1 text-sm text-slate-500">
              Fetching webpage HTML, cleaning content, and generating your AI summary.
            </p>
          </section>
        )}

        {/* API / Network Error Banner */}
        {apiError && !isLoading && (
          <section
            role="alert"
            className="animate-fade-in mt-8 flex items-start gap-3.5 rounded-2xl border border-rose-200/90 bg-rose-50/80 p-5 text-rose-900 backdrop-blur-md"
          >
            <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-rose-600" />
            <div className="flex-1 text-sm leading-relaxed">
              <p className="font-semibold text-rose-950">Could not summarize page</p>
              <p className="mt-1 text-rose-800">{apiError}</p>
            </div>
            <button
              type="button"
              aria-label="Dismiss error"
              onClick={() => setApiError(null)}
              className="rounded-lg p-1 text-rose-500 transition-colors hover:bg-rose-100 hover:text-rose-700"
            >
              <X className="h-4 w-4" />
            </button>
          </section>
        )}

        {/* Structured AI Summary Card */}
        {result && !isLoading && (
          <article className="animate-fade-in mt-8 overflow-hidden rounded-3xl border border-slate-200/80 bg-white/80 shadow-[0_12px_40px_rgb(15,23,42,0.06)] backdrop-blur-xl">
            {/* Card Header */}
            <div className="flex flex-col gap-4 border-b border-slate-200/70 bg-white/60 px-6 py-5 sm:flex-row sm:items-start sm:justify-between sm:px-7">
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
                  <a
                    href={result.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 font-medium text-[#4F46E5] transition-colors hover:text-[#4338CA] hover:underline"
                  >
                    <span>{result.metadata.domain}</span>
                    <ArrowUpRight className="h-3.5 w-3.5" />
                  </a>
                  <span className="text-slate-300">•</span>
                  <span className="inline-flex items-center gap-1">
                    <FileText className="h-3.5 w-3.5 text-slate-400" />
                    {result.metadata.scrapedCharacters.toLocaleString()} chars analyzed
                    {result.metadata.truncated ? " (truncated)" : ""}
                  </span>
                </div>
                <h2 className="mt-1.5 text-xl font-semibold tracking-tight text-slate-900">
                  {result.title}
                </h2>
              </div>

              <button
                type="button"
                onClick={() => void handleCopy()}
                className={`inline-flex shrink-0 items-center gap-1.5 rounded-xl border px-3.5 py-2 text-xs font-medium transition-all ${
                  copied
                    ? "border-[#00C7B1]/50 bg-[#00C7B1]/10 text-teal-800"
                    : "border-slate-200 bg-white text-slate-700 hover:border-slate-300 hover:bg-slate-50"
                }`}
              >
                {copied ? (
                  <>
                    <Check className="h-3.5 w-3.5 text-[#00C7B1]" />
                    <span>Copied</span>
                  </>
                ) : (
                  <>
                    <Copy className="h-3.5 w-3.5 text-slate-500" />
                    <span>Copy</span>
                  </>
                )}
              </button>
            </div>

            {/* Card Body */}
            <div className="space-y-6 px-6 py-6 sm:px-7 sm:py-7">
              {/* TL;DR Block */}
              <div className="rounded-2xl border border-[#4F46E5]/15 bg-[#4F46E5]/[0.03] p-5">
                <div className="flex items-center gap-2">
                  <span className="inline-block h-2 w-2 rounded-full bg-[#4F46E5]" />
                  <h3 className="text-xs font-semibold uppercase tracking-wider text-[#4F46E5]">
                    TL;DR
                  </h3>
                </div>
                <p className="mt-2.5 text-[15px] leading-relaxed text-slate-800">
                  {result.tldr}
                </p>
              </div>

              {/* Key Bullet Points */}
              <div>
                <div className="flex items-center gap-2">
                  <span className="inline-block h-2 w-2 rounded-full bg-[#00C7B1]" />
                  <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                    Key Takeaways
                  </h3>
                </div>
                <ul className="mt-3.5 space-y-3">
                  {result.keyPoints.map((point, index) => (
                    <li
                      key={index}
                      className="flex items-start gap-3 text-[15px] leading-relaxed text-slate-700"
                    >
                      <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-[#00C7B1]" />
                      <span>{point}</span>
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          </article>
        )}
      </main>

      {/* Footer */}
      <footer className="relative z-10 border-t border-slate-200/70 bg-white/50 py-5 text-center text-xs text-slate-400">
        Built with Next.js App Router, Cheerio, and Google Gemini 2.5 Flash
      </footer>
    </div>
  );
}
