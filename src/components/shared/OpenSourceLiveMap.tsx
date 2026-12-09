"use client";

import { useEffect, useMemo, useRef, useState } from "react";

interface OpenSourceLiveMapProps {
  pickupLat: number;
  pickupLng: number;
  dropoffLat: number;
  dropoffLng: number;
  riderLat: number;
  riderLng: number;
  riderHeading?: number;
  storeName: string;
  customerName: string;
  height?: number;
}

export function OpenSourceLiveMap({
  pickupLat,
  pickupLng,
  dropoffLat,
  dropoffLng,
  riderLat,
  riderLng,
  riderHeading = 0,
  storeName,
  customerName,
  height = 360,
}: OpenSourceLiveMapProps) {
  const iframeRef = useRef<HTMLIFrameElement>(null);
  const [layer, setLayer] = useState<"street" | "dark" | "satellite">("street");
  const [ready, setReady] = useState(false);

  const srcDoc = useMemo(() => {
    const safeStore = storeName.replace(/['"<>&]/g, "");
    const safeCust = customerName.replace(/['"<>&]/g, "");
    return `<!DOCTYPE html>
<html>
<head>
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <link rel="stylesheet" href="https://unpkg.com/leaflet@1.9.4/dist/leaflet.css" />
  <script src="https://unpkg.com/leaflet@1.9.4/dist/leaflet.js"></script>
  <style>
    html, body, #map { margin: 0; padding: 0; height: 100%; width: 100%; background: #0f172a; }
    .rider-pin {
      width: 32px; height: 32px; border-radius: 50%;
      background: #16A34A; border: 3px solid #fff;
      box-shadow: 0 0 0 8px rgba(22,163,74,0.28), 0 4px 12px rgba(0,0,0,0.35);
      display: flex; align-items: center; justify-content: center;
      transition: transform 0.35s ease;
    }
    .rider-arrow {
      width: 0; height: 0;
      border-left: 5px solid transparent;
      border-right: 5px solid transparent;
      border-bottom: 11px solid #fff;
      transform: translateY(-1px);
    }
    .stop-pin {
      width: 26px; height: 26px; border-radius: 8px;
      border: 2px solid #fff;
      box-shadow: 0 4px 10px rgba(0,0,0,0.3);
      display: flex; align-items: center; justify-content: center;
      font-size: 12px; font-weight: 800; color: #fff;
      font-family: system-ui, sans-serif;
    }
  </style>
</head>
<body>
  <div id="map"></div>
  <script>
    var map = L.map('map', { zoomControl: true }).setView([${riderLat}, ${riderLng}], 14);
    var layers = {
      street: L.tileLayer('https://server.arcgisonline.com/ArcGIS/rest/services/World_Street_Map/MapServer/tile/{z}/{y}/{x}', { maxZoom: 19 }),
      dark: L.layerGroup([
        L.tileLayer('https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Dark_Gray_Base/MapServer/tile/{z}/{y}/{x}', { maxZoom: 16 }),
        L.tileLayer('https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Dark_Gray_Reference/MapServer/tile/{z}/{y}/{x}', { maxZoom: 16 })
      ]),
      satellite: L.tileLayer('https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}', { maxZoom: 19 })
    };
    var currentLayer = layers.street.addTo(map);

    var pickupMarker = L.marker([${pickupLat}, ${pickupLng}], {
      icon: L.divIcon({ className: '', html: '<div class="stop-pin" style="background:#F59E0B;">S</div>', iconSize: [26,26], iconAnchor: [13,13] })
    }).addTo(map).bindPopup('<b>Pickup:</b> ${safeStore}');

    var dropoffMarker = L.marker([${dropoffLat}, ${dropoffLng}], {
      icon: L.divIcon({ className: '', html: '<div class="stop-pin" style="background:#14532D;">C</div>', iconSize: [26,26], iconAnchor: [13,13] })
    }).addTo(map).bindPopup('<b>Dropoff:</b> ${safeCust}');

    var riderMarker = L.marker([${riderLat}, ${riderLng}], {
      icon: L.divIcon({ className: '', html: '<div id="rPin" class="rider-pin"><div class="rider-arrow"></div></div>', iconSize: [32,32], iconAnchor: [16,16] }),
      zIndexOffset: 1000
    }).addTo(map);

    var routeLine = null;
    function drawOsrm(fromLat, fromLng, toLat, toLng) {
      fetch('https://router.project-osrm.org/route/v1/driving/' + fromLng + ',' + fromLat + ';' + toLng + ',' + toLat + '?overview=full&geometries=geojson')
        .then(function(r){ return r.json(); })
        .then(function(d){
          if (d && d.routes && d.routes[0]) {
            var coords = d.routes[0].geometry.coordinates.map(function(c){ return [c[1], c[0]]; });
            if (routeLine) map.removeLayer(routeLine);
            routeLine = L.polyline(coords, { color: '#16A34A', weight: 4.5 }).addTo(map);
          }
        }).catch(function(){});
    }

    drawOsrm(${riderLat}, ${riderLng}, ${dropoffLat}, ${dropoffLng});
    var group = L.featureGroup([pickupMarker, dropoffMarker, riderMarker]);
    map.fitBounds(group.getBounds(), { padding: [42, 42] });

    window.addEventListener('message', function(ev) {
      var msg = ev.data || {};
      if (msg.type === 'move') {
        riderMarker.setLatLng([msg.lat, msg.lng]);
        var el = document.getElementById('rPin');
        if (el) el.style.transform = 'rotate(' + (msg.heading || 0) + 'deg)';
        map.panTo([msg.lat, msg.lng], { animate: true });
      } else if (msg.type === 'layer' && layers[msg.layer]) {
        map.removeLayer(currentLayer);
        currentLayer = layers[msg.layer].addTo(map);
      } else if (msg.type === 'fit') {
        map.fitBounds(L.featureGroup([pickupMarker, dropoffMarker, riderMarker]).getBounds(), { padding: [42, 42] });
      }
    });
  </script>
</body>
</html>`;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pickupLat, pickupLng, dropoffLat, dropoffLng, storeName, customerName]);

  useEffect(() => {
    if (!ready) return;
    iframeRef.current?.contentWindow?.postMessage(
      { type: "move", lat: riderLat, lng: riderLng, heading: riderHeading },
      "*"
    );
  }, [ready, riderLat, riderLng, riderHeading]);

  const switchLayer = (next: "street" | "dark" | "satellite") => {
    setLayer(next);
    iframeRef.current?.contentWindow?.postMessage({ type: "layer", layer: next }, "*");
  };

  return (
    <div className="relative w-full rounded-3xl overflow-hidden border border-slate-200 shadow-lg bg-slate-900">
      <iframe
        ref={iframeRef}
        title="Live Rider GPS Map"
        srcDoc={srcDoc}
        style={{ width: "100%", height }}
        className="border-0 block"
        onLoad={() => setReady(true)}
      />

      {/* Layer & Fit Controls */}
      <div className="absolute top-3 right-3 flex items-center gap-1.5 bg-slate-950/85 backdrop-blur-md p-1 rounded-xl border border-white/10 text-[11px] font-bold">
        {(["street", "dark", "satellite"] as const).map((l) => (
          <button
            key={l}
            type="button"
            onClick={() => switchLayer(l)}
            className={`px-2.5 py-1 rounded-lg capitalize transition-colors ${
              layer === l ? "bg-emerald-600 text-white" : "text-slate-300 hover:text-white"
            }`}
          >
            {l}
          </button>
        ))}
        <button
          type="button"
          onClick={() => iframeRef.current?.contentWindow?.postMessage({ type: "fit" }, "*")}
          className="px-2.5 py-1 rounded-lg bg-white/10 text-amber-300 hover:bg-white/20"
        >
          Fit Route
        </button>
      </div>
    </div>
  );
}
