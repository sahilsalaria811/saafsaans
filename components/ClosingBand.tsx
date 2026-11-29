"use client";

import { ChatCircleText, Plus, Sparkle } from "@phosphor-icons/react";
import Image from "next/image";
import { useId, useState } from "react";
import { FAQ } from "@/lib/site";
import skyPhoto from "@/public/images/clear-sky.webp";
import { Reveal } from "./Section";

/**
 * Exclusive accordion: the first answer starts open and opening another closes it, so the panel only
 * ever changes by one answer's height. Answers expand with a grid-rows transition, not a jump.
 */
function FaqAccordion() {
  const base = useId();
  const [open, setOpen] = useState(0);
  return (
    <ul>
      {FAQ.map((item, i) => {
        const expanded = open === i;
        const buttonId = `${base}-q${i}`;
        const panelId = `${base}-a${i}`;
        return (
          <li key={item.q} className="border-t border-line first:border-t-0">
            <h3>
              <button
                type="button"
                id={buttonId}
                aria-expanded={expanded}
                aria-controls={panelId}
                onClick={() => setOpen(expanded ? -1 : i)}
                className="flex min-h-13 w-full cursor-pointer items-center justify-between gap-4 rounded-field px-4 py-3 text-left font-medium transition-colors duration-200 hover:bg-surface-2/70"
              >
                {item.q}
                <Plus
                  className={`size-4.5 shrink-0 text-muted transition-transform duration-300 motion-reduce:transition-none ${expanded ? "rotate-45 text-accent" : ""}`}
                  aria-hidden="true"
                />
              </button>
            </h3>
            <div
              id={panelId}
              role="region"
              aria-labelledby={buttonId}
              inert={!expanded}
              className={`grid transition-[grid-template-rows,opacity] duration-300 ease-out motion-reduce:transition-none ${expanded ? "grid-rows-[1fr] opacity-100" : "grid-rows-[0fr] opacity-0"}`}
            >
              <div className="overflow-hidden">
                <p className="px-4 pb-4 text-sm leading-relaxed text-muted">{item.a}</p>
              </div>
            </div>
          </li>
        );
      })}
    </ul>
  );
}

/** The "after" picture: the clear sky the page works toward, the two ways to act on it, and plain answers. */
export function ClosingBand({ onPlan, onAsk }: { onPlan: () => void; onAsk: () => void }) {
  return (
    <section aria-labelledby="closing-title" className="relative isolate overflow-hidden">
      {/* Fixed height, taller than the section ever gets, so opening an answer never re-crops the photo. */}
      <div className="absolute inset-x-0 top-0 -z-10 h-[86rem] lg:h-[56rem]" aria-hidden="true">
        <Image src={skyPhoto} alt="" fill placeholder="blur" sizes="100vw" className="object-cover object-[50%_30%]" />
      </div>
      <div className="absolute inset-0 -z-10 bg-gradient-to-r from-[#06243f]/75 via-[#06243f]/40 to-[#06243f]/20" aria-hidden="true" />
      <div className="mx-auto grid max-w-6xl gap-10 px-4 py-20 sm:px-6 sm:py-24 lg:grid-cols-[minmax(0,1fr)_minmax(0,32rem)] lg:items-start lg:gap-14">
        <Reveal className="max-w-xl text-white lg:pt-8">
          <p className="eyebrow text-white/80">Saaf saans means clean breath</p>
          <h2 id="closing-title" className="mt-4 text-4xl font-semibold leading-[1.05] tracking-[-0.035em] text-balance sm:text-6xl">
            Every swap clears a little more <span className="accent-word">sky.</span>
          </h2>
          <p className="mt-5 max-w-md text-lg leading-relaxed text-white/85">
            One household changing its commute or cooking fuel barely shows. A whole street doing it does. Start with today.
          </p>
          <div className="mt-8 flex flex-wrap gap-3">
            <button
              type="button"
              onClick={onPlan}
              aria-haspopup="dialog"
              className="inline-flex min-h-12 cursor-pointer items-center gap-2 rounded-full bg-white px-6 font-semibold text-[#06243f] transition duration-200 hover:bg-white/90 active:scale-[0.98]"
            >
              <Sparkle className="size-5" weight="fill" aria-hidden="true" />
              Build my plan
            </button>
            <button
              type="button"
              onClick={onAsk}
              className="inline-flex min-h-12 cursor-pointer items-center gap-2 rounded-full border border-white/60 px-6 font-medium text-white backdrop-blur-sm transition duration-200 hover:bg-white/10 active:scale-[0.98]"
            >
              <ChatCircleText className="size-5" weight="fill" aria-hidden="true" />
              Ask SaafSaans
            </button>
          </div>
        </Reveal>

        <Reveal delay={0.08}>
          <div id="faq" className="glass rounded-card border border-white/40 p-2 shadow-float sm:p-3" aria-labelledby="faq-title">
            <h2 id="faq-title" className="px-4 pb-2 pt-3 text-lg font-semibold tracking-tight">
              Good to know
            </h2>
            <FaqAccordion />
          </div>
        </Reveal>
      </div>
    </section>
  );
}
