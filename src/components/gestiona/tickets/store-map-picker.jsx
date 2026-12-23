import { useEffect, useRef, useState } from "react";
import { MapPin } from "lucide-react";
import { useI18n } from "../../../i18n/use-i18n";

const ZOOM = 16;
const TILE = 256;
const worldSize = TILE * 2 ** ZOOM;

function toWorld({ lat, lon }) {
  const latitude = (Math.max(-85.0511, Math.min(85.0511, lat)) * Math.PI) / 180;
  return {
    x: ((lon + 180) / 360) * worldSize,
    y: ((1 - Math.asinh(Math.tan(latitude)) / Math.PI) / 2) * worldSize,
  };
}

function fromWorld({ x, y }) {
  const wrappedX = ((x % worldSize) + worldSize) % worldSize;
  const clampedY = Math.max(0, Math.min(worldSize, y));
  return {
    lon: (wrappedX / worldSize) * 360 - 180,
    lat:
      (Math.atan(Math.sinh(Math.PI * (1 - (2 * clampedY) / worldSize))) * 180) /
      Math.PI,
  };
}

const arrows = {
  ArrowLeft: [-1, 0],
  ArrowRight: [1, 0],
  ArrowUp: [0, -1],
  ArrowDown: [0, 1],
};
const KEY_STEP = 24;

/** Needs a starting location; the pin always marks the centre. */
export default function StoreMapPicker({
  location,
  onChange = () => {},
  interactive = true,
}) {
  const { t } = useI18n();
  const [center, setCenter] = useState(() => location);
  const [size, setSize] = useState({ width: 560, height: 220 });
  const [dragged, setDragged] = useState(false);
  const mapRef = useRef(null);
  const pointerRef = useRef(null);
  const centerWorld = toWorld(center);

  useEffect(() => {
    const observer = new ResizeObserver(([entry]) =>
      setSize({
        width: entry.contentRect.width,
        height: entry.contentRect.height,
      }),
    );
    observer.observe(mapRef.current);
    return () => observer.disconnect();
  }, []);

  const tiles = [];
  {
    const firstX = Math.floor((centerWorld.x - size.width / 2) / TILE);
    const firstY = Math.floor((centerWorld.y - size.height / 2) / TILE);
    const lastX = Math.floor((centerWorld.x + size.width / 2) / TILE);
    const lastY = Math.floor((centerWorld.y + size.height / 2) / TILE);
    for (let x = firstX; x <= lastX; x += 1)
      for (let y = firstY; y <= lastY; y += 1) {
        const tileX = ((x % 2 ** ZOOM) + 2 ** ZOOM) % 2 ** ZOOM;
        tiles.push({
          key: `${x}:${y}`,
          src: `https://tile.openstreetmap.org/${ZOOM}/${tileX}/${y}.png`,
          left: x * TILE - centerWorld.x + size.width / 2,
          top: y * TILE - centerWorld.y + size.height / 2,
        });
      }
  }

  const pointerDown = (event) => {
    event.currentTarget.setPointerCapture(event.pointerId);
    pointerRef.current = {
      x: event.clientX,
      y: event.clientY,
      center: centerWorld,
      moved: false,
    };
    setDragged(false);
  };
  const pointerMove = (event) => {
    if (!pointerRef.current) return;
    const dx = event.clientX - pointerRef.current.x;
    const dy = event.clientY - pointerRef.current.y;
    if (Math.abs(dx) + Math.abs(dy) > 5) pointerRef.current.moved = true;
    if (pointerRef.current.moved) {
      setDragged(true);
      setCenter(
        fromWorld({
          x: pointerRef.current.center.x - dx,
          y: pointerRef.current.center.y - dy,
        }),
      );
    }
  };
  const pointerUp = (event) => {
    if (!pointerRef.current) return;
    const drag = pointerRef.current;
    if (drag.moved) onChange(center);
    else {
      const bounds = event.currentTarget.getBoundingClientRect();
      const picked = fromWorld({
        x: centerWorld.x + event.clientX - bounds.left - bounds.width / 2,
        y: centerWorld.y + event.clientY - bounds.top - bounds.height / 2,
      });
      setCenter(picked);
      onChange(picked);
    }
    pointerRef.current = null;
    window.setTimeout(() => setDragged(false), 0);
  };

  const nudge = (event) => {
    const arrow = arrows[event.key];
    if (!arrow) return;
    event.preventDefault();
    const moved = fromWorld({
      x: centerWorld.x + arrow[0] * KEY_STEP,
      y: centerWorld.y + arrow[1] * KEY_STEP,
    });
    setCenter(moved);
    onChange(moved);
  };

  return (
    <div className="overflow-hidden rounded-xl border">
      <div
        ref={mapRef}
        role={interactive ? "application" : "img"}
        aria-label={t(interactive ? "tickets.mapHelp" : "tickets.map")}
        tabIndex={interactive ? 0 : undefined}
        className={`relative h-56 w-full overflow-hidden bg-muted outline-none focus-visible:ring-3 focus-visible:ring-ring focus-visible:ring-inset ${interactive ? `touch-none ${dragged ? "cursor-grabbing" : "cursor-crosshair"}` : ""}`}
        onKeyDown={interactive ? nudge : undefined}
        onPointerDown={interactive ? pointerDown : undefined}
        onPointerMove={interactive ? pointerMove : undefined}
        onPointerUp={interactive ? pointerUp : undefined}
        onPointerCancel={() => {
          pointerRef.current = null;
        }}
      >
        {tiles.map((tile) => (
          <img
            key={tile.key}
            src={tile.src}
            width={TILE}
            height={TILE}
            alt=""
            draggable="false"
            referrerPolicy="strict-origin-when-cross-origin"
            className="pointer-events-none absolute max-w-none select-none"
            style={{ left: tile.left, top: tile.top }}
          />
        ))}
        <MapPin
          aria-hidden="true"
          className="pointer-events-none absolute top-1/2 left-1/2 z-10 size-9 -translate-x-1/2 -translate-y-full fill-white text-[#0f5c66]"
        />
      </div>
      <div className="grid gap-1 px-3 py-2 text-xs text-muted-foreground">
        {interactive && <p>{t("tickets.mapHelp")}</p>}
        <a
          className="w-fit underline underline-offset-2"
          href="https://www.openstreetmap.org/copyright"
          target="_blank"
          rel="noopener noreferrer"
        >
          © OpenStreetMap
        </a>
      </div>
    </div>
  );
}
