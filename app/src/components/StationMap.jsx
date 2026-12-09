import React, { useEffect, useMemo, useRef, useState } from 'react';
import L from 'leaflet';
import * as d3 from 'd3';
import { Maximize2, X } from 'lucide-react';
import { buildCurvedArc, escapeHtml } from '../utils/mapGeometry';

const LJUBLJANA_CENTER = [46.063, 14.516];
const LJUBLJANA_ZOOM = 12.25;

function getStationColors(rainfall) {
  if (rainfall === 'dry') return { fill: '#d97706', stroke: '#92400e' };
  if (rainfall === 'rainy') return { fill: '#2563eb', stroke: '#1e40af' };
  return { fill: '#0d9488', stroke: '#0f766e' };
}

function drawFlowArcs(flowLayer, visibleFlows, maxFlowTrips, hoveredDestIdx, onHoverDest) {
  const widthScale = d3.scaleSqrt().domain([1, maxFlowTrips]).range([1.8, 8.5]);

  // Draw smaller routes first so busier ones stay on top
  [...visibleFlows].reverse().forEach((flow) => {
    if (flow.origin.id === flow.dest.id) return;
    const isHighlighted = hoveredDestIdx === flow.destIdx;
    const { pts, arrowPos, angleDeg } = buildCurvedArc(flow.origin, flow.dest);
    const weight = widthScale(flow.trips);
    const color = isHighlighted ? '#e11d48' : '#4f46e5';
    const opacity =
      hoveredDestIdx !== null
        ? isHighlighted
          ? 0.95
          : 0.22
        : 0.38 + 0.45 * (flow.trips / maxFlowTrips);

    const line = L.polyline(pts, {
      pane: 'flowPane',
      color,
      weight: isHighlighted ? weight + 1.8 : weight,
      opacity,
      lineCap: 'round',
    });

    line.bindTooltip(
      `<div><strong>${escapeHtml(flow.origin.name)} &rarr; ${escapeHtml(flow.dest.name)}</strong><br/>` +
        `Trips: <strong>${flow.trips.toLocaleString()}</strong> (${flow.sharePct.toFixed(1)}% of departures)<br/>` +
        `Avg: ${flow.avgDurationMin.toFixed(1)} min &middot; ${flow.avgDistanceKm.toFixed(2)} km</div>`,
      { sticky: true, className: 'bike-tooltip' }
    );

    line.on('mouseover', () => onHoverDest(flow.destIdx));
    line.on('mouseout', () => onHoverDest(null));
    line.addTo(flowLayer);

    const arrowSize = Math.max(8, Math.min(13, weight + 4));
    const arrowIcon = L.divIcon({
      className: '',
      iconSize: [arrowSize, arrowSize],
      iconAnchor: [arrowSize / 2, arrowSize / 2],
      html: `<svg width="${arrowSize}" height="${arrowSize}" viewBox="0 0 12 12" style="transform: rotate(${angleDeg.toFixed(
        1
      )}deg); display: block; pointer-events: none; opacity: ${Math.min(1, opacity + 0.18).toFixed(
        2
      )};"><polygon points="2,1 11,6 2,11 4.5,6" fill="${color}" /></svg>`,
    });
    L.marker(arrowPos, {
      pane: 'flowPane',
      icon: arrowIcon,
      interactive: false,
    }).addTo(flowLayer);
  });
}

function drawStationMarkers({
  stationLayer,
  stationStats,
  maxDepartures,
  selectedStationIdx,
  destTripLookup,
  hoveredDestIdx,
  rainfall,
  onSelectStation,
  onHoverDest,
}) {
  const radiusScale = d3.scaleSqrt().domain([0, maxDepartures]).range([4.5, 19]);
  const { fill: baseFill, stroke: baseStroke } = getStationColors(rainfall);

  // Draw larger circles first so smaller nearby stations stay clickable
  const orderedStations = [...stationStats].sort((a, b) => b.departures - a.departures);

  orderedStations.forEach((st) => {
    const isSelected = st.idx === selectedStationIdx;
    const isDest = destTripLookup.has(st.idx);
    const isHoveredDest = hoveredDestIdx === st.idx;
    const hasTrips = st.departures > 0;

    let fillColor = hasTrips ? baseFill : '#cbd5e1';
    let color = hasTrips ? baseStroke : '#94a3b8';
    let fillOpacity = hasTrips ? 0.78 : 0.45;
    let weight = 1.4;

    if (selectedStationIdx !== null) {
      if (isSelected) {
        fillColor = '#e11d48';
        color = '#881337';
        fillOpacity = 0.94;
        weight = 2.6;
      } else if (isHoveredDest) {
        fillColor = '#e11d48';
        color = '#ffffff';
        fillOpacity = 0.95;
        weight = 2.4;
      } else if (isDest) {
        fillColor = '#4f46e5';
        color = '#ffffff';
        fillOpacity = 0.85;
        weight = 1.8;
      } else {
        fillOpacity = hasTrips ? 0.34 : 0.2;
        weight = 1;
      }
    }

    const baseRadius = hasTrips ? radiusScale(st.departures) : 3.6;
    const radius =
      selectedStationIdx !== null && !isSelected
        ? Math.max(4, baseRadius * 0.72)
        : baseRadius;

    const marker = L.circleMarker([st.lat, st.lon], {
      pane: isSelected ? 'selectedPane' : 'stationPane',
      radius: isSelected ? Math.max(baseRadius * 0.9, 9) : radius,
      fillColor,
      color,
      weight,
      fillOpacity,
    });

    const rainDeltaStr =
      st.rainChangePct !== null
        ? `${st.rainChangePct >= 0 ? '+' : ''}${st.rainChangePct.toFixed(0)}% in rain`
        : 'n/a in rain';
    const destLine = isDest
      ? `<br/><span style="color:#a5b4fc">Trips from selected: <strong>${destTripLookup.get(
          st.idx
        )}</strong></span>`
      : '';

    marker.bindTooltip(
      `<div><strong>#${st.rank} ${escapeHtml(st.name)}</strong><br/>` +
        `Departures: <strong>${st.departures.toLocaleString()}</strong> (${st.sharePct.toFixed(1)}%)<br/>` +
        `Arrivals: ${st.arrivals.toLocaleString()} &middot; ${rainDeltaStr}${destLine}</div>`,
      { direction: 'top', offset: [0, -6], className: 'bike-tooltip' }
    );

    marker.on('click', (ev) => {
      L.DomEvent.stopPropagation(ev);
      onSelectStation(isSelected ? null : st.idx);
    });

    if (isDest) {
      marker.on('mouseover', () => onHoverDest(st.idx));
      marker.on('mouseout', () => onHoverDest(null));
    }

    marker.addTo(stationLayer);
  });
}

export default function StationMap({
  stationStats,
  selectedStationIdx,
  selectedFlows,
  hoveredDestIdx,
  rainfall,
  onSelectStation,
  onHoverDest,
}) {
  const hostRef = useRef(null);
  const mapRef = useRef(null);
  const flowLayerRef = useRef(null);
  const stationLayerRef = useRef(null);
  const [topN, setTopN] = useState(10);

  const maxDepartures = useMemo(
    () => Math.max(1, d3.max(stationStats, (s) => s.departures) || 1),
    [stationStats]
  );

  const visibleFlows = useMemo(() => {
    if (selectedStationIdx === null) return [];
    return topN === 0 ? selectedFlows : selectedFlows.slice(0, topN);
  }, [selectedStationIdx, selectedFlows, topN]);

  const maxFlowTrips = useMemo(
    () => Math.max(1, d3.max(visibleFlows, (f) => f.trips) || 1),
    [visibleFlows]
  );

  const selectedStation =
    selectedStationIdx !== null ? stationStats[selectedStationIdx] : null;

  // Initialize Leaflet map 
  useEffect(() => {
    if (!hostRef.current || mapRef.current) return;

    const map = L.map(hostRef.current, {
      center: LJUBLJANA_CENTER,
      zoom: LJUBLJANA_ZOOM,
      zoomSnap: 0.25,
      minZoom: 11,
      maxZoom: 17,
      zoomControl: true,
    });

    L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '&copy; OpenStreetMap contributors',
      maxZoom: 19,
    }).addTo(map);

    map.createPane('stationPane');
    map.getPane('stationPane').style.zIndex = 440;

    map.createPane('flowPane');
    map.getPane('flowPane').style.zIndex = 460;

    map.createPane('selectedPane');
    map.getPane('selectedPane').style.zIndex = 480;

    stationLayerRef.current = L.layerGroup().addTo(map);
    flowLayerRef.current = L.layerGroup().addTo(map);

    map.on('click', () => onSelectStation(null));
    mapRef.current = map;

    const ro = new ResizeObserver(() => map.invalidateSize());
    ro.observe(hostRef.current);

    return () => {
      ro.disconnect();
      map.remove();
      mapRef.current = null;
    };
  }, []);

  // Re-draw station markers and destination flows when filters change
  useEffect(() => {
    const flowLayer = flowLayerRef.current;
    const stationLayer = stationLayerRef.current;
    if (!mapRef.current || !flowLayer || !stationLayer) return;

    flowLayer.clearLayers();
    stationLayer.clearLayers();

    const destTripLookup = new Map(visibleFlows.map((f) => [f.destIdx, f.trips]));

    if (selectedStationIdx !== null && visibleFlows.length > 0) {
      drawFlowArcs(flowLayer, visibleFlows, maxFlowTrips, hoveredDestIdx, onHoverDest);
    }

    drawStationMarkers({
      stationLayer,
      stationStats,
      maxDepartures,
      selectedStationIdx,
      destTripLookup,
      hoveredDestIdx,
      rainfall,
      onSelectStation,
      onHoverDest,
    });
  }, [
    stationStats,
    selectedStationIdx,
    visibleFlows,
    hoveredDestIdx,
    maxDepartures,
    maxFlowTrips,
    rainfall,
    onSelectStation,
    onHoverDest,
  ]);

  const handleResetView = () => {
    mapRef.current?.setView(LJUBLJANA_CENTER, LJUBLJANA_ZOOM, { animate: true });
  };

  const legendVals = useMemo(() => {
    if (maxDepartures <= 1) return [1];
    if (maxDepartures <= 5) return [1, maxDepartures];
    return [
      ...new Set([
        Math.max(1, Math.round(maxDepartures / 12)),
        Math.round(maxDepartures / 3),
        maxDepartures,
      ]),
    ];
  }, [maxDepartures]);

  const legendScale = useMemo(
    () => d3.scaleSqrt().domain([0, maxDepartures]).range([4.5, 19]),
    [maxDepartures]
  );

  const markerLegendColor = getStationColors(rainfall).fill;

  return (
    <section
      className="relative flex min-h-[380px] flex-col overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm lg:min-h-0"
      aria-label="Ljubljana station map"
    >
      <div className="flex shrink-0 items-center justify-between gap-2 border-b border-slate-200 bg-slate-50/50 px-3 py-2">
        <div className="min-w-0">
          <h2 className="text-[13px] font-bold text-slate-900">
            Station Activity &amp; Destination Flows
          </h2>
          <p className="truncate text-[11px] text-slate-500">
            {selectedStation
              ? `Top destinations from ${selectedStation.name}`
              : 'Marker size shows departures. Click a station to see its destinations.'}
          </p>
        </div>

        <div className="flex shrink-0 items-center gap-1.5">
          {selectedStation && (
            <>
              <div
                className="inline-flex gap-0.5 rounded-lg border border-slate-200 bg-slate-50 p-0.5"
                role="group"
                aria-label="Destination count"
              >
                {[
                  [5, 'Top 5'],
                  [10, 'Top 10'],
                  [0, 'All'],
                ].map(([val, label]) => (
                  <button
                    key={val}
                    type="button"
                    className={`rounded-md px-2 py-0.5 text-[11px] font-medium transition ${
                      topN === val
                        ? 'bg-white font-semibold text-slate-900 shadow-sm'
                        : 'text-slate-600 hover:bg-slate-200/50 hover:text-slate-900'
                    }`}
                    onClick={() => setTopN(val)}
                  >
                    {label}
                  </button>
                ))}
              </div>
              <span className="inline-flex items-center gap-1.5 rounded-full border border-rose-300 bg-rose-100 px-2.5 py-0.5 text-[11.5px] font-semibold text-rose-800">
                {selectedStation.name}
                <button
                  type="button"
                  aria-label="Clear selected station"
                  className="grid place-items-center text-rose-800 hover:text-rose-950"
                  onClick={() => onSelectStation(null)}
                >
                  <X size={13} />
                </button>
              </span>
            </>
          )}
          <button
            type="button"
            className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-white px-2 py-1 text-[11px] font-medium text-slate-600 hover:bg-slate-100 hover:text-slate-900"
            title="Reset Ljubljana map view"
            onClick={handleResetView}
          >
            <Maximize2 size={12} />
            Fit
          </button>
        </div>
      </div>

      <div className="relative min-h-[340px] w-full flex-1 lg:min-h-0">
        <div ref={hostRef} className="z-[1] h-full w-full" />

        <div className="pointer-events-none absolute bottom-3 left-3 z-[500] rounded-lg border border-slate-200 bg-white/95 px-2.5 py-2 text-[10.5px] text-slate-600 shadow-md">
          <div className="mb-1.5 font-bold text-slate-900">
            Departures ({rainfall === 'all' ? 'All hours' : rainfall === 'dry' ? 'Dry' : 'Rainy'})
          </div>
          <div className="flex items-end gap-2.5">
            {legendVals.map((val) => {
              const r = legendScale(val);
              const d = Math.round(r * 2);
              return (
                <div key={val} className="flex flex-col items-center gap-1">
                  <svg width={d + 4} height={d + 4}>
                    <circle
                      cx={r + 2}
                      cy={r + 2}
                      r={r}
                      fill={markerLegendColor}
                      fillOpacity={0.72}
                      stroke="#0f172a"
                      strokeOpacity={0.35}
                      strokeWidth={1.2}
                    />
                  </svg>
                  <span>{val.toLocaleString()}</span>
                </div>
              );
            })}
          </div>

          {selectedStation && visibleFlows.length > 0 && (
            <div className="mt-2 flex flex-col gap-1 border-t border-slate-200 pt-1.5">
              <div className="font-bold text-slate-900">Destination Flow Width</div>
              <div className="flex items-center gap-1.5">
                <svg width={32} height={10}>
                  <line x1={2} y1={5} x2={30} y2={5} stroke="#4f46e5" strokeWidth={2} strokeLinecap="round" />
                </svg>
                <span>1 trip</span>
              </div>
              <div className="flex items-center gap-1.5">
                <svg width={32} height={12}>
                  <line x1={2} y1={6} x2={30} y2={6} stroke="#4f46e5" strokeWidth={7} strokeLinecap="round" />
                </svg>
                <span>{maxFlowTrips.toLocaleString()} trips</span>
              </div>
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
