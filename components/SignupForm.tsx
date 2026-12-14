"use client";
import { useState } from "react";
import { site } from "@/lib/site";

type Props = { list: "guess" | "book" | "prints"; button?: string; done?: string; dark?: boolean };

export default function SignupForm({ list, button = "Send me the answer", done = "You're on the list. The answer arrives by email.", dark = false }: Props) {
  const [email, setEmail] = useState("");
  const [website, setWebsite] = useState(""); // spam trap
  const [state, setState] = useState<"idle" | "sending" | "sent">("idle");
  const [problem, setProblem] = useState("");

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setState("sending"); setProblem("");
    try {
      const res = await fetch("/api/subscribe/", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, list, website, page: window.location.pathname }),
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok && data.ok) { setState("sent"); return; }
      setProblem(data.error === "bad-email" ? "Please check your email address." : `Something went wrong. Email ${site.email} and we'll add you.`);
    } catch {
      setProblem(`Something went wrong. Email ${site.email} and we'll add you.`);
    }
    setState("idle");
  }

  if (state === "sent") return <p className={`font-serif text-xl ${dark ? "text-paper" : "text-ink"}`} role="status">{done}</p>;

  const input = dark
    ? "border-paper/30 bg-transparent text-paper placeholder:text-paper/40 focus:border-paper"
    : "border-line bg-paper text-ink placeholder:text-ink/40 focus:border-ink";
  const btn = dark
    ? "border-paper bg-paper text-ink hover:bg-transparent hover:text-paper"
    : "border-ink bg-ink text-paper hover:bg-transparent hover:text-ink";

  return (
    <form onSubmit={submit} className="w-full max-w-md">
      <div className="flex flex-col gap-2 sm:flex-row">
        <label className="flex-1">
          <span className="sr-only">Email address</span>
          <input required type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)}
            placeholder="Your email" className={`w-full border px-3 py-3 outline-none ${input}`} />
        </label>
        <label aria-hidden="true" className="absolute -left-[9999px] h-px w-px overflow-hidden">
          Leave this empty
          <input tabIndex={-1} autoComplete="off" value={website} onChange={(e) => setWebsite(e.target.value)} />
        </label>
        <button type="submit" disabled={state === "sending"}
          className={`whitespace-nowrap border px-5 py-3 text-xs uppercase tracking-widest2 transition disabled:opacity-50 ${btn}`}>
          {state === "sending" ? "Sending…" : button}
        </button>
      </div>
      {problem && <p className={`mt-2 text-sm ${dark ? "text-red-300" : "text-red-700"}`} role="alert">{problem}</p>}
      <p className={`mt-2 text-xs ${dark ? "text-paper/45" : "text-ink/45"}`}>One email a month at most. Unsubscribe any time.</p>
    </form>
  );
}
