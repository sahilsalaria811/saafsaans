/**
 * @fileoverview The two things the assistant does: write a day plan and answer a follow-up question.
 * Both are grounded in live readings, use Gemini when available, and fall back to rules on any failure.
 */
import { formatWindow } from "./aqi";
import { getGenerate, logModelError, type Generate } from "./gemini";
import { suggestSwaps } from "./impact";
import { humanize, sanitizePlan, type AssistantContext, type Plan } from "./plan";
import { PLAN_SCHEMA, PLAN_SYSTEM, chatSystem, dataBlock, planRequest } from "./prompts";
import { rulesPlan } from "./rulesPlan";
import { cleanText, type ChatTurn } from "./validate";

/** Longest chat reply kept, in characters, after the model's own 120-word limit. */
const MAX_REPLY_CHARS = 1500;

/** Build the day's plan with Gemini, falling back to rules on any failure. */
export async function buildPlan(ctx: AssistantContext, generate: Generate | null = getGenerate()): Promise<Plan> {
  if (!generate) return rulesPlan(ctx);
  const swaps = suggestSwaps(ctx.profile, ctx.air.pollutants.pm2_5 ?? 0);
  try {
    const raw = await generate({
      system: PLAN_SYSTEM,
      contents: [{ role: "user", parts: [{ text: planRequest(ctx, swaps) }] }],
      json: PLAN_SCHEMA,
    });
    const plan = sanitizePlan(JSON.parse(raw));
    return plan ? { ...plan, source: "gemini" } : rulesPlan(ctx);
  } catch (err) {
    logModelError("plan", err);
    return rulesPlan(ctx);
  }
}

/** Answer a follow-up question, grounded in the same live data. */
export async function answer(
  ctx: AssistantContext,
  message: string,
  history: ChatTurn[],
  generate: Generate | null = getGenerate(),
): Promise<{ reply: string; source: Plan["source"] }> {
  const fallback = {
    reply: `AQI in ${ctx.place.name} is ${ctx.air.aqi} (${ctx.air.category.label}). ${ctx.air.category.advice} The cleanest time today is ${formatWindow(ctx.air.bestWindow)}.`,
    source: "rules" as const,
  };
  if (!generate) return fallback;
  const swaps = suggestSwaps(ctx.profile, ctx.air.pollutants.pm2_5 ?? 0);
  try {
    const reply = await generate({
      // Constant per language and placed first, then the history: a stable prefix for prompt caching.
      system: chatSystem(ctx.language),
      contents: [
        ...history.map((turn) => ({ role: turn.role, parts: [{ text: turn.text }] })),
        { role: "user" as const, parts: [{ text: `DATA: ${dataBlock(ctx, swaps)}` }, { text: message }] },
      ],
    });
    const clean = humanize(cleanText(reply, MAX_REPLY_CHARS));
    return clean ? { reply: clean, source: "gemini" } : fallback;
  } catch (err) {
    logModelError("chat", err);
    return fallback;
  }
}
