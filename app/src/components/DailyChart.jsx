import React, { useEffect, useRef, useState } from 'react';
import * as d3 from 'd3';

const MONTH_FORMAT = d3.timeFormat('%b %Y');
const DAY_FORMAT = d3.timeFormat('%a, %d %b %Y');

export default function DailyChart({
  dailySeries,
  startDateIdx,
  endDateIdx,
  precipMode,
  precipThreshold,
  selectedStation,
  selectedRoute,
  onBrushRange,
}) {
  const containerRef = useRef(null);
  const svgRef = useRef(null);
  const suppressBrushRef = useRef(false);
  const [size, setSize] = useState({ width: 980, height: 145 });
  const [hover, setHover] = useState(null);

  const totalDays = dailySeries.length;
  const missingDays = dailySeries.filter((d) => !d.active).length;
  const isBrushed = startDateIdx > 0 || endDateIdx < totalDays - 1;

  useEffect(() => {
    if (!containerRef.current) return;
    const ro = new ResizeObserver((entries) => {
      const rect = entries[0]?.contentRect;
      if (rect && rect.width > 60 && rect.height > 40) {
        setSize({ width: Math.floor(rect.width), height: Math.floor(rect.height) });
      }
    });
    ro.observe(containerRef.current);
    return () => ro.disconnect();
  }, []);

  useEffect(() => {
    if (!svgRef.current) return;
    const svg = d3.select(svgRef.current);
    svg.selectAll('*').remove();

    const { width, height } = size;
    const margin = { top: 10, right: 16, bottom: 24, left: 42 };
    const innerW = Math.max(10, width - margin.left - margin.right);
    const innerH = Math.max(10, height - margin.top - margin.bottom);

    const g = svg
      .attr('width', width)
      .attr('height', height)
      .append('g')
      .attr('transform', `translate(${margin.left},${margin.top})`);

    const x = d3.scaleLinear().domain([0, totalDays]).range([0, innerW]);
    const maxY = Math.max(1, d3.max(dailySeries, (d) => d.trips) || 1);
    const y = d3.scaleLinear().domain([0, maxY * 1.1]).nice().range([innerH, 0]);
    const barW = Math.max(1, innerW / totalDays - 0.55);

    const grid = g.append('g').call(d3.axisLeft(y).ticks(4).tickSize(-innerW).tickFormat(''));
    grid.select('.domain').remove();
    grid.selectAll('line').attr('stroke', '#e2e8f0');

    g.selectAll('.missing-band')
      .data(dailySeries.filter((d) => !d.active))
      .join('rect')
      .attr('x', (d) => x(d.dateIdx))
      .attr('y', 0)
      .attr('width', Math.max(1.5, innerW / totalDays))
      .attr('height', innerH)
      .attr('fill', '#e2e8f0');

    const getBarFill = (d) => {
      if (precipMode === 'dry') return '#d97706';
      if (precipMode === 'wet') return '#2563eb';
      return d.wetHours > 0 ? '#3b82f6' : '#0d9488';
    };

    g.selectAll('.day-bar')
      .data(dailySeries.filter((d) => d.active))
      .join('rect')
      .attr('x', (d) => x(d.dateIdx))
      .attr('y', (d) => y(d.trips))
      .attr('width', barW)
      .attr('height', (d) => Math.max(0, innerH - y(d.trips)))
      .attr('fill', getBarFill)
      .attr('fill-opacity', (d) => (d.inRange ? 0.88 : 0.2));

    const monthTicks = dailySeries
      .filter((d) => d.date.getDate() === 1)
      .map((d) => d.dateIdx);

    const xAxis = g
      .append('g')
      .attr('transform', `translate(0,${innerH})`)
      .call(
        d3
          .axisBottom(x)
          .tickValues(monthTicks)
          .tickFormat((idx) => MONTH_FORMAT(dailySeries[idx].date))
      );
    xAxis.selectAll('.domain, line').attr('stroke', '#94a3b8');
    xAxis.selectAll('text').attr('fill', '#475569').attr('font-size', 10);

    const yAxis = g.append('g').call(d3.axisLeft(y).ticks(4));
    yAxis.selectAll('.domain, line').remove();
    yAxis.selectAll('text').attr('fill', '#475569').attr('font-size', 10);

    g.append('text')
      .attr('transform', 'rotate(-90)')
      .attr('x', -innerH / 2)
      .attr('y', -32)
      .attr('text-anchor', 'middle')
      .attr('fill', '#475569')
      .attr('font-size', 9.5)
      .attr('font-weight', 600)
      .text('Trips / day');

    const hoverRule = g
      .append('line')
      .attr('y1', 0)
      .attr('y2', innerH)
      .attr('stroke', '#0f172a')
      .attr('stroke-width', 1)
      .attr('stroke-dasharray', '2,2')
      .style('pointer-events', 'none')
      .style('display', 'none');

    const brush = d3
      .brushX()
      .extent([
        [0, 0],
        [innerW, innerH],
      ])
      .on('end', (event) => {
        if (suppressBrushRef.current) return;
        if (!event.selection) {
          if (startDateIdx !== 0 || endDateIdx !== totalDays - 1) {
            onBrushRange(0, totalDays - 1);
          }
          return;
        }
        const [x0, x1] = event.selection;
        const sIdx = Math.max(0, Math.min(totalDays - 1, Math.floor(x.invert(x0))));
        const eIdx = Math.max(sIdx, Math.min(totalDays - 1, Math.ceil(x.invert(x1)) - 1));
        if (sIdx !== startDateIdx || eIdx !== endDateIdx) {
          onBrushRange(sIdx, eIdx);
        }
      });

    const brushG = g.append('g').attr('class', 'd3-brush').call(brush);

    if (isBrushed) {
      suppressBrushRef.current = true;
      brushG.call(brush.move, [x(startDateIdx), x(endDateIdx + 1)]);
      suppressBrushRef.current = false;
    }

    brushG
      .on('mousemove', (event) => {
        const [mx] = d3.pointer(event);
        const idx = Math.max(0, Math.min(totalDays - 1, Math.floor(x.invert(mx))));
        const px = x(idx + 0.5);
        hoverRule.attr('x1', px).attr('x2', px).style('display', null);
        setHover({ day: dailySeries[idx], x: margin.left + px, containerW: width });
      })
      .on('mouseleave', () => {
        hoverRule.style('display', 'none');
        setHover(null);
      });
  }, [dailySeries, startDateIdx, endDateIdx, isBrushed, precipMode, size, totalDays, onBrushRange]);

  return (
    <section
      className="flex shrink-0 flex-col overflow-hidden border-t border-slate-300 bg-white"
      aria-label="Daily departures timeline"
    >
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 bg-slate-50 px-3.5 py-2">
        <div className="min-w-0">
          <div className="flex flex-wrap items-baseline gap-x-2">
            <h2 className="text-[12.5px] font-semibold text-slate-900">
              Daily Departures Timeline
            </h2>
            <p className="truncate text-[11px] tabular-nums text-slate-500">
              {selectedRoute
                ? `${selectedRoute.origin.name} → ${selectedRoute.dest.name} · `
                : selectedStation
                  ? `${selectedStation.name} · `
                  : 'All stations · '}
              Drag to filter date range ({dailySeries[startDateIdx]?.dateStr} to{' '}
              {dailySeries[endDateIdx]?.dateStr})
            </p>
          </div>
        </div>

        <div className="flex shrink-0 items-center gap-3 text-[11px] text-slate-700">
          {precipMode === 'all' ? (
            <>
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 bg-teal-600" />
                Dry day
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 bg-blue-500" />
                Day w/ precip
              </span>
            </>
          ) : (
            <span className="inline-flex items-center gap-1.5">
              <span
                className={`h-2.5 w-2.5 ${
                  precipMode === 'dry' ? 'bg-amber-600' : 'bg-blue-600'
                }`}
              />
              {precipMode === 'dry' ? 'Dry hours' : `Wet hours (≥ ${precipThreshold} mm/h)`}
            </span>
          )}
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 bg-slate-200" />
            No data ({missingDays}d)
          </span>

          {isBrushed && (
            <button
              type="button"
              className="cursor-pointer rounded-[3px] border border-slate-300 bg-white px-2 py-0.5 text-[11px] font-medium text-slate-700 hover:bg-slate-100 hover:text-slate-900"
              onClick={() => onBrushRange(0, totalDays - 1)}
            >
              Clear range
            </button>
          )}
        </div>
      </div>

      <div className="relative h-[122px] w-full px-2.5 py-1" ref={containerRef}>
        <svg ref={svgRef} className="block h-full w-full" />

        {hover && (
          <div
            className="pointer-events-none absolute top-1.5 z-30 whitespace-nowrap rounded-[3px] border border-slate-400 bg-white px-2.5 py-1.5 text-[11px] leading-snug text-slate-900 shadow-sm"
            style={{
              left:
                hover.x > hover.containerW * 0.72
                  ? Math.max(8, hover.x - 210)
                  : hover.x + 12,
            }}
          >
            <div className="mb-1 border-b border-slate-200 pb-0.5 font-semibold text-slate-900">
              {DAY_FORMAT(hover.day.date)}
            </div>
            {!hover.day.active ? (
              <div className="text-slate-500">No trip data recorded</div>
            ) : (
              <>
                <div className="flex items-center justify-between gap-3">
                  <span className="text-slate-600">Departures:</span>
                  <strong className="tabular-nums">{hover.day.trips.toLocaleString()}</strong>
                </div>
                <div className="flex items-center justify-between gap-3">
                  <span className="text-slate-600">Mean temp:</span>
                  <span className="tabular-nums">
                    {hover.day.meanTemp !== null ? `${hover.day.meanTemp.toFixed(1)}°C` : '—'}
                  </span>
                </div>
                <div className="flex items-center justify-between gap-3">
                  <span className="font-medium text-blue-700">Precipitation:</span>
                  <span className="tabular-nums">
                    {hover.day.totalPrecip.toFixed(1)} mm ({hover.day.wetHours}h &ge; {precipThreshold} mm)
                  </span>
                </div>
              </>
            )}
          </div>
        )}
      </div>
    </section>
  );
}
