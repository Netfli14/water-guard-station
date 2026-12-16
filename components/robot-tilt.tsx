"use client";

import { useEffect, useRef, useState, type CSSProperties } from "react";
import { Bluetooth, CircuitBoard, Play, Square } from "lucide-react";
import { AppLink } from "@/components/app-link";
import { RunStatus, readingTime } from "@/components/run-status";
import { useRobot } from "@/components/robot-provider";
import { drawRiverBackdrop } from "@/lib/river-backdrop";
import { drawRobotAttitude, totalTilt, type Attitude } from "@/lib/robot-attitude-view";
import { t, type Language } from "@/lib/riverpulse-i18n";
import "@/app/robot-tilt.css";

const level = { roll: 0, pitch: 0 };
const sample = { roll: 12.4, pitch: -6.8 };
const portTilt = { roll: -18, pitch: 8 };
const starboardTilt = { roll: 22, pitch: -12 };
const demoDuration = 3200;
const locales = { RU: "ru-RU", KZ: "kk-KZ", EN: "en-GB" };
const degreePrecision = { minimumFractionDigits: 1, maximumFractionDigits: 1 };
const degreeFormatters = {
  RU: new Intl.NumberFormat(locales.RU, degreePrecision),
  KZ: new Intl.NumberFormat(locales.KZ, degreePrecision),
  EN: new Intl.NumberFormat(locales.EN, degreePrecision),
};

const formatDegrees = (value: number, language: Language, signed: boolean) => {
  const rounded = Math.round(value * 10) / 10;
  const sign = !signed || rounded === 0 ? "" : rounded < 0 ? "−" : "+";
  return sign + degreeFormatters[language].format(Math.abs(rounded));
};

function OrientationModel({ attitude, direct }: { attitude: Attitude | null; direct: boolean }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const backdrop = useRef<HTMLCanvasElement>(null);
  const lastAngles = useRef<Attitude | null>(null);
  const [size, setSize] = useState({ width: 0, height: 0 });
  const { roll, pitch } = attitude ?? level;
  const hasReading = Boolean(attitude);

  useEffect(() => {
    const element = canvas.current;
    if (!element) return;
    const observer = new ResizeObserver(([entry]) => {
      const { width, height } = entry.contentRect;
      setSize((old) => width === old.width && height === old.height ? old : { width, height });
    });
    observer.observe(element);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    const surface = backdrop.current;
    const ctx = surface?.getContext("2d");
    if (!surface || !ctx || !size.width || !size.height) return;
    const ratio = Math.min(window.devicePixelRatio || 1, 2);
    surface.width = Math.round(size.width * ratio);
    surface.height = Math.round(size.height * ratio);
    ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
    drawRiverBackdrop(ctx, size.width, size.height);
  }, [size]);

  useEffect(() => {
    const element = canvas.current;
    const context = element?.getContext("2d");
    if (!element || !context || !size.width || !size.height) return;

    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
    const target = { roll, pitch };
    const previous = lastAngles.current ?? target;
    const rollDelta = ((roll - previous.roll + 540) % 360) - 180;
    const pitchDelta = pitch - previous.pitch;
    const start = performance.now();
    let frame = 0;
    const pixelRatio = Math.min(window.devicePixelRatio || 1, 2);
    const width = Math.round(size.width * pixelRatio);
    const height = Math.round(size.height * pixelRatio);
    if (element.width !== width || element.height !== height) {
      element.width = width;
      element.height = height;
    }

    const render = (now: number) => {
      const easeOut = direct || reducedMotion.matches ? 1 : 1 - (1 - Math.min(1, (now - start) / 220)) ** 3;
      const angles = easeOut === 1 ? target : {
        roll: previous.roll + rollDelta * easeOut,
        pitch: previous.pitch + pitchDelta * easeOut,
      };
      lastAngles.current = angles;
      context.setTransform(pixelRatio, 0, 0, pixelRatio, 0, 0);
      drawRobotAttitude(context, size.width, size.height, angles, hasReading);
      if (easeOut < 1 && (rollDelta || pitchDelta)) frame = requestAnimationFrame(render);
    };

    render(start);
    return () => cancelAnimationFrame(frame);
  }, [roll, pitch, hasReading, direct, size]);

  return (
    <>
      <canvas className="tilt-canvas" ref={backdrop} aria-hidden="true" />
      <canvas className="tilt-canvas" ref={canvas} aria-hidden="true" />
    </>
  );
}

function AngleNumber({
  value, language, signed = false, className,
}: {
  value: number | null;
  language: Language;
  signed?: boolean;
  className: string;
}) {
  return (
    <span className={className}>
      {value === null ? "—" : <>{formatDegrees(value, language, signed)}<span>°</span></>}
    </span>
  );
}

function AngleAxis({
  value, label, direction, extent, language, change,
}: {
  value: number | null;
  label: string;
  direction: string;
  extent: number;
  language: Language;
  change?: (value: number) => void;
}) {
  const marker = value === null ? 50 : ((value + extent) / (2 * extent)) * 100;
  const railStyle = {
    "--tilt-marker": `${marker}%`,
    "--tilt-span": (marker - 50) / 50,
  } as CSSProperties;

  return (
    <div className="tilt-axis">
      <div className="tilt-axis-head">
        <div>
          <h3>{label}</h3>
          <p>{direction}</p>
        </div>
        <AngleNumber value={value} language={language} signed className="tilt-axis-number" />
      </div>
      <div className="tilt-scale">
        <div className="tilt-track" style={railStyle} aria-hidden="true">
          <span className="tilt-track-ruler" />
          {value !== null && <><span className="tilt-track-span" /><span className="tilt-track-cursor"><i /></span></>}
        </div>
        {change && value !== null && (
          <input
            type="range"
            min={-extent}
            max={extent}
            step={0.1}
            value={value}
            aria-label={label}
            aria-valuetext={`${formatDegrees(value, language, true)}°`}
            onChange={(event) => change(event.currentTarget.valueAsNumber)}
          />
        )}
      </div>
      <div className="tilt-scale-values" aria-hidden="true"><span>−{extent}°</span><span>0°</span><span>+{extent}°</span></div>
    </div>
  );
}

export function RobotTiltPage({ language }: { language: Language }) {
  const r = useRobot();
  const [demo, setDemo] = useState(false);
  const [settings, setSettings] = useState<Attitude>(sample);
  const [playing, setPlaying] = useState(false);
  const playback = useRef(0);
  const text = (ru: string, kz: string, en: string) => ({ RU: ru, KZ: kz, EN: en })[language];
  const liveAttitude = r.fresh ? r.reading?.attitude ?? null : null;
  const attitude = demo ? settings : r.reading?.attitude ?? null;
  const tilt = attitude && totalTilt(attitude);
  const connected = r.connection === "connected" && r.transport === "bluetooth";
  const connecting = r.connection === "connecting";
  const errors: Record<string, string> = {
    bluetooth_unsupported: t(language, "robot.bluetoothUnsupported"),
    https_required: text("Открой Water Guard по HTTPS для подключения Bluetooth", "Bluetooth арқылы қосылу үшін Water Guard сайтын HTTPS арқылы аш", "Open Water Guard over HTTPS to use Bluetooth"),
    cancelled: text("Выбор устройства отменён", "Құрылғы таңдалмады", "Device selection cancelled"),
    connection_failed: text("Подключение не удалось. Проверь питание ESP32 и прошивку", "Қосылу сәтсіз. ESP32 қуатын және микробағдарламасын тексер", "Could not connect. Check ESP32 power and firmware"),
    disconnected: text("Связь с ESP32 прервалась", "ESP32 байланысы үзілді", "ESP32 connection lost"),
    invalid_packet: text("ESP32 передал данные в неподдерживаемом формате", "ESP32 дерек пішімін қолдамайды", "The ESP32 sent an unsupported packet"),
  };

  const status = demo
    ? text("Демо-значения", "Демо мәндер", "Demo readings")
    : liveAttitude
      ? text("Данные поступают", "Деректер келіп жатыр", "Receiving readings")
      : attitude
        ? text("Последний запуск", "Соңғы іске қосу", "Last run")
      : connecting
        ? text("Подключение", "Қосылуда", "Connecting")
        : r.fresh || r.connection === "connected"
          ? text("Ожидаем показания MPU6050", "MPU6050 мәндерін күту", "Waiting for MPU6050")
          : text("ESP32 не подключён", "ESP32 қосылмаған", "ESP32 disconnected");

  const rollDirection = !attitude || Math.abs(attitude.roll) < .05
    ? text("Наклон бортов", "Борттардың көлбеуі", "Side-to-side tilt")
    : attitude.roll > 0
      ? text("Правый борт ниже", "Оң жақ борт төмен", "Starboard side down")
      : text("Левый борт ниже", "Сол жақ борт төмен", "Port side down");
  const pitchDirection = !attitude || Math.abs(attitude.pitch) < .05
    ? text("Наклон носа и кормы", "Тұмсық пен артқы бөліктің көлбеуі", "Bow-to-stern tilt")
    : attitude.pitch > 0
      ? text("Нос поднят", "Тұмсығы көтерілген", "Bow up")
      : text("Нос опущен", "Тұмсығы төмендеген", "Bow down");

  useEffect(() => () => cancelAnimationFrame(playback.current), []);

  function stopPlayback() {
    cancelAnimationFrame(playback.current);
    playback.current = 0;
    setPlaying(false);
  }

  function changeMode(nextDemo: boolean) {
    if (!nextDemo) stopPlayback();
    setDemo(nextDemo);
  }

  function changeAngle(axis: keyof Attitude, value: number) {
    stopPlayback();
    setSettings((last) => ({ ...last, [axis]: value }));
  }

  function playMotion() {
    if (playing) {
      stopPlayback();
      return;
    }
    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
    const firstTilt = settings.roll < 0 ? starboardTilt : portTilt;
    const secondTilt = settings.roll < 0 ? portTilt : starboardTilt;
    if (reducedMotion.matches) {
      setSettings(firstTilt);
      return;
    }

    const moments = [settings, firstTilt, secondTilt, settings];
    const lastSegment = moments.length - 2;
    const started = performance.now();
    setPlaying(true);
    const step = (now: number) => {
      if (reducedMotion.matches) {
        stopPlayback();
        return;
      }
      const progress = Math.max(0, Math.min(1, (now - started) / demoDuration)) * (lastSegment + 1);
      const segment = Math.min(lastSegment, Math.floor(progress));
      const amount = progress - segment;
      const easing = amount * amount * (3 - 2 * amount);
      const from = moments[segment];
      const to = moments[segment + 1];
      setSettings({
        roll: Math.round((from.roll + (to.roll - from.roll) * easing) * 10) / 10,
        pitch: Math.round((from.pitch + (to.pitch - from.pitch) * easing) * 10) / 10,
      });
      if (progress < lastSegment + 1) playback.current = requestAnimationFrame(step);
      else stopPlayback();
    };
    playback.current = requestAnimationFrame(step);
  }

  return (
    <main className="shell tilt-workspace" data-demo={demo} data-playing={playing}>
      <nav className="tilt-breadcrumb" aria-label={text("Раздел роботов", "Роботтар бөлімі", "Robot section")}>
        <AppLink href="/robots/rc-01">{t(language, "nav.robots")}</AppLink>
        <span aria-hidden="true">/</span>
        <span>RC-01</span>
      </nav>

      <div className="tilt-heading">
        <div>
          <h1>{text("Наклон робота", "Роботтың көлбеуі", "Robot tilt")}</h1>
          <p>{text("Ориентация корпуса RiverCleaner по датчику MPU6050", "MPU6050 датчигі бойынша RiverCleaner корпусының бағдары", "RiverCleaner orientation from the MPU6050 sensor")}</p>
        </div>
        <div className="tilt-modes" role="group" aria-label={text("Источник показаний", "Көрсеткіштер көзі", "Reading source")}>
            <button type="button" aria-pressed={demo} onClick={() => changeMode(true)}>{text("Демо", "Демо", "Demo")}</button>
            <button type="button" aria-pressed={!demo} onClick={() => changeMode(false)}>{text("Датчик", "Датчик", "Sensor")}</button>
        </div>
      </div>

      {!demo && <RunStatus language={language} compact />}
      <div className="tilt-layout">
        <section className="tilt-visual" aria-labelledby="tilt-orientation">
          <header className="tilt-visual-head">
            <h2 id="tilt-orientation">{text("Положение корпуса", "Корпустың қалпы", "Hull orientation")}</h2>
            <span>RiverCleaner RC-01</span>
          </header>
          <div className="tilt-stage">
            <OrientationModel attitude={attitude} direct={demo} />
            <span className="tilt-zero" aria-hidden="true">0°</span>
          </div>
          <footer className="tilt-visual-caption">
            <span><i aria-hidden="true" />{text("Горизонт", "Көкжиек", "Horizon")}</span>
            {demo ? (
              <button type="button" className="tilt-play" onClick={playMotion} aria-pressed={playing}>
                {playing ? <Square size={14} strokeWidth={1.8} aria-hidden="true" /> : <Play size={14} strokeWidth={1.8} aria-hidden="true" />}
                {playing
                  ? text("Остановить демо", "Демоны тоқтату", "Stop demo")
                  : text("Показать движение", "Қозғалысты көрсету", "Show motion")}
              </button>
            ) : <span>{text("Схема корпуса", "Корпус сызбасы", "Hull model")}</span>}
          </footer>
        </section>

        <section className="tilt-readings" aria-labelledby="tilt-total">
          <div className="tilt-total">
            <h2 id="tilt-total">{text("Угол от горизонтали", "Көкжиекке қатысты бұрыш", "Tilt from level")}</h2>
            <AngleNumber value={tilt} language={language} className="tilt-total-number" />
            <p>{demo
              ? text("Измени крен или тангаж на шкале", "Шкалада қисаюды не бойлық көлбеуді өзгерт", "Adjust either angle on the scale")
              : attitude && r.reading
                ? <><span>{text("Получено", "Қабылданды", "Received")}</span>{" "}<time dateTime={new Date(r.reading.receivedAt).toISOString()}>{readingTime(r.reading.receivedAt, language)}</time></>
                : text("Нет показаний наклона", "Көлбеу деректері жоқ", "No tilt readings")}</p>
          </div>
          <AngleAxis
            value={attitude?.roll ?? null}
            label={text("Крен", "Бүйірлік қисаю", "Roll")}
            direction={rollDirection}
            extent={demo ? 45 : 180}
            language={language}
            change={demo ? (roll) => changeAngle("roll", roll) : undefined}
          />
          <AngleAxis
            value={attitude?.pitch ?? null}
            label={text("Тангаж", "Бойлық көлбеу", "Pitch")}
            direction={pitchDirection}
            extent={demo ? 45 : 90}
            language={language}
            change={demo ? (pitch) => changeAngle("pitch", pitch) : undefined}
          />
        </section>
      </div>

      <section className="tilt-device" aria-labelledby="tilt-device-title">
        <div className="tilt-device-source">
          <span className="tilt-device-icon" aria-hidden="true"><CircuitBoard size={18} strokeWidth={1.5} /></span>
          <div>
            <h2 id="tilt-device-title">MPU6050</h2>
            <p>ESP32 <span aria-hidden="true">·</span> Bluetooth LE</p>
          </div>
        </div>
        <div className="tilt-device-controls">
          <p className="tilt-status" role="status" data-state={demo ? "demo" : liveAttitude ? "live" : "waiting"}><span aria-hidden="true" />{status}</p>
          <button
            type="button"
            className="tilt-connect"
            disabled={connecting}
            onClick={() => {
              changeMode(false);
              if (connected) r.disconnect();
              else void r.connectBluetooth();
            }}
          >
            <Bluetooth size={18} strokeWidth={1.5} aria-hidden="true" />
            {connected
              ? text("Отключить ESP32", "ESP32-ні ажырату", "Disconnect ESP32")
              : text("Подключить ESP32", "ESP32-ні қосу", "Connect ESP32")}
          </button>
        </div>
        {!demo && errors[r.error] && <p className="tilt-error" role="alert">{errors[r.error]}</p>}
      </section>
    </main>
  );
}
