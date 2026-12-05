import { useState, useRef, useEffect } from "react";
import { Sparkles, X, Send, Loader2 } from "lucide-react";
import { api } from "../services/api";
import { AiMessageText } from "./AiMessageText";

interface ChatMessage {
  role: "user" | "assistant";
  text: string;
}

interface AiAssistantDrawerProps {
  userRole: "admin" | "instructor" | "student";
  activeTermId?: string | undefined;
}

const STARTER_PROMPTS: Record<"admin" | "instructor" | "student", string[]> = {
  admin: [
    "Walk me through the Admin setup from top to bottom.",
    "How do AI Pins and Guided Reruns work?",
    "Summarize our current active term setup.",
  ],
  instructor: [
    "What is my current published schedule?",
    "Does the scheduler take my preferences into account?",
    "Why is My Schedule pending release?",
  ],
  student: [
    "What classes are in my schedule?",
    "How do my preferences work when generating schedules?",
    "Why does My Schedule say Not Released Yet?",
  ],
};

export function AiAssistantDrawer({
  userRole,
  activeTermId,
}: AiAssistantDrawerProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [input, setInput] = useState("");
  const [isSending, setIsSending] = useState(false);
  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      role: "assistant",
      text: "Hi! I'm Kairos AI Helper. Ask me how any scheduling step works or ask about your current schedule.",
    },
  ]);
  const scrollRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (isOpen && scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages, isOpen]);

  const sendMessage = async (textOverride?: string) => {
    const text = (textOverride ?? input).trim();
    if (!text || isSending) return;

    const nextMessages: ChatMessage[] = [...messages, { role: "user", text }];
    setMessages(nextMessages);
    if (!textOverride) setInput("");
    setIsSending(true);

    try {
      const historyPayload = nextMessages.slice(-6).map((m) => ({
        role: m.role,
        text: m.text,
      }));
      const res = await api.aiChat({
        message: text,
        term_id: activeTermId,
        history: historyPayload,
      });
      setMessages((prev) => [...prev, { role: "assistant", text: res.reply }]);
    } catch (err: any) {
      setMessages((prev) => [
        ...prev,
        {
          role: "assistant",
          text: err?.message || "Chatbot unavailable. Please try again.",
        },
      ]);
    } finally {
      setIsSending(false);
    }
  };

  return (
    <>
      {!isOpen && (
        <button
          type="button"
          onClick={() => setIsOpen(true)}
          aria-label="Open Kairos AI Helper"
          className="fixed bottom-5 right-5 z-40 inline-flex cursor-pointer items-center gap-2 rounded-full bg-[#155DFC] px-4 py-2.5 text-xs font-semibold text-white shadow-lg shadow-blue-600/25 hover:bg-blue-700 transition-colors"
        >
          <Sparkles size={15} />
          <span>Kairos AI</span>
        </button>
      )}

      {isOpen && (
        <div className="fixed bottom-5 right-5 z-50 w-[340px] sm:w-[390px] max-h-[540px] flex flex-col rounded-2xl border border-slate-200 dark:border-[#1E2E4A] bg-white dark:bg-[#111A2E] shadow-2xl overflow-hidden">
          <div className="flex items-center justify-between px-4 py-3 border-b border-slate-200 dark:border-[#1E2E4A] bg-slate-50 dark:bg-[#0B1220]">
            <div className="flex items-center gap-2">
              <span className="inline-flex h-7 w-7 items-center justify-center rounded-lg bg-[#155DFC]/15 text-[#155DFC] dark:text-[#38BDF8]">
                <Sparkles size={15} />
              </span>
              <div>
                <p className="text-xs font-bold text-slate-900 dark:text-slate-100">
                  Kairos AI Helper
                </p>
                <p className="text-[10px] text-slate-500 dark:text-slate-400">
                  Ask me anything
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setIsOpen(false)}
              aria-label="Close Kairos AI Helper"
              className="cursor-pointer rounded-lg p-1 text-slate-400 hover:bg-slate-200/70 hover:text-slate-700 dark:hover:bg-[#1E2E4A] dark:hover:text-slate-200"
            >
              <X size={16} />
            </button>
          </div>

          <div
            ref={scrollRef}
            className="flex-1 overflow-y-auto p-3.5 space-y-3 text-xs kairos-scroll max-h-[360px]"
          >
            {messages.map((msg, i) => (
              <div
                key={i}
                className={`flex flex-col ${
                  msg.role === "user" ? "items-end" : "items-start"
                }`}
              >
                <div
                  className={`max-w-[90%] rounded-xl px-3 py-2 ${
                    msg.role === "user"
                      ? "bg-[#155DFC] text-white whitespace-pre-line leading-relaxed"
                      : "bg-slate-100 dark:bg-[#0B1220] border border-slate-200 dark:border-[#1E2E4A] text-slate-800 dark:text-slate-200"
                  }`}
                >
                  {msg.role === "user" ? (
                    msg.text
                  ) : (
                    <AiMessageText text={msg.text} userRole={userRole} />
                  )}
                </div>
              </div>
            ))}

            {isSending && (
              <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400 px-1">
                <Loader2 size={14} className="animate-spin text-[#155DFC]" />
                <span>Thinking...</span>
              </div>
            )}

            {messages.length === 1 && !isSending && (
              <div className="flex flex-wrap gap-1.5 pt-1">
                {STARTER_PROMPTS[userRole].map((prompt) => (
                  <button
                    key={prompt}
                    type="button"
                    onClick={() => sendMessage(prompt)}
                    className="cursor-pointer rounded-lg border border-slate-200 dark:border-[#1E2E4A] bg-slate-50 dark:bg-[#0B1220] px-2.5 py-1.5 text-[11px] text-left text-slate-600 dark:text-slate-300 hover:border-[#155DFC] hover:text-[#155DFC] dark:hover:border-[#38BDF8] dark:hover:text-[#38BDF8] transition-colors"
                  >
                    {prompt}
                  </button>
                ))}
              </div>
            )}
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              sendMessage();
            }}
            className="flex items-center gap-2 p-2.5 border-t border-slate-200 dark:border-[#1E2E4A] bg-slate-50/70 dark:bg-[#0B1220]"
          >
            <input
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Ask about Kairos or your schedule..."
              className="flex-1 rounded-xl border border-slate-200 dark:border-[#1E2E4A] bg-white dark:bg-[#111A2E] px-3 py-2 text-xs text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#155DFC]"
            />
            <button
              type="submit"
              disabled={isSending || !input.trim()}
              aria-label="Send message"
              className="inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-xl bg-[#155DFC] text-white hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
            >
              <Send size={14} />
            </button>
          </form>
        </div>
      )}
    </>
  );
}
