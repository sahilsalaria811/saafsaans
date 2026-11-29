"use client";

import { PaperPlaneRight } from "@phosphor-icons/react";
import { useCallback, useEffect, useId, useRef, useState } from "react";
import type { Profile } from "@/lib/impact";
import type { ChatTurn, Language, Place } from "@/lib/validate";
import { Button, field, post } from "./ui";

const STARTERS = [
  "Is it safe for my child to play outside this evening?",
  "How do I build a cheap fan-filter at home?",
  "Should I skip my morning run today?",
];

/** Conversation state shared by the chat panel and its hook. */
export interface ChatState {
  turns: ChatTurn[];
  busy: boolean;
  error: string;
  send: (text: string) => void;
}

/** Conversation state lives outside the panel so history survives closing and reopening it. */
export function useChat(place: Place, profile: Profile, language: Language): ChatState {
  const [turns, setTurns] = useState<ChatTurn[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const send = useCallback(
    async (text: string) => {
      const message = text.trim();
      if (!message || busy) return;
      const history = turns;
      setTurns([...history, { role: "user", text: message }]);
      setBusy(true);
      setError("");
      try {
        const data = await post<{ reply: string }>("/api/chat", { place, profile, language, message, history });
        setTurns((t) => [...t, { role: "model", text: data.reply }]);
      } catch (err) {
        setError((err as Error).message);
      } finally {
        setBusy(false);
      }
    },
    [busy, turns, place, profile, language],
  );

  return { turns, busy, error, send };
}

/** Message log, starter prompts and composer. All model text renders as plain text. */
export function Chat({ chat, placeName }: { chat: ChatState; placeName: string }) {
  const { turns, busy, error, send } = chat;
  const inputId = useId();
  const [draft, setDraft] = useState("");
  const logRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    logRef.current?.scrollTo({ top: logRef.current.scrollHeight });
  }, [turns, busy]);

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div
        ref={logRef}
        role="log"
        aria-live="polite"
        aria-label="Conversation with the assistant"
        tabIndex={0}
        className="grid min-h-0 flex-1 content-start gap-3 overflow-y-auto overscroll-contain px-4 py-4 sm:px-5"
      >
        {turns.length === 0 && (
          <div>
            <p className="text-sm text-muted">
              Ask anything about today&apos;s air in {placeName}. Answers use the live readings and your household.
            </p>
            <ul className="mt-4 grid gap-2">
              {STARTERS.map((s) => (
                <li key={s}>
                  <button
                    type="button"
                    onClick={() => send(s)}
                    className="min-h-11 w-full cursor-pointer rounded-field border border-line bg-surface px-3.5 py-2 text-left text-sm transition-colors duration-200 hover:border-accent"
                  >
                    {s}
                  </button>
                </li>
              ))}
            </ul>
          </div>
        )}
        {turns.map((turn, i) => (
          <p
            key={i}
            className={
              turn.role === "user"
                ? "ml-auto max-w-[85%] rounded-2xl rounded-br-md bg-accent px-3.5 py-2 text-sm text-accent-ink"
                : "mr-auto max-w-[90%] whitespace-pre-wrap rounded-2xl rounded-bl-md bg-surface-2 px-3.5 py-2.5 text-sm leading-relaxed"
            }
          >
            <span className="sr-only">{turn.role === "user" ? "You: " : "Assistant: "}</span>
            {turn.text}
          </p>
        ))}
        {busy && (
          <p className="mr-auto rounded-2xl rounded-bl-md bg-surface-2 px-4 py-3 text-muted">
            <span className="sr-only">Assistant is writing</span>
            <span aria-hidden="true" className="inline-flex gap-1">
              <span className="size-1.5 animate-pulse rounded-full bg-current motion-reduce:animate-none" />
              <span className="size-1.5 animate-pulse rounded-full bg-current [animation-delay:150ms] motion-reduce:animate-none" />
              <span className="size-1.5 animate-pulse rounded-full bg-current [animation-delay:300ms] motion-reduce:animate-none" />
            </span>
          </p>
        )}
      </div>

      {error && (
        <p role="alert" className="px-4 pb-2 text-sm text-danger sm:px-5">
          {error}
        </p>
      )}

      <form
        className="flex gap-2 border-t border-line p-3"
        onSubmit={(e) => {
          e.preventDefault();
          send(draft);
          setDraft("");
        }}
      >
        <label htmlFor={inputId} className="sr-only">
          Your question
        </label>
        <input
          id={inputId}
          type="text"
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          maxLength={500}
          placeholder="Masks, purifiers, school runs"
          autoComplete="off"
          className={field}
          data-autofocus
        />
        <Button type="submit" busy={busy} disabled={!draft.trim()} aria-label="Send question" className="px-4">
          <PaperPlaneRight className="size-5" weight="fill" aria-hidden="true" />
        </Button>
      </form>
    </div>
  );
}
