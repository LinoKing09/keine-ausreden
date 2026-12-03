"use client";
import { useState } from "react";
import { Icon } from "./icons";

export function CopyLink({ url, shareText }: { url: string; shareText?: string }) {
  const [copied, setCopied] = useState(false);
  const canShare = typeof navigator !== "undefined" && "share" in navigator;
  return (
    <div className="flex gap-2">
      <input className="input min-w-0 flex-1 px-2 py-1.5 text-xs" readOnly value={url} onFocus={(e) => e.target.select()} />
      <button
        type="button"
        className="btn btn-secondary px-3 py-1.5"
        onClick={async () => {
          await navigator.clipboard.writeText(url).catch(() => {});
          setCopied(true);
          setTimeout(() => setCopied(false), 1500);
        }}
      >
        {copied ? <Icon name="check" className="h-4 w-4" /> : "Kopieren"}
      </button>
      {canShare && (
        <button
          type="button"
          className="btn btn-primary px-3 py-1.5"
          aria-label="Teilen"
          onClick={() => navigator.share({ title: "Einladung", text: shareText, url }).catch(() => {})}
        >
          <Icon name="share" className="h-4 w-4" />
        </button>
      )}
    </div>
  );
}
