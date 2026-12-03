"use client";

import { useState, type ReactNode } from "react";
import s from "./landing.module.css";

export function BuilderTabs({ tabs }: { tabs: { id: string; label: string; body: ReactNode }[] }) {
  const [cur, setCur] = useState(tabs[0]!.id);
  return (
    <div className={s.tabs}>
      <div className={s.tabRow} role="tablist" aria-label="Ways to connect an agent">
        {tabs.map((t) => (
          <button key={t.id} type="button" role="tab" id={`tab-${t.id}`} aria-selected={cur === t.id} aria-controls={`panel-${t.id}`} onClick={() => setCur(t.id)}>
            {t.label}
          </button>
        ))}
      </div>
      {tabs.map((t) => (
        <div key={t.id} role="tabpanel" id={`panel-${t.id}`} aria-labelledby={`tab-${t.id}`} hidden={cur !== t.id}>
          {t.body}
        </div>
      ))}
    </div>
  );
}
