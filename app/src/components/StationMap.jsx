import { useEffect, useMemo, useRef, useState } from 'react';
import L from 'leaflet';
import { max, scaleSqrt } from 'd3';
import { formatHourRange, formatSignedPct } from '../utils/aggregations';
import { buildCurvedArc, escapeHtml } from '../utils/mapGeometry';

const LJUBLJANA_CENTER = [46.063, 14.516];
const LJUBLJANA_ZOOM = 12.25;
const STATION_RADIUS_RANGE = [4.5, 19];
const CITY_FLOW_LIMIT = 15;

function getStationColors(precipMode) {
  if (precipMode === 'dry') return { fill: '#d97706', stroke: '#92400e' };
  if (precipMode === 'wet') return { fill: '#2563eb', stroke: '#1e40af' };
  return { fill: '#0d9488', stroke: '#0f766e' };
}

function getNetFlowColors(netFlow) {
  if (netFlow > 0) return { fill: '#2563eb', stroke: '#1e3a8a' };
  if (netFlow < 0) return { fill: '#e11d48', stroke: '#881337' };
  return { fill: '#94a3b8', stroke: '#64748b' };
}

function createArrowMarker(arrowPos, angleDeg, arrowSize, color, opacity, pane = 'flowPane') {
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
  return L.marker(arrowPos, {
    pane,
    icon: arrowIcon,
    interactive: false,
  });
}

function setArrowStyle(arrowMarker, color, opacity) {
  const el = arrowMarker.getElement();
  if (!el) return;
  const svg = el.querySelector('svg');
  const poly = el.querySelector('polygon');
  if (svg) svg.style.opacity = Math.min(1, opacity + 0.18).toFixed(2);
  if (poly) poly.setAttribute('fill', color);
}

function drawFlowArcs({
  flowLayer,
  flows,
  maxFlowTrips,
  isCityMode,
  onHoverDest,
  onSelectDest,
  onSelectRoute,
}) {
  const widthScale = scaleSqrt()
    .domain([1, maxFlowTrips])
    .range([1.8, isCityMode ? 7.5 : 8.5]);
  const items = [];

  const applyCityFocus = (activeKey) => {
    items.forEach(({ key, line, arrowMarker, baseWeight, baseOpacity }) => {
      const isActive = activeKey === key;
      const color = isActive ? '#e11d48' : '#4f46e5';
      const opacity = activeKey ? (isActive ? 0.95 : 0.2) : baseOpacity;
      line.setStyle({ color, weight: isActive ? baseWeight + 1.8 : baseWeight, opacity });
      if (!isActive) line.closeTooltip();
      setArrowStyle(arrowMarker, color, opacity);
    });
  };

  [...flows].reverse().forEach((flow) => {
    if (flow.origin.id === flow.dest.id) return;
    const { pts, arrowPos, angleDeg } = buildCurvedArc(flow.origin, flow.dest);
    const baseWeight = widthScale(flow.trips);
    const baseOpacity = (isCityMode ? 0.36 : 0.4) + 0.45 * (flow.trips / maxFlowTrips);

    const line = L.polyline(pts, {
      pane: 'flowPane',
      color: '#4f46e5',
      weight: baseWeight,
      opacity: baseOpacity,
      lineCap: 'round',
    });

    const tripDetail = isCityMode
      ? `(reverse: ${flow.reverseTrips.toLocaleString()})`
      : `(${flow.sharePct.toFixed(1)}% of departures)`;

    line.bindTooltip(
      `<div><strong>${escapeHtml(flow.origin.name)} &rarr; ${escapeHtml(flow.dest.name)}</strong><br/>` +
        `Trips: <strong>${flow.trips.toLocaleString()}</strong> ${tripDetail}<br/>` +
        `Avg: ${flow.avgDurationMin.toFixed(1)} min &middot; ${flow.avgDistanceKm.toFixed(2)} km</div>`,
      { sticky: true, className: 'bike-tooltip' }
    );

    if (isCityMode) {
      line.on('mouseover', () => applyCityFocus(flow.key));
      line.on('mouseout', () => applyCityFocus(null));
      line.on('click', (ev) => {
        L.DomEvent.stopPropagation(ev);
        onSelectRoute(flow.originIdx, flow.destIdx);
      });
    } else {
      line.on('mouseover', () => onHoverDest(flow.destIdx));
      line.on('mouseout', () => onHoverDest((cur) => (cur === flow.destIdx ? null : cur)));
      line.on('click', (ev) => {
        L.DomEvent.stopPropagation(ev);
        onSelectDest(flow.destIdx);
      });
    }
    line.addTo(flowLayer);

    const arrowSize = Math.max(11, Math.min(isCityMode ? 15 : 16, baseWeight + 6));
    const arrowMarker = createArrowMarker(arrowPos, angleDeg, arrowSize, '#4f46e5', baseOpacity).addTo(
      flowLayer
    );

    items.push({ key: flow.key, destIdx: flow.destIdx, line, arrowMarker, baseWeight, baseOpacity });
  });

  return isCityMode ? [] : items;
}

function drawStationMarkers({
  stationLayer,
  rankedStations,
  radiusScale,
  isNetMode,
  selectedStationIdx,
  destTripLookup,
  precipMode,
  onSelectStation,
  onHoverDest,
}) {
  const { fill: baseFill, stroke: baseStroke } = getStationColors(precipMode);
  const destMarkers = [];
  const drawOrder = isNetMode
    ? [...rankedStations].sort((a, b) => Math.abs(b.netFlow) - Math.abs(a.netFlow))
    : rankedStations;

  drawOrder.forEach((st) => {
    const isSelected = st.idx === selectedStationIdx;
    const isDest = destTripLookup.has(st.idx);
    const hasTrips = isNetMode ? st.departures + st.arrivals > 0 : st.departures > 0;

    const palette = isNetMode ? getNetFlowColors(st.netFlow) : { fill: baseFill, stroke: baseStroke };
    let fillColor = hasTrips ? palette.fill : '#cbd5e1';
    let color = hasTrips ? palette.stroke : '#94a3b8';
    let fillOpacity = hasTrips ? 0.8 : 0.45;
    let weight = 1.3;

    if (selectedStationIdx !== null) {
      if (isSelected) {
        fillColor = '#e11d48';
        color = '#881337';
        fillOpacity = 0.94;
        weight = 2.5;
      } else if (isDest) {
        fillColor = '#4f46e5';
        color = '#ffffff';
        fillOpacity = 0.86;
        weight = 1.7;
      } else {
        fillOpacity = hasTrips ? 0.34 : 0.2;
        weight = 1;
      }
    }

    const baseRadius = hasTrips
      ? radiusScale(isNetMode ? Math.abs(st.netFlow) : st.departures)
      : 3.6;
    const radius =
      selectedStationIdx !== null && !isSelected
        ? Math.max(4, baseRadius * 0.72)
        : baseRadius;

    const baseStyle = { fillColor, color, weight, fillOpacity };
    const marker = L.circleMarker([st.lat, st.lon], {
      pane: isSelected ? 'selectedPane' : 'stationPane',
      radius: isSelected ? Math.max(baseRadius * 0.9, 9) : radius,
      ...baseStyle,
    });

    const wetPct = formatSignedPct(st.wetChangePct);
    const wetDeltaStr = wetPct ? `${wetPct} in wet hrs` : 'n/a in wet hrs';
    const netSign = st.netFlow > 0 ? '+' : '';
    const netColor = st.netFlow > 0 ? '#2563eb' : st.netFlow < 0 ? '#e11d48' : '#475569';
    const netLabel = st.netFlow > 0 ? 'sink' : st.netFlow < 0 ? 'source' : 'even';
    const destLine = isDest
      ? `<br/><span style="color:#4f46e5">Trips from selected: <strong>${destTripLookup.get(
          st.idx
        )}</strong></span>`
      : '';

    marker.bindTooltip(
      `<div><strong>#${st.rank} ${escapeHtml(st.name)}</strong><br/>` +
        `Departures: <strong>${st.departures.toLocaleString()}</strong> (${st.sharePct.toFixed(1)}%) &middot; Arrivals: <strong>${st.arrivals.toLocaleString()}</strong><br/>` +
        `Net: <strong style="color:${netColor}">${netSign}${st.netFlow.toLocaleString()}</strong> (${netLabel}) &middot; ${wetDeltaStr}${destLine}</div>`,
      { direction: 'top', offset: [0, -6], className: 'bike-tooltip' }
    );

    marker.on('click', (ev) => {
      L.DomEvent.stopPropagation(ev);
      onSelectStation(isSelected ? null : st.idx);
    });

    if (isDest && !isSelected) {
      marker.on('mouseover', () => onHoverDest(st.idx));
      marker.on('mouseout', () => onHoverDest((cur) => (cur === st.idx ? null : cur)));
      destMarkers.push({ idx: st.idx, marker, baseStyle });
    }

    marker.addTo(stationLayer);
  });

  return destMarkers;
}

export default function StationMap({
  stationStats,
  rankedStations,
  selectedStationIdx,
  selectedDestIdx,
  selectedFlows,
  cityFlows,
  hoveredDestIdx,
  hoveredFlowPair,
  startHour,
  endHour,
  precipMode,
  precipThreshold,
  onSelectStation,
  onSelectDest,
  onSelectRoute,
  onHoverDest,
}) {
  const hostRef = useRef(null);
  const mapRef = useRef(null);
  const flowLayerRef = useRef(null);
  const hoverFlowLayerRef = useRef(null);
  const stationLayerRef = useRef(null);
  const flowItemsRef = useRef([]);
  const destMarkersRef = useRef([]);
  const [topN, setTopN] = useState(10);
  const [mapMode, setMapMode] = useState('departures');
  const [showCityFlows, setShowCityFlows] = useState(false);

  const selectedStation =
    selectedStationIdx !== null ? stationStats[selectedStationIdx] : null;
  const selectedDest =
    selectedDestIdx !== null ? stationStats[selectedDestIdx] : null;
  const isHourBrushed = startHour > 0 || endHour < 23;
  const isNetMode = mapMode === 'netflow' && !selectedStation;

  const maxStationVal = useMemo(
    () =>
      Math.max(
        1,
        max(stationStats, (s) => (isNetMode ? Math.abs(s.netFlow) : s.departures)) || 1
      ),
    [stationStats, isNetMode]
  );

  const radiusScale = useMemo(
    () => scaleSqrt().domain([0, maxStationVal]).range(STATION_RADIUS_RANGE),
    [maxStationVal]
  );

  const visibleFlows = useMemo(() => {
    if (selectedStationIdx === null) return [];
    if (topN === 0) return selectedFlows;
    const sliced = selectedFlows.slice(0, topN);
    if (selectedDestIdx !== null && !sliced.some((f) => f.destIdx === selectedDestIdx)) {
      const extra = selectedFlows.find((f) => f.destIdx === selectedDestIdx);
      if (extra) return [...sliced, extra];
    }
    return sliced;
  }, [selectedStationIdx, selectedDestIdx, selectedFlows, topN]);

  const activeFlows = useMemo(
    () =>
      selectedStationIdx !== null
        ? visibleFlows
        : showCityFlows
          ? cityFlows.slice(0, CITY_FLOW_LIMIT)
          : [],
    [selectedStationIdx, visibleFlows, showCityFlows, cityFlows]
  );

  const maxFlowTrips = useMemo(
    () => Math.max(1, max(activeFlows, (f) => f.trips) || 1),
    [activeFlows]
  );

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

    map.attributionControl.setPrefix(false);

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

    map.createPane('hoverFlowPane');
    map.getPane('hoverFlowPane').style.zIndex = 490;

    stationLayerRef.current = L.layerGroup().addTo(map);
    flowLayerRef.current = L.layerGroup().addTo(map);
    hoverFlowLayerRef.current = L.layerGroup().addTo(map);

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

  useEffect(() => {
    const flowLayer = flowLayerRef.current;
    const stationLayer = stationLayerRef.current;
    if (!mapRef.current || !flowLayer || !stationLayer) return;

    flowLayer.clearLayers();
    stationLayer.clearLayers();

    const destTripLookup = new Map(visibleFlows.map((f) => [f.destIdx, f.trips]));

    flowItemsRef.current =
      activeFlows.length > 0
        ? drawFlowArcs({
            flowLayer,
            flows: activeFlows,
            maxFlowTrips,
            isCityMode: selectedStationIdx === null,
            onHoverDest,
            onSelectDest,
            onSelectRoute,
          })
        : [];

    destMarkersRef.current = drawStationMarkers({
      stationLayer,
      rankedStations,
      radiusScale,
      isNetMode,
      selectedStationIdx,
      destTripLookup,
      precipMode,
      onSelectStation,
      onHoverDest,
    });
  }, [
    rankedStations,
    radiusScale,
    isNetMode,
    selectedStationIdx,
    visibleFlows,
    activeFlows,
    maxFlowTrips,
    precipMode,
    onSelectStation,
    onSelectDest,
    onSelectRoute,
    onHoverDest,
  ]);

  useEffect(() => {
    const hasFocus = hoveredDestIdx !== null || selectedDestIdx !== null;

    flowItemsRef.current.forEach(({ destIdx, line, arrowMarker, baseWeight, baseOpacity }) => {
      const isActive = hoveredDestIdx === destIdx || selectedDestIdx === destIdx;
      const color = isActive ? '#e11d48' : '#4f46e5';
      const opacity = hasFocus ? (isActive ? 0.95 : 0.2) : baseOpacity;

      line.setStyle({
        color,
        weight: isActive ? baseWeight + 1.8 : baseWeight,
        opacity,
      });
      if (selectedDestIdx === destIdx) line.bringToFront();
      if (hoveredDestIdx !== destIdx) line.closeTooltip();
      setArrowStyle(arrowMarker, color, opacity);
    });

    destMarkersRef.current.forEach(({ idx, marker, baseStyle }) => {
      if (hoveredDestIdx === idx || selectedDestIdx === idx) {
        marker.setStyle({
          fillColor: '#e11d48',
          color: '#ffffff',
          fillOpacity: 0.95,
          weight: 2.2,
        });
      } else {
        marker.setStyle(baseStyle);
      }
    });
  }, [hoveredDestIdx, selectedDestIdx, stationStats, selectedStationIdx, visibleFlows]);

  useEffect(() => {
    const layer = hoverFlowLayerRef.current;
    if (!layer) return;
    layer.clearLayers();

    const flowPane = mapRef.current?.getPane('flowPane');
    if (flowPane) flowPane.style.opacity = hoveredFlowPair ? '0.18' : '1';

    if (!hoveredFlowPair) return;
    const origin = stationStats[hoveredFlowPair.originIdx];
    const dest = stationStats[hoveredFlowPair.destIdx];
    if (!origin || !dest || origin.id === dest.id) return;

    const { pts, arrowPos, angleDeg } = buildCurvedArc(origin, dest);
    L.polyline(pts, {
      pane: 'hoverFlowPane',
      color: '#e11d48',
      weight: 4.5,
      opacity: 0.95,
      lineCap: 'round',
      interactive: false,
    }).addTo(layer);

    createArrowMarker(arrowPos, angleDeg, 14, '#e11d48', 0.98, 'hoverFlowPane').addTo(layer);

    L.circleMarker([origin.lat, origin.lon], {
      pane: 'hoverFlowPane',
      radius: 8.5,
      fillColor: '#e11d48',
      color: '#ffffff',
      weight: 2,
      fillOpacity: 0.95,
      interactive: false,
    }).addTo(layer);

    L.circleMarker([dest.lat, dest.lon], {
      pane: 'hoverFlowPane',
      radius: 8.5,
      fillColor: '#4f46e5',
      color: '#ffffff',
      weight: 2,
      fillOpacity: 0.95,
      interactive: false,
    }).addTo(layer);
  }, [hoveredFlowPair, stationStats]);

  const handleResetView = () => {
    mapRef.current?.setView(LJUBLJANA_CENTER, LJUBLJANA_ZOOM, { animate: true });
  };

  const legendVals = useMemo(() => {
    if (maxStationVal <= 1) return [1];
    if (maxStationVal <= 5) return [1, maxStationVal];
    return [
      ...new Set([
        Math.max(1, Math.round(maxStationVal / 12)),
        Math.round(maxStationVal / 3),
        maxStationVal,
      ]),
    ];
  }, [maxStationVal]);

  const markerLegendColor = getStationColors(precipMode).fill;

  return (
    <section
      className="relative flex min-h-[380px] flex-col overflow-hidden bg-white lg:min-h-0"
      aria-label="Ljubljana station map"
    >
      <div className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-b border-slate-200 bg-slate-50 px-3.5 py-2">
        <div className="min-w-0">
          <h2 className="text-[12.5px] font-semibold text-slate-900">
            Station Activity &amp; Destination Flows
          </h2>
          <p className="truncate text-[11px] text-slate-500">
            {selectedStation && selectedDest
              ? `Route: ${selectedStation.name} → ${selectedDest.name}`
              : selectedStation
                ? `Top destinations from ${selectedStation.name}. Click a route to inspect it.`
                : isNetMode
                  ? 'Net flow (arrivals − departures): blue = sink, red = source.'
                  : 'Circle size shows departures. Click a station to see its destinations.'}
            {isHourBrushed ? ` · ${formatHourRange(startHour, endHour)}` : ''}
          </p>
        </div>

        <div className="flex shrink-0 items-center gap-1.5">
          {!selectedStation && (
            <>
              <div
                className="inline-flex divide-x divide-slate-300 overflow-hidden rounded-[3px] border border-slate-300"
                role="group"
                aria-label="Station map encoding"
              >
                {[
                  ['departures', 'Departures'],
                  ['netflow', 'Net flow'],
                ].map(([val, label]) => (
                  <button
                    key={val}
                    type="button"
                    className={`cursor-pointer px-2 py-0.5 text-[11px] font-medium transition-colors ${
                      mapMode === val
                        ? 'bg-slate-900 text-white'
                        : 'bg-white text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                    }`}
                    onClick={() => setMapMode(val)}
                  >
                    {label}
                  </button>
                ))}
              </div>
              <button
                type="button"
                className={`cursor-pointer rounded-[3px] border px-2 py-0.5 text-[11px] font-medium transition-colors ${
                  showCityFlows
                    ? 'border-indigo-600 bg-indigo-600 text-white'
                    : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-100 hover:text-slate-900'
                }`}
                onClick={() => setShowCityFlows((v) => !v)}
              >
                Top {CITY_FLOW_LIMIT} flows
              </button>
            </>
          )}
          {selectedStation && (
            <>
              <div
                className="inline-flex divide-x divide-slate-300 overflow-hidden rounded-[3px] border border-slate-300"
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
                    className={`cursor-pointer px-2 py-0.5 text-[11px] font-medium transition-colors ${
                      topN === val
                        ? 'bg-slate-900 text-white'
                        : 'bg-white text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                    }`}
                    onClick={() => setTopN(val)}
                  >
                    {label}
                  </button>
                ))}
              </div>
              <span className="inline-flex max-w-[260px] items-center gap-1.5 rounded-[3px] border border-rose-300 bg-rose-50 px-2 py-0.5 text-[11px] font-medium text-rose-800">
                <span className="truncate">
                  {selectedDest
                    ? `${selectedStation.name} → ${selectedDest.name}`
                    : selectedStation.name}
                </span>
                <button
                  type="button"
                  aria-label={selectedDest ? 'Clear selected route' : 'Clear selected station'}
                  className="shrink-0 cursor-pointer font-bold leading-none text-rose-800 hover:text-slate-900"
                  onClick={() => (selectedDest ? onSelectDest(null) : onSelectStation(null))}
                >
                  &times;
                </button>
              </span>
            </>
          )}
          <button
            type="button"
            className="cursor-pointer rounded-[3px] border border-slate-300 bg-white px-2 py-0.5 text-[11px] font-medium text-slate-700 hover:bg-slate-100 hover:text-slate-900"
            title="Reset Ljubljana map view"
            onClick={handleResetView}
          >
            Reset view
          </button>
        </div>
      </div>

      <div
        className="relative min-h-[340px] w-full flex-1 lg:min-h-0"
        onMouseLeave={() => onHoverDest(null)}
      >
        <div ref={hostRef} className="z-[1] h-full w-full" />

        <div className="pointer-events-none absolute bottom-3 left-3 z-[500] rounded-[3px] border border-slate-300 bg-white/95 px-2.5 py-2 text-[10.5px] text-slate-600">
          <div className="mb-1.5 font-semibold text-slate-900">
            {isNetMode ? (
              'Net flow (Arr − Dep)'
            ) : (
              <>
                Departures (
                {precipMode === 'all'
                  ? 'All hours'
                  : precipMode === 'dry'
                    ? 'Dry'
                    : `Wet ≥ ${precipThreshold} mm/h`}
                )
              </>
            )}
          </div>
          {isNetMode && (
            <div className="mb-1.5 flex items-center gap-3">
              <span className="inline-flex items-center gap-1">
                <span className="h-2.5 w-2.5 rounded-full bg-rose-600" />
                Source (&minus;)
              </span>
              <span className="inline-flex items-center gap-1">
                <span className="h-2.5 w-2.5 rounded-full bg-blue-600" />
                Sink (+)
              </span>
            </div>
          )}
          <div className="flex items-end gap-2.5">
            {legendVals.map((val) => {
              const r = radiusScale(val);
              const d = Math.round(r * 2);
              return (
                <div key={val} className="flex flex-col items-center gap-1">
                  <svg width={d + 4} height={d + 4}>
                    <circle
                      cx={r + 2}
                      cy={r + 2}
                      r={r}
                      fill={isNetMode ? '#64748b' : markerLegendColor}
                      fillOpacity={isNetMode ? 0.3 : 0.78}
                      stroke="#0f172a"
                      strokeOpacity={0.35}
                      strokeWidth={1.1}
                    />
                  </svg>
                  <span className="tabular-nums">
                    {isNetMode ? `±${val.toLocaleString()}` : val.toLocaleString()}
                  </span>
                </div>
              );
            })}
          </div>

          {activeFlows.length > 0 && (
            <div className="mt-2 flex flex-col gap-1 border-t border-slate-200 pt-1.5">
              <div className="font-semibold text-slate-900">
                {selectedStation ? 'Destination flow' : 'Top city flow'}
              </div>
              <div className="flex items-center gap-1.5 tabular-nums">
                <svg width={30} height={10}>
                  <line x1={2} y1={5} x2={28} y2={5} stroke="#4f46e5" strokeWidth={2} strokeLinecap="round" />
                </svg>
                <span>1 trip</span>
              </div>
              <div className="flex items-center gap-1.5 tabular-nums">
                <svg width={30} height={12}>
                  <line x1={2} y1={6} x2={28} y2={6} stroke="#4f46e5" strokeWidth={7} strokeLinecap="round" />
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
