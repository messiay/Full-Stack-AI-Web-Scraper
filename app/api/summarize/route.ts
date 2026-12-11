import { GoogleGenAI, Type } from "@google/genai";
import * as cheerio from "cheerio";
import { NextResponse } from "next/server";

const FETCH_TIMEOUT_MS = 10_000;
const MAX_SCRAPED_CHARS = 15_000;
const MIN_SCRAPED_CHARS = 40;
const PRIMARY_GEMINI_MODEL = process.env.GEMINI_MODEL?.trim() || "gemini-2.5-flash";
const FALLBACK_GEMINI_MODEL = "gemini-3.5-flash-lite";

const USER_AGENT =
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36";

interface SummarizeRequestBody {
  url?: unknown;
}

interface SummaryPayload {
  tldr: string;
  keyPoints: string[];
}

function isBlockedHostname(hostname: string): boolean {
  const lower = hostname.toLowerCase();
  if (
    lower === "localhost" ||
    lower === "127.0.0.1" ||
    lower === "::1" ||
    lower === "0.0.0.0" ||
    lower.endsWith(".local") ||
    lower === "169.254.169.254"
  ) {
    return true;
  }
  return false;
}

function extractMainContent(html: string): {
  title: string;
  text: string;
  truncated: boolean;
} {
  const $ = cheerio.load(html);

  const rawTitle =
    $("meta[property='og:title']").attr("content")?.trim() ||
    $("title").first().text().trim() ||
    $("h1").first().text().trim() ||
    "Untitled Webpage";

  const title = rawTitle.replace(/\s+/g, " ").trim();

  // Remove non-content elements
  $("script, style, nav, footer, header, noscript, svg").remove();

  // Prefer semantic main/article container when substantial
  const mainCandidate = $("main, article").first().text().replace(/\s+/g, " ").trim();
  const bodyText = $("body").text().replace(/\s+/g, " ").trim();
  const rawText = mainCandidate.length >= 250 ? mainCandidate : bodyText || $.root().text().replace(/\s+/g, " ").trim();

  const truncated = rawText.length > MAX_SCRAPED_CHARS;
  const text = truncated ? rawText.slice(0, MAX_SCRAPED_CHARS) : rawText;

  return { title, text, truncated };
}

function parseSummaryResponse(rawText: string): SummaryPayload {
  const cleaned = rawText
    .trim()
    .replace(/^```(?:json)?\s*/i, "")
    .replace(/\s*```$/i, "")
    .trim();

  const parsed = JSON.parse(cleaned) as Partial<SummaryPayload>;
  const tldr = typeof parsed.tldr === "string" ? parsed.tldr.trim() : "";
  const keyPoints = Array.isArray(parsed.keyPoints)
    ? parsed.keyPoints
        .filter((item): item is string => typeof item === "string")
        .map((item) => item.trim())
        .filter(Boolean)
    : [];

  if (!tldr || keyPoints.length === 0) {
    throw new Error("Incomplete summary structure returned by AI model.");
  }

  return { tldr, keyPoints };
}

export async function POST(request: Request) {
  let body: SummarizeRequestBody;

  try {
    body = (await request.json()) as SummarizeRequestBody;
  } catch {
    return NextResponse.json(
      { error: "Invalid JSON payload. Expected { \"url\": \"https://...\" }." },
      { status: 400 }
    );
  }

  if (typeof body.url !== "string" || !body.url.trim()) {
    return NextResponse.json(
      { error: "Please provide a webpage URL to summarize." },
      { status: 400 }
    );
  }

  const trimmedUrl = body.url.trim();
  let parsedUrl: URL;

  try {
    parsedUrl = new URL(trimmedUrl);
  } catch {
    return NextResponse.json(
      { error: "Invalid URL format. Please include http:// or https://." },
      { status: 400 }
    );
  }

  if (parsedUrl.protocol !== "http:" && parsedUrl.protocol !== "https:") {
    return NextResponse.json(
      { error: "Only http:// and https:// URLs are supported." },
      { status: 400 }
    );
  }

  if (isBlockedHostname(parsedUrl.hostname)) {
    return NextResponse.json(
      { error: "Local or private network addresses cannot be scraped." },
      { status: 400 }
    );
  }

  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) {
    return NextResponse.json(
      {
        error:
          "Server configuration error: GEMINI_API_KEY is missing. Add it to .env.local in the project root and restart the server.",
      },
      { status: 500 }
    );
  }

  // 1. Fetch webpage HTML with 10-second timeout
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), FETCH_TIMEOUT_MS);

  let html: string;
  let finalUrl = parsedUrl.toString();

  try {
    const response = await fetch(parsedUrl.toString(), {
      method: "GET",
      headers: {
        "User-Agent": USER_AGENT,
        Accept: "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
        "Accept-Language": "en-US,en;q=0.9",
      },
      redirect: "follow",
      signal: controller.signal,
    });

    if (!response.ok) {
      return NextResponse.json(
        {
          error: `Unable to fetch the webpage (HTTP ${response.status} ${response.statusText || ""}).`.trim(),
        },
        { status: 502 }
      );
    }

    const contentType = response.headers.get("content-type")?.toLowerCase() ?? "";
    if (
      contentType &&
      !contentType.includes("text/html") &&
      !contentType.includes("application/xhtml+xml") &&
      !contentType.includes("text/plain")
    ) {
      return NextResponse.json(
        {
          error: `Unsupported content type (${contentType.split(";")[0]}). Please enter a standard HTML webpage URL.`,
        },
        { status: 422 }
      );
    }

    finalUrl = response.url || parsedUrl.toString();
    html = await response.text();
  } catch (err) {
    if (err instanceof Error && err.name === "AbortError") {
      return NextResponse.json(
        { error: "Request timed out after 10 seconds while fetching the webpage." },
        { status: 504 }
      );
    }
    return NextResponse.json(
      {
        error:
          "Could not reach the target URL. Please verify the address is correct and publicly accessible.",
      },
      { status: 502 }
    );
  } finally {
    clearTimeout(timeoutId);
  }

  // 2. Scrape and clean text with Cheerio
  const { title, text, truncated } = extractMainContent(html);

  if (text.length < MIN_SCRAPED_CHARS) {
    return NextResponse.json(
      {
        error:
          "Not enough readable text was found on this page. It may be empty, behind a login, or rendered purely via client-side JavaScript.",
      },
      { status: 422 }
    );
  }

  // 3. Summarize with Gemini 2.5 Flash
  try {
    const ai = new GoogleGenAI({ apiKey });

    const prompt = [
      "You are an expert research assistant. Summarize the following scraped webpage text clearly, accurately, and concisely.",
      "Rules:",
      "- Return a crisp, 2–3 sentence TL;DR capturing the core message.",
      "- Return 4 to 6 high-signal bullet points covering the most important facts, arguments, or takeaways.",
      "- Stay strictly grounded in the provided text; do not invent information.",
      "",
      `Page Title: ${title}`,
      `Page URL: ${finalUrl}`,
      "",
      "Scraped Content:",
      text,
    ].join("\n");

    const generationConfig = {
      temperature: 0.3,
      responseMimeType: "application/json",
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          tldr: {
            type: Type.STRING,
            description: "A concise 2-3 sentence TL;DR summary of the webpage.",
          },
          keyPoints: {
            type: Type.ARRAY,
            items: { type: Type.STRING },
            description:
              "4 to 6 concise, high-signal bullet points summarizing the key takeaways.",
          },
        },
        required: ["tldr", "keyPoints"],
      },
    };

    let activeModel = PRIMARY_GEMINI_MODEL;
    let aiResponse;

    try {
      aiResponse = await ai.models.generateContent({
        model: activeModel,
        contents: prompt,
        config: generationConfig,
      });
    } catch (primaryErr) {
      const primaryMessage =
        primaryErr instanceof Error ? primaryErr.message : String(primaryErr);
      const isModelUnavailable =
        primaryMessage.includes("404") ||
        primaryMessage.includes("NOT_FOUND") ||
        primaryMessage.toLowerCase().includes("no longer available");

      if (isModelUnavailable && activeModel !== FALLBACK_GEMINI_MODEL) {
        activeModel = FALLBACK_GEMINI_MODEL;
        aiResponse = await ai.models.generateContent({
          model: activeModel,
          contents: prompt,
          config: generationConfig,
        });
      } else {
        throw primaryErr;
      }
    }

    const responseText = aiResponse.text;
    if (!responseText) {
      throw new Error("The AI model returned an empty response.");
    }

    const summary = parseSummaryResponse(responseText);
    const resolvedDomain = new URL(finalUrl).hostname.replace(/^www\./, "");

    return NextResponse.json({
      url: finalUrl,
      title,
      tldr: summary.tldr,
      keyPoints: summary.keyPoints,
      metadata: {
        domain: resolvedDomain,
        scrapedCharacters: text.length,
        truncated,
        model: activeModel,
      },
    });
  } catch (err) {
    const message =
      err instanceof Error ? err.message : "Unexpected AI summarization error.";

    if (message.toLowerCase().includes("api key") || message.includes("401") || message.includes("403")) {
      return NextResponse.json(
        {
          error:
            "Invalid or unauthorized GEMINI_API_KEY. Please check your key in .env.local.",
        },
        { status: 500 }
      );
    }

    if (message.includes("429") || message.toLowerCase().includes("quota")) {
      return NextResponse.json(
        {
          error:
            "Gemini API rate limit reached. Please wait a moment and try again.",
        },
        { status: 429 }
      );
    }

    return NextResponse.json(
      { error: "Failed to generate AI summary. Please try again." },
      { status: 500 }
    );
  }
}
