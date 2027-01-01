"use client";

import { useState, useTransition } from "react";
import {
  saveTopicCrisisManualStatusAction,
  saveTopicCrisisRulesAction,
} from "@/app/proyek/actions";
import {
  crisisLevelLabel,
  crisisRuleSummary,
  crisisRuleTypeLabel,
  type CrisisLevel,
  type CrisisRule,
  type CrisisRuleType,
} from "@/domain/crisis-status";
import { Panel } from "./bits";

export function CrisisRulesForm(props: {
  projectId: string;
  topics: { id: string; label: string }[];
  initial: {
    topicId: string;
    waspadaRule: CrisisRule;
    crisisRule: CrisisRule;
    manualStatus: CrisisLevel | null;
  }[];
}) {
  const byId = new Map(props.initial.map((row) => [row.topicId, row]));
  if (props.topics.length === 0) {
    return (
      <Panel title="Aturan krisis per topik">
        <p className="text-sm text-muted-foreground">
          Daftar topik belum tersedia untuk lensa ini. Status krisis akan muncul setelah topik disetujui.
        </p>
      </Panel>
    );
  }

  return (
    <div className="mt-6 space-y-6">
      <Panel title="Aturan krisis per topik" subtitle="Waspada tidak boleh lebih ketat daripada Krisis.">
        <ul className="divide-y divide-border">
          {props.topics.map((topic) => (
            <TopicCrisisEditor
              key={topic.id}
              projectId={props.projectId}
              topicId={topic.id}
              topicLabel={topic.label}
              initial={byId.get(topic.id)}
            />
          ))}
        </ul>
      </Panel>
    </div>
  );
}

function TopicCrisisEditor(props: {
  projectId: string;
  topicId: string;
  topicLabel: string;
  initial?: { waspadaRule: CrisisRule; crisisRule: CrisisRule; manualStatus: CrisisLevel | null };
}) {
  const defaults = props.initial ?? {
    waspadaRule: { type: "negative_count" as const, threshold: 3, window_days: 7 },
    crisisRule: { type: "negative_count" as const, threshold: 5, window_days: 7 },
    manualStatus: null,
  };
  const initialRuleType: CrisisRuleType =
    defaults.waspadaRule.type === defaults.crisisRule.type ? defaults.waspadaRule.type : "negative_count";
  const [ruleType, setRuleType] = useState<CrisisRuleType>(initialRuleType);
  const [waspadaThreshold, setWaspadaThreshold] = useState(String(defaults.waspadaRule.threshold));
  const [crisisThreshold, setCrisisThreshold] = useState(String(defaults.crisisRule.threshold));
  const [windowDays, setWindowDays] = useState(String(defaults.waspadaRule.window_days));
  const [manual, setManual] = useState<CrisisLevel | "">(defaults.manualStatus ?? "");
  const [message, setMessage] = useState<string | null>(null);
  const [pending, start] = useTransition();

  function buildRules(): { waspada: CrisisRule; crisis: CrisisRule } | null {
    const window = Number(windowDays);
    const waspada = Number(waspadaThreshold);
    const crisis = Number(crisisThreshold);
    if (![window, waspada, crisis].every((value) => Number.isFinite(value) && value >= 1)) return null;
    return {
      waspada: { type: ruleType, threshold: Math.floor(waspada), window_days: Math.floor(window) },
      crisis: { type: ruleType, threshold: Math.floor(crisis), window_days: Math.floor(window) },
    };
  }

  return (
    <li className="py-4 first:pt-0">
      <p className="font-medium">{props.topicLabel}</p>
      <p className="mt-1 text-xs text-muted-foreground">
        Saat ini: Waspada {crisisRuleSummary(defaults.waspadaRule)} · Krisis {crisisRuleSummary(defaults.crisisRule)}
      </p>
      <label className="mt-3 block text-sm">
        Jenis hitungan
        <select
          className="mt-1 h-11 w-full rounded-lg border border-input-border px-3"
          value={ruleType}
          onChange={(event) => setRuleType(event.target.value as CrisisRuleType)}
        >
          <option value="negative_count">{crisisRuleTypeLabel("negative_count")}</option>
          <option value="mention_count">{crisisRuleTypeLabel("mention_count")}</option>
        </select>
      </label>
      <div className="mt-3 grid gap-3 sm:grid-cols-3">
        <label className="text-sm">
          Ambang Waspada
          <input
            className="mt-1 h-11 w-full rounded-lg border border-input-border px-3"
            type="number"
            min={1}
            value={waspadaThreshold}
            onChange={(event) => setWaspadaThreshold(event.target.value)}
          />
        </label>
        <label className="text-sm">
          Ambang Krisis
          <input
            className="mt-1 h-11 w-full rounded-lg border border-input-border px-3"
            type="number"
            min={1}
            value={crisisThreshold}
            onChange={(event) => setCrisisThreshold(event.target.value)}
          />
        </label>
        <label className="text-sm">
          Rentang (hari)
          <input
            className="mt-1 h-11 w-full rounded-lg border border-input-border px-3"
            type="number"
            min={1}
            max={30}
            value={windowDays}
            onChange={(event) => setWindowDays(event.target.value)}
          />
        </label>
      </div>
      <label className="mt-3 block text-sm">
        Override manual
        <select
          className="mt-1 h-11 w-full rounded-lg border border-input-border px-3"
          value={manual}
          onChange={(event) => setManual(event.target.value as CrisisLevel | "")}
        >
          <option value="">Ikuti aturan otomatis</option>
          <option value="normal">{crisisLevelLabel("normal")}</option>
          <option value="waspada">{crisisLevelLabel("waspada")}</option>
          <option value="crisis">{crisisLevelLabel("crisis")}</option>
        </select>
      </label>
      {message ? <p className="mt-2 text-sm text-danger">{message}</p> : null}
      <CrisisSaveActions
        pending={pending}
        onSaveRules={() => {
          const rules = buildRules();
          if (!rules) {
            setMessage("Periksa angka ambang dan rentang hari.");
            return;
          }
          setMessage(null);
          start(async () => {
            const saved = await saveTopicCrisisRulesAction({
              projectId: props.projectId,
              topicId: props.topicId,
              waspada: rules.waspada,
              crisis: rules.crisis,
            });
            if (!saved.ok) setMessage(saved.error);
            else {
              if (manual) {
                await saveTopicCrisisManualStatusAction({
                  projectId: props.projectId,
                  topicId: props.topicId,
                  manualStatus: manual,
                });
              } else {
                await saveTopicCrisisManualStatusAction({
                  projectId: props.projectId,
                  topicId: props.topicId,
                  manualStatus: null,
                });
              }
            }
          });
        }}
        onClearOverride={() => {
          setManual("");
          start(async () => {
            await saveTopicCrisisManualStatusAction({
              projectId: props.projectId,
              topicId: props.topicId,
              manualStatus: null,
            });
          });
        }}
      />
    </li>
  );
}

function CrisisSaveActions(props: {
  pending: boolean;
  onSaveRules: () => void;
  onClearOverride: () => void;
}) {
  return (
    <div className="mt-3 flex flex-wrap gap-2">
      <button
        type="button"
        className="h-11 rounded-lg bg-primary px-4 text-sm font-medium text-primary-foreground disabled:opacity-60"
        disabled={props.pending}
        onClick={props.onSaveRules}
      >
        Simpan aturan
      </button>
      <button
        type="button"
        className="h-11 rounded-lg border border-border px-4 text-sm font-medium"
        disabled={props.pending}
        onClick={props.onClearOverride}
      >
        Hapus override
      </button>
    </div>
  );
}