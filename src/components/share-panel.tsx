"use client";
import { Check, Copy, ExternalLink, MessageCircle } from "lucide-react";
import { useRef, useState } from "react";
import { buttonClass } from "./ui/styles";
import { useToast } from "./ui/toast";

export function SharePanel({ url, whatsappUrl }: { url: string; whatsappUrl: string }) {
  const [copied, setCopied] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  const toast = useToast();

  async function copy() {
    try {
      await navigator.clipboard.writeText(url);
    } catch {
      // По http с телефона в локальной сети Clipboard API недоступен
      input.current?.select();
      if (!document.execCommand("copy")) return toast("Выделите ссылку и скопируйте вручную", "error");
    }
    setCopied(true);
    toast("Ссылка скопирована");
    setTimeout(() => setCopied(false), 2000);
  }

  return (
    <div>
      <label htmlFor="report-link" className="mb-1.5 block text-[13px] font-medium">Ссылка для клиента</label>
      <input id="report-link" ref={input} readOnly value={url} onFocus={(e) => e.target.select()} className="control num text-muted" />
      <div className="mt-2.5 flex flex-wrap gap-2">
        <button type="button" onClick={copy} className={buttonClass("primary")}>
          {copied ? <Check className="size-4" aria-hidden /> : <Copy className="size-4" aria-hidden />}
          Скопировать ссылку
        </button>
        <a href={whatsappUrl} target="_blank" rel="noopener noreferrer" className={buttonClass("secondary")}>
          <MessageCircle className="size-4 text-ok-dot" aria-hidden />
          Поделиться в WhatsApp
        </a>
        <a href={url} target="_blank" rel="noopener noreferrer" className={buttonClass("ghost")}>
          <ExternalLink className="size-4" aria-hidden />
          Открыть отчёт
        </a>
      </div>
    </div>
  );
}
