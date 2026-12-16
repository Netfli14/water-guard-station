"use client";

import { memo, useState } from "react";
import dynamic from "next/dynamic";
import { ArrowUpRight, Download, ChartNoAxesCombined, History, Layers, Map, MapPin, Search } from "lucide-react";
import { AppLink as Link } from "@/components/app-link";
import WasteDensityMap from "@/components/waste-density-map";
import RealWaterMap, { waterStations } from "@/components/real-water-map";
import { riverMapPosition } from "@/lib/river-reaches";
import { usePortal } from "@/components/portal";
import { RunStatus } from "@/components/run-status";
import { useRobot } from "@/components/robot-provider";
import { exampleWeekCSV, exampleWeeks, getWaterBody, waterBodies, waterMetrics, type WaterBody, type WaterBodyId, type WaterMetricKey } from "@/lib/water-bodies";
import type { Language } from "@/lib/riverpulse-i18n";

const text = (language: Language, ru: string, kz: string, en: string) => language === "RU" ? ru : language === "KZ" ? kz : en;
const locale = (language: Language) => language === "RU" ? "ru-RU" : language === "KZ" ? "kk-KZ" : "en-GB";
const day = (date: string, language: Language) => new Intl.DateTimeFormat(locale(language), { day: "numeric", month: "short", timeZone: "UTC" }).format(new Date(date + "T12:00:00Z"));
const WeeklyWaterChart = dynamic(() => import("@/components/weekly-water-chart"), { ssr: false });

function RiverLinks({ language, selected }: { language: Language; selected: WaterBodyId }) {
  return <nav className="wg-river-links" aria-label={text(language, "Выбрать реку", "Өзенді таңдау", "Choose a river")}>
    {waterBodies.map(body => <Link key={body.id} href={`/water/${body.id}`} aria-current={selected === body.id ? "page" : undefined} className={"rp-button secondary " + (selected === body.id ? "selected" : "")}><MapPin size={16} />{body.name[language]}</Link>)}
  </nav>;
}

function Trend({ values }: { values: number[] }) {
  const min = Math.min(...values);
  const span = Math.max(...values) - min;
  const points = values.map((v, i) => [3 + 98 * i / (values.length - 1), span ? 29 - 24 * (v - min) / span : 17]);
  return <svg className="wg-spark" viewBox="0 0 104 34" fill="none" stroke="currentColor" aria-hidden="true">
    <polyline points={points.map(pair => pair.join(",")).join(" ")} strokeWidth="2" strokeLinejoin="round" strokeLinecap="round" />
    <circle cx="101" cy={points.at(-1)![1]} r="2.5" fill="currentColor" />
  </svg>;
}

const WeekDashboard = memo(function WeekDashboard({ language, body }: { language: Language; body: WaterBody }) {
  const [metricKey, setMetricKey] = useState<WaterMetricKey>("turbidity");
  const [compare, setCompare] = useState(false);
  const label = (ru: string, kz: string, en: string) => text(language, ru, kz, en);
  const metric = waterMetrics.find(item => item.key === metricKey)!;
  const readings = exampleWeeks[body.id];
  const other = waterBodies.find(item => item.id !== body.id)!;
  const second = compare ? exampleWeeks[other.id] : undefined;
  const data = readings.map(row => ({
    label: day(row.date, language), value: row[metricKey],
    comparison: second?.find(sample => sample.date === row.date)?.[metricKey],
  }));
  const first = readings[0];
  const last = readings.at(-1)!;
  const difference = last[metricKey] - first[metricKey];
  const unit = metric.unit ? " " + metric.unit : "";
  const format = (value: number, decimals = metric.decimals) => value.toLocaleString(locale(language), {
    minimumFractionDigits:decimals, maximumFractionDigits:decimals, useGrouping:false,
  });
  const period = day(first.date, language) + " – " + day(last.date, language) + " " + last.date.slice(0,4);
  function download() {
    const csv = exampleWeekCSV(body) + (compare ? "\n" + exampleWeekCSV(other).split("\n").slice(1).join("\n") : "");
    const url = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" }));
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = `waterguard-${compare ? "rivers" : body.id}-test-${first.date}_${last.date}.csv`;
    anchor.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
  const title = label("Прошлый тестовый запуск", "Алдыңғы сынақ", "Previous test run");
  return <section className="wg-week" aria-label={title}>
    <div className="wg-week-heading">
      <div>
        <h2><History size={20} aria-hidden="true"/>{title}</h2>
        <p>{body.name[language]} · {period} · {label("Модельные данные", "Модельдік деректер", "Simulated readings")}</p>
      </div>
      <button type="button" className="rp-button secondary" onClick={download}><Download size={16} />{label("CSV за неделю", "Апталық CSV", "Weekly CSV")}</button>
    </div>
    <div className="wg-week-metrics" role="group" aria-label={label("Средние за неделю. Выбери показатель", "Апталық орташа мәндер. Көрсеткішті таңда", "Weekly averages. Select a metric")}>
      {waterMetrics.map(item => {
        const values = readings.map(row => row[item.key]);
        const average = values.reduce((sum, n) => sum + n, 0) / values.length;
        return <button type="button" key={item.key} className="rp-card rp-metric" aria-pressed={metricKey === item.key} onClick={() => setMetricKey(item.key)}>
          <span>{item.label[language]}</span>
          <strong>{format(average,item.decimals)} <small>{item.unit}</small></strong>
          <span className="wg-trend-row"><small>{label("Среднее", "Орташа", "Average")}</small><Trend values={values}/></span>
        </button>;
      })}
    </div>
    <section className="rp-card rp-panel wg-week-chart">
      <div className="wg-chart-heading">
        <div aria-live="polite">
          <h3>{metric.label[language]}{metric.unit && ", " + metric.unit}</h3>
          <p className="wg-delta">{format(first[metricKey])} → {format(last[metricKey])}{unit}
            <b>{difference > 0 ? "+" : ""}{format(difference)}{unit}</b>
            {label("за неделю", "бір аптада", "over the week")}</p>
        </div>
        <button type="button" className="rp-button secondary wg-compare" aria-pressed={compare} onClick={() => setCompare(!compare)}>
          <ChartNoAxesCombined size={18} aria-hidden="true"/>{label("Сравнить реки", "Өзендерді салыстыру", "Compare rivers")}
        </button>
      </div>
      <div className="wg-chart-key">
        <span>{body.name[language]}</span>
        {compare && <span>{other.name[language]}</span>}
        <small>{label("Диапазон", "Ауқым", "Range")} · {format(Math.min(...data.map(d=>d.value)))}–{format(Math.max(...data.map(d=>d.value)))}{unit}</small>
      </div>
      <div className="wg-chart-canvas" key={body.id + metricKey + compare} role="img"
        aria-label={metric.label[language] + " · " + period + " · " + label("Все значения в таблице ниже", "Барлық мәндер төмендегі кестеде", "All values are in the table below")}>
        <WeeklyWaterChart data={data} name={body.name[language]} comparison={compare ? other.name[language] : undefined}
          unit={metric.unit} format={format} locale={locale(language)}/>
      </div>
    </section>
    <section className="rp-card rp-panel wg-week-table">
      <h3>{label("По дням", "Күндер бойынша", "Daily values")} · {body.name[language]}</h3>
      <div className="rp-table-wrap" tabIndex={0}>
        <table>
          <caption className="sr-only">{title} · {period}</caption>
          <thead><tr><th scope="col">{label("Дата", "Күні", "Date")}</th>
            {waterMetrics.map(item => <th scope="col" key={item.key} data-selected={metricKey === item.key}>{item.label[language]}{item.unit && <small>{item.unit}</small>}</th>)}
            {compare && <th scope="col" className="wg-other">{other.name[language]}<small>{metric.label[language]}{unit}</small></th>}
          </tr></thead>
          <tbody>{readings.map((row,i) => <tr key={row.date}>
            <td><time dateTime={row.date}>{data[i].label}</time></td>
            {waterMetrics.map(item => <td key={item.key} data-selected={metricKey === item.key}>{format(row[item.key],item.decimals)}</td>)}
            {compare && <td className="wg-other">{data[i].comparison == null ? "—" : format(data[i].comparison!)}</td>}
          </tr>)}</tbody>
        </table>
      </div>
    </section>
  </section>;
});

function LiveReadings({ language, body }: { language: Language; body: WaterBody }) {
  const robot = useRobot();
  const { session } = usePortal();
  const reading = body.robotId ? robot.reading : null;
  return <section className="rp-card rp-panel wg-live-readings">
    {body.robotId && <RunStatus language={language} compact />}
    <div className="wg-chart-heading">
      <h2>{body.robotId ? text(language, "Показания RC-01", "RC-01 көрсеткіштері", "RC-01 readings")
        : text(language, "Станция не подключена", "Станция қосылмаған", "No station connected")}</h2>
      {body.robotId && session?.role !== "user" && <Link href="/robots/rc-01" className="rp-text-link">{text(language, "Робот", "Робот", "Robot")}<ArrowUpRight size={16} /></Link>}
    </div>
    {body.robotId ? reading && <div className="wg-live-grid">{waterMetrics.map(metric =>
      <div key={metric.key}><span>{metric.label[language]}</span>
        <b>{typeof reading?.[metric.key] === "number" ? `${reading[metric.key]} ${metric.unit}` : "—"}</b>
      </div>)}</div> : <p>{text(language,
        "К Сарыколю пока не привязан робот. На карте отмечен участок реки, который выбрала команда.",
        "Сарыкөлге робот әлі бекітілмеген. Картада команда таңдаған өзен учаскесі белгіленген.",
        "No robot is assigned to Sarykol. The map shows the river reach selected by the team.")}</p>}
  </section>;
}

export function WaterBodyPage({ language, id }: { language: Language; id: string }) {
  const { reading } = useRobot();
  const body = getWaterBody(id);
  if (!body) return null;
  const stations = waterStations.filter(station => station.bodyId === body.id);
  return <main className="rp-content wg-water-page">
    <div className="rp-page-title"><div><h1>{body.name[language]}</h1>
      <p>{body.location[language]} · {body.coordinates.lat.toFixed(6)}, {body.coordinates.lng.toFixed(6)}</p>
    </div></div>
    <div className="wg-week-nav">
      <RiverLinks language={language} selected={body.id} />
      {body.robotId && !reading && <RunStatus language={language} compact />}
    </div>
    {body.robotId && reading && <LiveReadings language={language} body={body} />}
    <WeekDashboard language={language} body={body}/>
    <div className="rp-water-bottom">
      {!body.robotId && <LiveReadings language={language} body={body} />}
      <RealWaterMap language={language} stations={stations} />
    </div>
  </main>;
}

export function WeeklyAnalytics({ language }: { language: Language }) {
  const [id, setId] = useState<WaterBodyId>("esil");
  return <>
    <div className="wg-week-nav">
      <div className="wg-river-links" role="group" aria-label={text(language, "Выбрать реку", "Өзенді таңдау", "Choose a river")}>
        {waterBodies.map(item => <button type="button" className="rp-button secondary" key={item.id}
          aria-pressed={id === item.id} onClick={() => setId(item.id)}><MapPin size={16}/>{item.name[language]}</button>)}
      </div>
      <RunStatus language={language} compact river={getWaterBody("esil")!.name[language]}/>
    </div>
    <WeekDashboard language={language} body={getWaterBody(id)!}/>
  </>;
}

export function RiverMapPage({ language }: { language: Language }) {
  const [selectedId, setSelectedId] = useState<WaterBodyId>("sarykol");
  const [layer, setLayer] = useState<"density" | "map">("density");
  const [query, setQuery] = useState("");
  const [onlyLive, setOnlyLive] = useState(false);
  const robot = useRobot();
  const visible = waterBodies.filter(body => {
    const search = `${body.id} ${Object.values(body.name).join(" ")} ${Object.values(body.location).join(" ")} ${body.robotId || ""}`.toLowerCase();
    return search.includes(query.trim().toLowerCase()) && (!onlyLive || body.robotId && robot.fresh);
  });
  const body = visible.find(item => item.id === selectedId) || visible[0];
  const gps = layer === "map" ? robot.reading?.gps : null;
  const position = body ? riverMapPosition(body, gps) : null;
  return <main className="rp-map-page wg-density-page">
    <div className="rp-map-toolbar">
      <div><h1>{text(language, "Карта рек", "Өзендер картасы", "River map")}</h1><p>{text(language, "Сарыколь и Ишим · карта воды и плотности мусора", "Сарыкөл және Есіл · су және қоқыс тығыздығы картасы", "Sarykol and Ishim · water and waste density maps")}</p></div>
      <div className="wg-map-mode" role="group" aria-label={text(language, "Режим карты", "Карта режимі", "Map mode")}>
        <button type="button" aria-pressed={layer === "density"} onClick={() => setLayer("density")}><Layers size={17} aria-hidden="true" />{text(language, "Плотность мусора", "Қоқыс тығыздығы", "Waste density")}</button>
        <button type="button" aria-pressed={layer === "map"} onClick={() => setLayer("map")}><Map size={17} aria-hidden="true" />{text(language, "Обычная карта", "Қалыпты карта", "Standard map")}</button>
      </div>
    </div>
    <RunStatus language={language} compact river={waterBodies.find(item => item.robotId === "rc-01")?.name[language]} />
    <div className="rp-map-layout">
      <aside className="rp-card rp-map-filters wg-river-filters">
        <label className="rp-search"><Search size={17} aria-hidden="true" /><input aria-label={text(language, "Найти реку", "Өзенді табу", "Find a river")} placeholder={text(language, "Ишим / Сарыколь", "Есіл / Сарыкөл", "Ishim / Sarykol")} value={query} onChange={event => setQuery(event.target.value)} /></label>
        <label className="wg-live-filter"><input type="checkbox" checked={onlyLive} onChange={event => setOnlyLive(event.target.checked)} />{text(language, "Только с живыми данными", "Тек нақты уақыт деректері", "Live data only")}</label>
        <p>{text(language, "Водоёмов", "Су айдындары", "Water bodies")}: {visible.length}</p>
        <div className="wg-river-list">{visible.map(item => <button type="button" key={item.id} className={body?.id === item.id ? "active" : ""} aria-pressed={body?.id === item.id} onClick={() => setSelectedId(item.id)}><MapPin size={17} aria-hidden="true" /><span><b>{item.name[language]}</b><small>{item.robotId ? "RC-01" : text(language, "Участок Сырдарьи", "Сырдария учаскесі", "Syr Darya reach")}</small></span></button>)}</div>
      </aside>
      {body ? layer === "density" ? <WasteDensityMap key={body.id} language={language} body={body} /> : <RealWaterMap language={language} className="rp-main-map" stations={waterStations.filter(station => station.bodyId === body.id)} /> : <section className="rp-card rp-panel"><h2>{text(language, "Ничего не найдено", "Ештеңе табылмады", "No matching rivers")}</h2><button type="button" className="rp-button secondary" onClick={() => { setQuery(""); setOnlyLive(false); }}>{text(language, "Сбросить фильтры", "Сүзгілерді тазалау", "Reset filters")}</button></section>}
      {body && position && <aside className="rp-card rp-station-panel wg-river-panel">
        <span className="rp-kicker">{body.robotId ? "RIVERCLEANER RC-01" : text(language, "УЧАСТОК СЫРДАРЬИ", "СЫРДАРИЯ УЧАСКЕСІ", "SYR DARYA REACH")}</span>
        <h2>{body.name[language]}</h2><p>{body.id === "sarykol" ? text(language, "Участок русла в районе точки команды", "Команда нүктесінің маңындағы өзен учаскесі", "River reach near the team location") : body.location[language]}</p>
        <div className="rp-coordinates"><MapPin size={16} aria-hidden="true" />{position.lat.toFixed(6)}, {position.lng.toFixed(6)}</div>
        {body.id === "sarykol" ? <p>{text(language, "Исходные координаты команды", "Команданың бастапқы координаталары", "Original team coordinates")}<br />{body.coordinates.lat.toFixed(6)}, {body.coordinates.lng.toFixed(6)}</p> :
          <p>{gps ? text(language, "Последняя точка GPS робота", "Роботтың соңғы GPS орны", "Last robot GPS point") : text(language, "Метка в русле.", "Арнадағы белгі.", "River marker.")}</p>}
        {layer === "density" && <div className="wg-density-explainer"><Layers size={21} aria-hidden="true" /><h3>{text(language, "Где больше скоплений", "Қай жерде көбірек жиналған", "Where concentrations are higher")}</h3><p>{text(language, "Модель показывает, как мусор может распределяться по руслу. Индекс отражает относительную плотность. Для оценки массы нужны замеры на месте.", "Модель қоқыстың арнада қалай таралуы мүмкін екенін көрсетеді. Индекс салыстырмалы тығыздықты білдіреді. Массаны анықтау үшін далалық өлшемдер қажет.", "The model shows how litter might collect along the channel. The index represents relative density. Estimating mass requires field measurements.")}</p></div>}
        <Link href={`/water/${body.id}`} className="rp-button primary full">{text(language, "Параметры воды", "Су параметрлері", "Water parameters")}</Link>
      </aside>}
    </div>
  </main>;
}
