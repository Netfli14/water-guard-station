"use client";

import { useEffect, useRef, useState, type PointerEvent, type KeyboardEvent, type ReactNode } from "react";
import { Crosshair, Minus, Plus } from "lucide-react";
import type { Language } from "@/lib/riverpulse-i18n";
import { densityField, densityProjection, densityRGB, mapCoordinate, mapPixel, type DensityScenario } from "@/lib/waste-density";

const text = (l: Language, ru: string, kz: string, en: string) => l === "RU" ? ru : l === "KZ" ? kz : en;

type Location = { lat: number; lng: number };
type Basemap = "imagery" | "street";
const imageryService = "https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer";
const tileSize = 256;
const initialZoom = 14;

export default function RasterWaterMap({ location, scenario, showDensity = false, language, footer }: {
  location: Location;
  scenario?: DensityScenario;
  showDensity?: boolean;
  language: Language;
  footer: (attribution: ReactNode) => ReactNode;
}) {
  const { lat, lng } = location;
  const host = useRef<HTMLDivElement>(null), pane = useRef<HTMLDivElement>(null), canvas = useRef<HTMLCanvasElement>(null);
  const centreTile = useRef<HTMLImageElement>(null);
  const drag = useRef<{ pointer: number; x: number; y: number; dx: number; dy: number } | null>(null);
  const [size, setSize] = useState({ width: 0, height: 0 });
  const [view, setView] = useState({ lat, lng, zoom: initialZoom });
  const [target, setTarget] = useState({lat, lng});
  // Recenter only on a new GPS fix, preserving manual pan between packets.
  if (target.lat !== lat || target.lng !== lng) {
    setTarget({lat, lng});
    setView({lat, lng, zoom: view.zoom});
  }
  const [basemap, setBasemap] = useState<Basemap>("imagery");
  const [attempt, setAttempt] = useState(0);
  const [settled, setSettled] = useState<{ request: string; loaded: boolean }>();
  const center = mapPixel(view.lng, view.lat, view.zoom);
  const left = center.x - size.width / 2;
  const top = center.y - size.height / 2;
  const marker = mapPixel(lng, lat, view.zoom);
  const heatBounds = scenario?.bounds;
  const northwest = heatBounds && mapPixel(heatBounds[0], heatBounds[3], view.zoom);
  const southeast = heatBounds && mapPixel(heatBounds[2], heatBounds[1], view.zoom);
  const count = 2 ** view.zoom;
  const wrapColumn = (x: number) => ((x % count) + count) % count;
  const centreColumn = Math.floor(center.x / tileSize);
  const centreRow = Math.max(0, Math.min(count - 1, Math.floor(center.y / tileSize)));
  const centreRequest = `${attempt}/${basemap}/${view.zoom}/${centreColumn}/${centreRow}`;
  const tiles = [];
  if (size.width > 0 && size.height > 0) {
    for (let row = Math.max(0, Math.floor(top / tileSize)); row <= Math.min(count - 1, Math.floor((top + size.height) / tileSize)); row++) {
      for (let column = Math.floor(left / tileSize); column <= Math.floor((left + size.width) / tileSize); column++) {
        const x = wrapColumn(column);
        const src = basemap === "imagery"
          ? `${imageryService}/tile/${view.zoom}/${row}/${x}`
          : `https://tile.openstreetmap.org/${view.zoom}/${x}/${row}.png`;
        tiles.push({
          key: `${attempt}/${basemap}/${view.zoom}/${column}/${row}`,
          src,
          x: column * tileSize - left,
          y: row * tileSize - top,
        });
      }
    }
  }
  const sized = tiles.length > 0;
  const centreStatus = settled?.request === centreRequest ? (settled.loaded ? "ready" : "failed") : "loading";

  useEffect(() => {
    if (!host.current) return;
    const observer = new ResizeObserver(entries => {
      const rect = entries[0].contentRect;
      setSize({ width: rect.width, height: rect.height });
    });
    observer.observe(host.current);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    if (!sized) return;
    const tile = centreTile.current;
    if (!tile) return;

    function complete(loaded: boolean) {
      if (!loaded && basemap === "imagery") {
        setBasemap("street");
      } else {
        setSettled({ request: centreRequest, loaded });
      }
    }

    if (tile.complete) {
      complete(tile.naturalWidth > 0);
      return;
    }

    const timer = window.setTimeout(() => complete(false), 7000);
    const loaded = () => { window.clearTimeout(timer); complete(true); };
    const failed = () => { window.clearTimeout(timer); complete(false); };
    tile.addEventListener("load", loaded);
    tile.addEventListener("error", failed);
    return () => {
      window.clearTimeout(timer);
      tile.removeEventListener("load", loaded);
      tile.removeEventListener("error", failed);
    };
  }, [sized, centreRequest, basemap]);

  useEffect(() => {
    const image = canvas.current, ctx = image?.getContext("2d");
    if (!scenario || !image || !ctx) return;
    const width = 600, height = 600;
    image.width = width; image.height = height;
    const field = densityField(scenario, width, height, 24);
    const gradient = document.createElement("canvas");
    gradient.width = width;
    gradient.height = height;
    const gradientContext = gradient.getContext("2d");
    if (!gradientContext) return;
    const pixels = gradientContext.createImageData(width, height);
    const colours = Array.from({ length: 256 }, (_, index) => densityRGB(index / 255));
    for (let i = 0; i < field.length; i++) {
      const colour = colours[Math.round(field[i] * 255)];
      pixels.data.set([...colour, Math.round(Math.min(.90, field[i] * 4) * 255)], i * 4);
    }
    gradientContext.putImageData(pixels, 0, 0);

    // Use the river boundary to clip the gradient and leave islands transparent.
    const project = densityProjection(scenario.bounds, width, height);
    ctx.save();
    ctx.beginPath();
    for (const polygon of scenario.polygons) {
      for (const ring of polygon) {
        ring.forEach(([lng, lat], i) => {
          const point = project(lng, lat);
          if (i === 0) ctx.moveTo(point.x, point.y);
          else ctx.lineTo(point.x, point.y);
        });
        ctx.closePath();
      }
    }
    ctx.clip("evenodd");
    ctx.drawImage(gradient, 0, 0);
    ctx.restore();
  }, [scenario]);

  function pan(dx: number, dy: number) {
    setView(current => {
      const p = mapPixel(current.lng, current.lat, current.zoom);
      return { ...mapCoordinate(p.x - dx, p.y - dy, current.zoom), zoom: current.zoom };
    });
  }
  function zoom(change: number) { setView(current => ({ ...current, zoom: Math.max(10, Math.min(18, current.zoom + change)) })); }
  function pointerDown(event: PointerEvent<HTMLDivElement>) {
    if (event.button !== 0 || (event.target as HTMLElement).closest("button,a,input,label")) return;
    event.currentTarget.setPointerCapture(event.pointerId);
    drag.current = { pointer: event.pointerId, x: event.clientX, y: event.clientY, dx: 0, dy: 0 };
  }
  function pointerMove(event: PointerEvent<HTMLDivElement>) {
    const d = drag.current;
    if (!d || d.pointer !== event.pointerId || !pane.current) return;
    d.dx = event.clientX - d.x; d.dy = event.clientY - d.y;
    pane.current.style.transform = `translate(${d.dx}px,${d.dy}px)`;
  }
  function pointerEnd(event: PointerEvent<HTMLDivElement>, cancel = false) {
    const d = drag.current;
    if (!d || d.pointer !== event.pointerId) return;
    drag.current = null;
    if (pane.current) pane.current.style.transform = "";
    if (!cancel) pan(d.dx, d.dy);
  }
  function keyboard(event: KeyboardEvent<HTMLDivElement>) {
    if ((event.target as HTMLElement).closest("button,a,input")) return;
    const direction: Record<string, [number, number]> = { ArrowLeft: [90, 0], ArrowRight: [-90, 0], ArrowUp: [0, 90], ArrowDown: [0, -90] };
    if (direction[event.key]) { event.preventDefault(); pan(...direction[event.key]); }
    else if (["+", "=", "-"].includes(event.key)) { event.preventDefault(); zoom(event.key === "-" ? -1 : 1); }
  }

  const attribution = <>
    {basemap === "imagery" && <a href={imageryService} target="_blank" rel="noreferrer">Esri, Maxar, Earthstar Geographics, GIS User Community</a>}
    <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">© OpenStreetMap</a>
  </>;

  return <div ref={host} className="wg-raster-map" data-basemap={basemap} tabIndex={0} role="region" aria-label={text(language, "Карта 2D. Стрелки перемещают карту, плюс и минус меняют масштаб.", "2D карта. Көрсеткілер картаны жылжытады, плюс пен минус масштабты өзгертеді.", "2D map. Arrow keys pan; plus and minus zoom.")} onKeyDown={keyboard} onPointerDown={pointerDown} onPointerMove={pointerMove} onPointerUp={pointerEnd} onPointerCancel={event => pointerEnd(event, true)} onLostPointerCapture={event => pointerEnd(event, true)}>
    <div ref={pane} className="wg-raster-pane" aria-hidden="true">
      {tiles.map(tile => <img className="wg-raster-tile" key={tile.key} ref={tile.key === centreRequest ? centreTile : undefined} src={tile.src} alt="" width={tileSize} height={tileSize} draggable={false} style={{ transform: `translate(${tile.x}px,${tile.y}px)` }} />)}
      {northwest && southeast && <canvas ref={canvas} className="wg-raster-heat" style={{ left: northwest.x - left, top: northwest.y - top, width: southeast.x - northwest.x, height: southeast.y - northwest.y, opacity: showDensity ? 1 : 0 }} />}
      <span className="wg-raster-marker" style={{ left: marker.x - left + Math.round((center.x - marker.x) / (tileSize * count)) * (tileSize * count), top: marker.y - top }} />
    </div>
    <div className="wg-raster-controls">
      <button type="button" onClick={() => zoom(1)} disabled={view.zoom === 18} aria-label={text(language, "Приблизить", "Үлкейту", "Zoom in")}><Plus size={20} aria-hidden="true" /></button>
      <button type="button" onClick={() => zoom(-1)} disabled={view.zoom === 10} aria-label={text(language, "Отдалить", "Кішірейту", "Zoom out")}><Minus size={20} aria-hidden="true" /></button>
      <button type="button" onClick={() => setView({ lat, lng, zoom: initialZoom })} aria-label={text(language, "Вернуться к метке", "Белгіге оралу", "Return to the marker")}><Crosshair size={19} aria-hidden="true" /></button>
    </div>
    <span className="wg-raster-zoom">{text(language, "Масштаб", "Масштаб", "Zoom")} {view.zoom}</span>
    {centreStatus !== "ready" && <div className="wg-density-status">
      <p role="status">{centreStatus === "failed"
        ? text(language, "Подложка недоступна", "Карта негізі қолжетімсіз", "Basemap unavailable")
        : text(language, "Загружаем карту…", "Карта жүктелуде…", "Loading map…")}</p>
      {centreStatus === "failed" && <button type="button" onClick={() => { setBasemap("imagery"); setAttempt(value => value + 1); }}>
        {text(language, "Повторить", "Қайталау", "Retry")}
      </button>}
    </div>}
    {footer(attribution)}
  </div>;
}
