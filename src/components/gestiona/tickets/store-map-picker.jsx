import { useEffect, useRef, useState } from "react";
import { MapPin } from "lucide-react";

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

export default function StoreMapPicker({
  location,
  onChange = () => {},
  interactive = true,
}) {
  const [center, setCenter] = useState(() => location);
  const [size, setSize] = useState({ width: 560, height: 220 });
  const [dragged, setDragged] = useState(false);
  const mapRef = useRef(null);
  const pointerRef = useRef(null);
  const centerWorld = center ? toWorld(center) : null;

  useEffect(() => {
    if (!mapRef.current) return undefined;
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
  if (centerWorld) {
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
    if (!centerWorld) return;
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
    if (!pointerRef.current || !centerWorld) return;
    const drag = pointerRef.current;
    if (!drag.moved) {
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

  return (
    <div className="overflow-hidden rounded-xl border">
      {center ? (
        <div
          ref={mapRef}
          className={`relative h-56 w-full overflow-hidden bg-muted ${interactive ? (dragged ? "cursor-grabbing" : "cursor-crosshair") : "cursor-default"}`}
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
              alt=""
              draggable="false"
              referrerPolicy="strict-origin-when-cross-origin"
              className="pointer-events-none absolute max-w-none select-none"
              style={{
                left: tile.left,
                top: tile.top,
                width: TILE,
                height: TILE,
              }}
            />
          ))}
          <span className="pointer-events-none absolute left-1/2 top-1/2 z-10 -translate-x-1/2 -translate-y-full text-primary drop-shadow">
            <MapPin className="size-9 fill-primary/20" />
          </span>
          {interactive && (
            <span className="pointer-events-none absolute left-2 top-2 z-10 rounded-md bg-background/90 px-2 py-1 text-xs shadow">
              Arrastra el mapa y toca para fijar la tienda
            </span>
          )}
        </div>
      ) : (
        <div className="flex h-32 items-center justify-center bg-muted/30 px-6 text-center text-sm text-muted-foreground">
          Pulsa «Mi ubicación» para centrar el mapa. Después puedes moverlo
          hasta la tienda.
        </div>
      )}
      <div className="flex items-center justify-between gap-2 bg-muted/40 px-3 py-2 text-xs text-muted-foreground">
        <span>© OpenStreetMap contributors</span>
        {location && (
          <span>
            {location.lat.toFixed(5)}, {location.lon.toFixed(5)}
          </span>
        )}
      </div>
    </div>
  );
}
