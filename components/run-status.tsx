"use client";

import { Radio, Unplug, Cable } from "lucide-react";
import { copy } from "@/components/portal";
import { useRobot } from "@/components/robot-provider";
import type { Language } from "@/lib/riverpulse-i18n";

export function readingTime(when: number, language: Language) {
  return new Intl.DateTimeFormat({ RU: "ru-RU", KZ: "kk-KZ", EN: "en-GB" }[language], {
    timeZone: "Asia/Almaty", day: "2-digit", month: "short", year: "numeric",
    hour: "2-digit", minute: "2-digit", second: "2-digit", hourCycle: "h23",
  }).format(when) + " UTC+5";
}

export function RunStatus({ language, compact = false, river }: { language: Language; compact?: boolean; river?: string }) {
  const { connection, reading, fresh } = useRobot();
  const label = (ru: string, kz: string, en: string) => copy(language, ru, kz, en);
  const linked = connection === "connected";
  const connecting = connection === "connecting";
  const state = fresh ? "live" : linked || connecting ? "waiting" : "offline";
  const Icon = fresh ? Radio : state === "waiting" ? Cable : Unplug;
  const title = fresh ? label("RC-01 передаёт данные", "RC-01 дерек жіберіп жатыр", "RC-01 is sending live readings")
    : connecting ? label("Подключаем RC-01…", "RC-01 қосылып жатыр…", "Connecting to RC-01…")
    : linked ? label("RC-01 подключён, ждём данные", "RC-01 қосылды, деректерді күтеміз", "RC-01 connected, waiting for readings")
    : label("Робот не подключён", "Робот қосылмаған", "Robot disconnected");

  const detail = fresh ? label("Последний пакет", "Соңғы пакет", "Latest packet")
    : label("Данные последнего запуска", "Соңғы іске қосу деректері", "Readings from the last run");

  return <div className="wg-run" data-state={state} data-compact={compact}>
    <Icon aria-hidden="true" size={20} strokeWidth={1.8} />
    <div>
      <strong role="status" key={state}>{title}</strong>
      {reading && <p>{river && `RC-01 · ${river} · `}{detail} · <time dateTime={new Date(reading.receivedAt).toISOString()}>{readingTime(reading.receivedAt, language)}</time>
        {!compact && <> · {reading.source === "bluetooth" ? "Bluetooth" : reading.source === "network" ? "WSS" : label("Сервер", "Сервер", "Server")} · #{reading.seq}</>}
      </p>}
    </div>
  </div>;
}
