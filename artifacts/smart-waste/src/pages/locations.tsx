import { useEffect, useState, useMemo } from "react";
import { MapContainer, TileLayer, Marker, Popup, Circle, useMap } from "react-leaflet";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import { useGetBins, getGetBinsQueryKey } from "@workspace/api-client-react";
import type { GetBinsResponseItem } from "@workspace/api-client-react";

// Fix default icon path issue with bundlers
delete (L.Icon.Default.prototype as any)._getIconUrl;
L.Icon.Default.mergeOptions({
  iconRetinaUrl: "https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/images/marker-icon-2x.png",
  iconUrl: "https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/images/marker-icon.png",
  shadowUrl: "https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/images/marker-shadow.png",
});

function getBinColor(fillLevel: number) {
  if (fillLevel >= 90) return "#EF4444";
  if (fillLevel >= 60) return "#F59E0B";
  return "#22C55E";
}

function createBinIcon(fillLevel: number, selected = false) {
  const color = getBinColor(fillLevel);
  const size = selected ? 44 : 36;
  const fontSize = selected ? 11 : 9;
  const borderWidth = selected ? 3 : 2;
  const svg = `
    <svg width="${size}" height="${size}" viewBox="0 0 ${size} ${size}" xmlns="http://www.w3.org/2000/svg">
      <circle cx="${size/2}" cy="${size/2}" r="${size/2 - borderWidth}" fill="${color}" stroke="white" stroke-width="${borderWidth}"/>
      <text x="${size/2}" y="${size/2 + fontSize/2}" text-anchor="middle" fill="white" font-size="${fontSize}" font-weight="bold" font-family="sans-serif">${fillLevel}%</text>
    </svg>
  `;
  return L.divIcon({
    html: svg,
    className: "",
    iconSize: [size, size],
    iconAnchor: [size/2, size/2],
    popupAnchor: [0, -size/2],
  });
}

function FitBounds({ bins }: { bins: GetBinsResponseItem[] }) {
  const map = useMap();
  useEffect(() => {
    if (bins.length > 0) {
      const bounds = L.latLngBounds(bins.map((b) => [b.lat, b.lng]));
      map.fitBounds(bounds, { padding: [40, 40] });
    }
  }, [bins, map]);
  return null;
}

function haversineDistance(lat1: number, lng1: number, lat2: number, lng2: number) {
  const R = 6371;
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLng = ((lng2 - lng1) * Math.PI) / 180;
  const a = Math.sin(dLat / 2) ** 2 + Math.cos((lat1 * Math.PI) / 180) * Math.cos((lat2 * Math.PI) / 180) * Math.sin(dLng / 2) ** 2;
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

export default function LocationsPage() {
  const { data: bins = [], isLoading } = useGetBins(undefined, { query: { queryKey: getGetBinsQueryKey() } });
  const [userPos, setUserPos] = useState<{ lat: number; lng: number; accuracy: number } | null>(null);
  const [selectedBinId, setSelectedBinId] = useState<number | null>(null);

  useEffect(() => {
    if (navigator.geolocation) {
      const id = navigator.geolocation.watchPosition(
        (pos) => setUserPos({ lat: pos.coords.latitude, lng: pos.coords.longitude, accuracy: pos.coords.accuracy }),
        () => {},
        { enableHighAccuracy: true }
      );
      return () => navigator.geolocation.clearWatch(id);
    }
  }, []);

  const sortedBins = useMemo(() => {
    if (!userPos) return bins;
    return [...bins].sort((a, b) => {
      const da = haversineDistance(userPos.lat, userPos.lng, a.lat, a.lng);
      const db = haversineDistance(userPos.lat, userPos.lng, b.lat, b.lng);
      return da - db;
    });
  }, [bins, userPos]);

  if (isLoading) {
    return (
      <div className="p-6">
        <div className="h-96 bg-muted rounded-xl animate-pulse" />
      </div>
    );
  }

  const center: [number, number] = bins.length > 0
    ? [bins.reduce((s, b) => s + b.lat, 0) / bins.length, bins.reduce((s, b) => s + b.lng, 0) / bins.length]
    : [12.9, 79.5];

  return (
    <div className="flex h-[calc(100vh-0px)] overflow-hidden">
      {/* Map */}
      <div className="flex-1 relative">
        <div className="absolute top-3 left-3 z-[1000] bg-card border border-border rounded-lg px-3 py-1.5 shadow">
          <h1 className="text-sm font-semibold text-foreground">Bin Locations</h1>
        </div>
        <MapContainer center={center} zoom={11} style={{ height: "100%", width: "100%" }} zoomControl={true}>
          <TileLayer
            attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
            url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
          />
          <FitBounds bins={bins} />

          {/* User location */}
          {userPos && (
            <>
              <Circle
                center={[userPos.lat, userPos.lng]}
                radius={userPos.accuracy}
                pathOptions={{ color: "#3B82F6", fillColor: "#3B82F6", fillOpacity: 0.1, weight: 1 }}
              />
              <Marker
                position={[userPos.lat, userPos.lng]}
                icon={L.divIcon({
                  html: `<div style="width:14px;height:14px;border-radius:50%;background:#3B82F6;border:3px solid white;box-shadow:0 0 0 2px #3B82F6"></div>`,
                  className: "",
                  iconSize: [14, 14],
                  iconAnchor: [7, 7],
                })}
              />
            </>
          )}

          {/* Bin markers */}
          {bins.map((bin) => (
            <Marker
              key={bin.id}
              position={[bin.lat, bin.lng]}
              icon={createBinIcon(bin.fillLevel, selectedBinId === bin.id)}
              eventHandlers={{ click: () => setSelectedBinId(bin.id) }}
            >
              <Popup>
                <div className="text-xs min-w-[160px]">
                  <p className="font-semibold text-sm mb-1">{bin.name}</p>
                  <p className="text-gray-600 mb-1">{bin.address}</p>
                  <div className="flex items-center gap-1 mb-1">
                    <span>Fill:</span>
                    <div className="flex-1 h-1.5 bg-gray-200 rounded-full overflow-hidden">
                      <div className="h-full rounded-full" style={{ width: `${bin.fillLevel}%`, backgroundColor: getBinColor(bin.fillLevel) }} />
                    </div>
                    <span className="font-medium">{bin.fillLevel}%</span>
                  </div>
                  <p>Status: <span className="font-medium capitalize">{bin.status}</span></p>
                </div>
              </Popup>
            </Marker>
          ))}
        </MapContainer>
      </div>

      {/* Sidebar list */}
      <div className="w-72 flex-shrink-0 border-l border-border bg-card overflow-y-auto">
        <div className="p-4 border-b border-border">
          <h2 className="text-sm font-semibold text-foreground">Bins by Distance</h2>
          {!userPos && <p className="text-xs text-muted-foreground mt-0.5">Enable location for distance sorting</p>}
        </div>
        <div className="divide-y divide-border">
          {sortedBins.map((bin) => {
            const dist = userPos ? haversineDistance(userPos.lat, userPos.lng, bin.lat, bin.lng) : null;
            return (
              <button
                key={bin.id}
                onClick={() => setSelectedBinId(bin.id === selectedBinId ? null : bin.id)}
                className={`w-full text-left p-3 hover:bg-muted/40 transition-colors ${selectedBinId === bin.id ? "bg-primary/5" : ""}`}
              >
                <div className="flex items-center gap-2 mb-1">
                  <div className="w-3 h-3 rounded-full flex-shrink-0" style={{ backgroundColor: getBinColor(bin.fillLevel) }} />
                  <span className="text-xs font-medium text-foreground truncate">{bin.name}</span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-xs text-muted-foreground truncate">{bin.address}</span>
                  <span className="text-xs font-semibold ml-1 flex-shrink-0" style={{ color: getBinColor(bin.fillLevel) }}>{bin.fillLevel}%</span>
                </div>
                {dist !== null && (
                  <p className="text-xs text-muted-foreground mt-0.5">{dist < 1 ? `${Math.round(dist * 1000)}m` : `${dist.toFixed(1)}km`} away</p>
                )}
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
