/**
 * @fileoverview The Gemini client: model choice and failover, per-request deadline, and safe error logging.
 * Everything here runs on the server; the API key never reaches the browser.
 */
import { GoogleGenAI } from "@google/genai";

/** Sends one request to the model and returns its text. Injectable for tests. */
export type Generate = (request: {
  system: string;
  contents: { role: "user" | "model"; parts: { text: string }[] }[];
  json?: object;
}) => Promise<string>;

/** Preferred model first, then fallbacks used when a model is overloaded or unavailable. */
export const MODEL_CHAIN: readonly string[] = [
  process.env.GEMINI_MODEL || "gemini-3.8-flash",
  ...(process.env.GEMINI_FALLBACK_MODELS || "gemini-3.5-flash-lite,gemini-3.7-flash,gemini-3.5-flash").split(","),
]
  .map((id) => id.trim())
  .filter((id, i, all) => id && all.indexOf(id) === i);

// Per-model deadline, so an overloaded model fails over quickly instead of hanging the request.
// Gemini rejects deadlines under 10 s, so a configured MODEL_TIMEOUT_MS is clamped to that minimum.
const MODEL_TIMEOUT_MS = Math.max(10_000, Number(process.env.MODEL_TIMEOUT_MS) || 12_000);

const cloudCredentialsEnabled = () =>
  process.env.GOOGLE_GENAI_USE_ENTERPRISE === "true" || process.env.GOOGLE_GENAI_USE_VERTEXAI === "true";

/** True when a Gemini key or Google Cloud credentials are configured. Reports presence only, never the value. */
export function aiConfigured(): boolean {
  return Boolean(process.env.GEMINI_API_KEY || process.env.GOOGLE_API_KEY || cloudCredentialsEnabled());
}

/** Server log line when Gemini fails and the rule set answers instead. Only the error message, never request data or keys. */
export function logModelError(route: "plan" | "chat", err: unknown): void {
  const message = err instanceof Error ? err.message : String(err);
  console.error(`[assistant] ${route}: Gemini unavailable, using rules. ${message.slice(0, 300)}`);
}

/** Try each model in order and return the first non-empty answer. Rethrows the last error if all fail. */
export async function firstAvailable(models: readonly string[], call: (model: string) => Promise<string>): Promise<string> {
  let lastError: unknown = new Error("No model configured.");
  for (const model of models) {
    try {
      const result = await call(model);
      if (result) return result;
      lastError = new Error(`Empty response from ${model}.`);
    } catch (err) {
      lastError = err;
    }
  }
  throw lastError;
}

let client: Generate | null | undefined;

/** Gemini from an API key or Google Cloud credentials, or null when neither is configured. Created once. */
export function getGenerate(): Generate | null {
  if (client !== undefined) return client;
  const apiKey = process.env.GEMINI_API_KEY || process.env.GOOGLE_API_KEY;
  if (!apiKey && !cloudCredentialsEnabled()) {
    client = null;
    return client;
  }
  const ai = apiKey ? new GoogleGenAI({ apiKey }) : new GoogleGenAI({});
  client = ({ system, contents, json }) =>
    firstAvailable(MODEL_CHAIN, async (model) => {
      const response = await ai.models.generateContent({
        model,
        contents,
        config: {
          systemInstruction: system,
          temperature: 0.6,
          maxOutputTokens: json ? 4096 : 1024,
          httpOptions: { timeout: MODEL_TIMEOUT_MS },
          ...(json ? { responseMimeType: "application/json", responseJsonSchema: json } : {}),
        },
      });
      return response.text ?? "";
    });
  return client;
}
