import { createFileRoute } from "@tanstack/react-router";
import { useMutation } from "@tanstack/react-query";
import { useState } from "react";
import { Bot, Send, User } from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { chatWithNetwork } from "@/lib/network.functions";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/chat")({
  head: () => ({
    meta: [
      { title: "AI Assistant — 5G NOC" },
      {
        name: "description",
        content:
          "Ask questions about the live 5G network snapshot: why a cell underperforms, how to improve SINR, which metric is at fault.",
      },
      { property: "og:title", content: "AI Assistant — 5G NOC" },
      {
        property: "og:description",
        content: "Chat with an AI RAN assistant grounded in the live cell snapshot.",
      },
    ],
  }),
  component: ChatPage,
});

interface Msg {
  role: "user" | "assistant";
  content: string;
}

const SUGGESTIONS = [
  "Why is CELL-005 performing poorly?",
  "How can I improve its SINR?",
  "Which metric is causing the problem?",
  "Which cells are congested right now?",
];

function ChatPage() {
  const [messages, setMessages] = useState<Msg[]>([]);
  const [input, setInput] = useState("");

  const send = useMutation({
    mutationFn: (next: Msg[]) => chatWithNetwork({ data: { messages: next.slice(-12) } }),
    onSuccess: (res) =>
      setMessages((m) => [...m, { role: "assistant", content: res.reply }]),
    onError: (e: Error) => toast.error(e.message),
  });

  function submit(text: string) {
    const value = text.trim();
    if (!value || send.isPending) return;
    const next: Msg[] = [...messages, { role: "user", content: value }];
    setMessages(next);
    setInput("");
    send.mutate(next);
  }

  return (
    <main className="flex min-h-0 flex-1 flex-col px-5 py-6 md:px-8">
      <h1 className="text-2xl font-semibold md:text-3xl">AI Network Assistant</h1>
      <p className="mt-1 text-sm text-muted-foreground">
        Answers are grounded in the live cell snapshot — the model never invents measurements.
      </p>

      <div className="panel mt-5 flex min-h-[420px] flex-1 flex-col overflow-hidden">
        <div className="flex-1 space-y-4 overflow-y-auto p-4">
          {messages.length === 0 ? (
            <div className="grid gap-2 sm:grid-cols-2">
              {SUGGESTIONS.map((s) => (
                <button
                  key={s}
                  onClick={() => submit(s)}
                  className="rounded-md border border-border bg-card px-3 py-3 text-left text-sm text-muted-foreground transition-colors hover:border-primary/50 hover:text-foreground"
                >
                  {s}
                </button>
              ))}
            </div>
          ) : null}

          {messages.map((m, i) => (
            <div
              key={i}
              className={cn("flex gap-3", m.role === "user" ? "justify-end" : "justify-start")}
            >
              {m.role === "assistant" ? (
                <span className="mt-1 grid size-7 shrink-0 place-items-center rounded-md bg-primary/15 text-primary">
                  <Bot className="size-4" />
                </span>
              ) : null}
              <div
                className={cn(
                  "max-w-[75ch] whitespace-pre-wrap rounded-lg px-3.5 py-2.5 text-sm leading-relaxed",
                  m.role === "user"
                    ? "bg-primary text-primary-foreground"
                    : "border border-border bg-card text-foreground/90",
                )}
              >
                {m.content.replace(/\*\*/g, "")}
              </div>
              {m.role === "user" ? (
                <span className="mt-1 grid size-7 shrink-0 place-items-center rounded-md bg-secondary text-muted-foreground">
                  <User className="size-4" />
                </span>
              ) : null}
            </div>
          ))}

          {send.isPending ? (
            <div className="flex items-center gap-2 text-sm text-muted-foreground">
              <Bot className="size-4 animate-pulse text-primary" /> Analyzing the snapshot…
            </div>
          ) : null}
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            submit(input);
          }}
          className="flex gap-2 border-t border-border p-3"
        >
          <Input
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="Ask about a cell, a KPI or a fault…"
          />
          <Button type="submit" disabled={send.isPending || !input.trim()} className="gap-2">
            <Send className="size-4" /> Send
          </Button>
        </form>
      </div>
    </main>
  );
}
