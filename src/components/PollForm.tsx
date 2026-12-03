"use client";
import { useState } from "react";
import { createPollAction } from "@/app/actions/board";
import { ActionForm } from "./ActionForm";
import { SubmitButton } from "./SubmitButton";
import { Icon } from "./icons";

export function PollForm({ today }: { today: string }) {
  const [options, setOptions] = useState(["", ""]);
  const [expires, setExpires] = useState(false);
  return (
    <ActionForm action={createPollAction}>
      <div>
        <label className="label" htmlFor="question">Frage</label>
        <input className="input" id="question" name="question" required maxLength={200} placeholder="z. B. Wohin gehen wir Samstag?" />
      </div>
      <div>
        <label className="label" htmlFor="description">Beschreibung (optional)</label>
        <textarea className="input min-h-16" id="description" name="description" />
      </div>
      <div className="space-y-2">
        <div className="label">Antwortmöglichkeiten</div>
        {options.map((o, i) => (
          <div key={i} className="flex gap-2">
            <input
              className="input"
              name="option"
              value={o}
              placeholder={`Option ${i + 1}`}
              onChange={(e) => setOptions(options.map((x, j) => (j === i ? e.target.value : x)))}
            />
            {options.length > 2 && (
              <button type="button" className="rounded-xl px-2 text-muted" onClick={() => setOptions(options.filter((_, j) => j !== i))} aria-label="Entfernen">
                <Icon name="x" />
              </button>
            )}
          </div>
        ))}
        {options.length < 20 && (
          <button type="button" className="btn btn-ghost px-0" onClick={() => setOptions([...options, ""])}>
            <Icon name="plus" /> Option hinzufügen
          </button>
        )}
      </div>
      <label className="flex items-center gap-2 text-sm">
        <input type="checkbox" name="multiple" /> Mehrere Antworten erlauben
      </label>
      <label className="flex items-center gap-2 text-sm">
        <input type="checkbox" checked={expires} onChange={(e) => setExpires(e.target.checked)} /> Ablaufdatum festlegen
      </label>
      {expires && (
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="label" htmlFor="expDate">Endet am</label>
            <input className="input" id="expDate" name="expDate" type="date" min={today} required />
          </div>
          <div>
            <label className="label" htmlFor="expTime">um</label>
            <input className="input" id="expTime" name="expTime" type="time" defaultValue="20:00" />
          </div>
        </div>
      )}
      <SubmitButton pendingText="Erstellen …">Umfrage starten</SubmitButton>
    </ActionForm>
  );
}
