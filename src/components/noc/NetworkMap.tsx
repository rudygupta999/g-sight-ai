import { CircleMarker, MapContainer, Popup, TileLayer, Tooltip } from "react-leaflet";
import type { Cell } from "@/lib/simulator";

const COLOR = {
  healthy: "oklch(0.78 0.17 157)",
  warning: "oklch(0.83 0.16 85)",
  critical: "oklch(0.68 0.2 22)",
} as const;

export default function NetworkMap({
  cells,
  onSelect,
}: {
  cells: Cell[];
  onSelect?: (id: string) => void;
}) {
  const center: [number, number] = cells.length
    ? [
        cells.reduce((a, c) => a + c.lat, 0) / cells.length,
        cells.reduce((a, c) => a + c.lon, 0) / cells.length,
      ]
    : [12.9716, 77.5946];

  return (
    <MapContainer center={center} zoom={12} scrollWheelZoom className="h-full w-full rounded-lg">
      <TileLayer
        attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
        url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
      />
      {cells.map((c) => (
        <CircleMarker
          key={c.id}
          center={[c.lat, c.lon]}
          radius={10}
          pathOptions={{
            color: COLOR[c.health],
            fillColor: COLOR[c.health],
            fillOpacity: 0.45,
            weight: 2,
          }}
          eventHandlers={{ click: () => onSelect?.(c.id) }}
        >
          <Tooltip direction="top">{`${c.id} · ${c.health}`}</Tooltip>
          <Popup>
            <div style={{ fontSize: 12, lineHeight: 1.5 }}>
              <strong>{c.id}</strong>
              <br />
              {c.site} · {c.band}
              <br />
              SINR {c.sinr} dB · RSRP {c.rsrp} dBm
              <br />
              {c.throughput} Mbps · {c.latency} ms · PRB {c.utilization}%
            </div>
          </Popup>
        </CircleMarker>
      ))}
    </MapContainer>
  );
}
