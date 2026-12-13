import React, { useEffect, useRef, useState } from 'react';
import * as d3 from 'd3';
import { formatRate, formatSignedPct } from '../utils/aggregations';

export default function HourlyWeatherChart({
  hourlySeries,
  selectedStation,
  selectedRoute,
  precipMode,
  precipThreshold,
}) {
  const containerRef = useRef(null);
  const svgRef = useRef(null);
  const [size, setSize] = useState({ width: 460, height: 210 });
  const [hover, setHover] = useState(null);

  useEffect(() => {
    if (!containerRef.current) return;
    const ro = new ResizeObserver((entries) => {
      const rect = entries[0]?.contentRect;
      if (rect && rect.width > 40 && rect.height > 40) {
        setSize({ width: Math.floor(rect.width), height: Math.floor(rect.height) });
      }
    });
    ro.observe(containerRef.current);
    return () => ro.disconnect();
  }, []);

  const hasAnyData = hourlySeries.some(
    (d) => (d.dryAvg !== null && d.dryAvg > 0) || (d.wetAvg !== null && d.wetAvg > 0)
  );
  const hasAnyWetHours = hourlySeries.some((d) => d.wetHours > 0);

  useEffect(() => {
    if (!svgRef.current) return;
    const svg = d3.select(svgRef.current);
    svg.selectAll('*').remove();

    const { width, height } = size;
    const margin = { top: 14, right: 16, bottom: 28, left: 42 };
    const innerW = Math.max(10, width - margin.left - margin.right);
    const innerH = Math.max(10, height - margin.top - margin.bottom);

    const g = svg
      .attr('width', width)
      .attr('height', height)
      .append('g')
      .attr('transform', `translate(${margin.left},${margin.top})`);

    const maxY =
      d3.max(hourlySeries, (d) => Math.max(d.dryAvg || 0, d.wetAvg || 0)) || 1;
    const y = d3.scaleLinear().domain([0, maxY * 1.14]).nice().range([innerH, 0]);
    const x = d3.scaleLinear().domain([0, 23]).range([0, innerW]);

    const grid = g.append('g').call(d3.axisLeft(y).ticks(4).tickSize(-innerW).tickFormat(''));
    grid.select('.domain').remove();
    grid.selectAll('line').attr('stroke', '#e2e8f0');

    const xAxis = g
      .append('g')
      .attr('transform', `translate(0,${innerH})`)
      .call(
        d3
          .axisBottom(x)
          .tickValues([0, 3, 6, 9, 12, 15, 18, 21, 23])
          .tickFormat((h) => `${String(h).padStart(2, '0')}h`)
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
      .text('Avg. trips / hr');

    const dryOpacity = precipMode === 'wet' ? 0.3 : 1;
    const wetOpacity = precipMode === 'dry' ? 0.3 : 1;

    const dryLine = d3
      .line()
      .defined((d) => d.dryAvg !== null)
      .x((d) => x(d.hour))
      .y((d) => y(d.dryAvg));

    const wetLine = d3
      .line()
      .defined((d) => d.wetAvg !== null)
      .x((d) => x(d.hour))
      .y((d) => y(d.wetAvg));

    g.append('path')
      .datum(hourlySeries)
      .attr('fill', 'none')
      .attr('stroke', '#d97706')
      .attr('stroke-width', 2.2)
      .attr('stroke-opacity', dryOpacity)
      .attr('d', dryLine);

    g.append('path')
      .datum(hourlySeries)
      .attr('fill', 'none')
      .attr('stroke', '#2563eb')
      .attr('stroke-width', 2.2)
      .attr('stroke-opacity', wetOpacity)
      .attr('d', wetLine);

    g.selectAll('.dot-dry')
      .data(hourlySeries.filter((d) => d.dryAvg !== null))
      .join('circle')
      .attr('cx', (d) => x(d.hour))
      .attr('cy', (d) => y(d.dryAvg))
      .attr('r', 2.4)
      .attr('fill', '#d97706')
      .attr('fill-opacity', dryOpacity);

    g.selectAll('.dot-wet')
      .data(hourlySeries.filter((d) => d.wetAvg !== null))
      .join('circle')
      .attr('cx', (d) => x(d.hour))
      .attr('cy', (d) => y(d.wetAvg))
      .attr('r', 2.4)
      .attr('fill', '#2563eb')
      .attr('fill-opacity', wetOpacity);

    const hoverLine = g
      .append('line')
      .attr('y1', 0)
      .attr('y2', innerH)
      .attr('stroke', '#64748b')
      .attr('stroke-width', 1)
      .attr('stroke-dasharray', '2,2')
      .style('display', 'none');

    const hoverDryDot = g
      .append('circle')
      .attr('r', 4.2)
      .attr('fill', '#d97706')
      .attr('stroke', '#ffffff')
      .attr('stroke-width', 1.6)
      .style('display', 'none');

    const hoverWetDot = g
      .append('circle')
      .attr('r', 4.2)
      .attr('fill', '#2563eb')
      .attr('stroke', '#ffffff')
      .attr('stroke-width', 1.6)
      .style('display', 'none');

    g.append('rect')
      .attr('width', innerW)
      .attr('height', innerH)
      .attr('fill', 'transparent')
      .style('cursor', 'crosshair')
      .on('mousemove', (event) => {
        const [mx] = d3.pointer(event);
        const hr = Math.max(0, Math.min(23, Math.round(x.invert(mx))));
        const item = hourlySeries[hr];
        const px = x(hr);

        hoverLine.attr('x1', px).attr('x2', px).style('display', null);

        if (item.dryAvg !== null) {
          hoverDryDot
            .attr('cx', px)
            .attr('cy', y(item.dryAvg))
            .style('display', null);
        } else {
          hoverDryDot.style('display', 'none');
        }

        if (item.wetAvg !== null) {
          hoverWetDot
            .attr('cx', px)
            .attr('cy', y(item.wetAvg))
            .style('display', null);
        } else {
          hoverWetDot.style('display', 'none');
        }

        setHover({
          item,
          x: margin.left + px,
          containerW: width,
        });
      })
      .on('mouseleave', () => {
        hoverLine.style('display', 'none');
        hoverDryDot.style('display', 'none');
        hoverWetDot.style('display', 'none');
        setHover(null);
      });
  }, [hourlySeries, size, precipMode]);

  return (
    <section
      className="flex min-h-[185px] flex-[1.05] flex-col overflow-hidden bg-white"
      aria-label="Hourly dry vs wet chart"
    >
      <div className="flex shrink-0 items-center justify-between gap-2 border-b border-slate-200 bg-slate-50 px-3.5 py-2">
        <div className="min-w-0">
          <h2 className="text-[12.5px] font-semibold text-slate-900">
            Hourly Pattern: Dry vs. Wet
          </h2>
          <p className="truncate text-[11px] text-slate-500">
            {selectedRoute
              ? `${selectedRoute.origin.name} → ${selectedRoute.dest.name}`
              : selectedStation
                ? `Departures from ${selectedStation.name}`
                : 'Average departures per hour (all stations)'}
            {!hasAnyWetHours ? ` · No hours ≥ ${precipThreshold} mm/h in filter` : ''}
          </p>
        </div>

        <div className="flex shrink-0 items-center gap-3 text-[11px] text-slate-700">
          <span
            className="inline-flex items-center gap-1.5 font-medium"
            style={{ opacity: precipMode === 'wet' ? 0.4 : 1 }}
          >
            <span className="h-[2.5px] w-3 bg-amber-600" />
            Dry
          </span>
          <span
            className="inline-flex items-center gap-1.5 font-medium"
            style={{ opacity: precipMode === 'dry' ? 0.4 : 1 }}
          >
            <span className="h-[2.5px] w-3 bg-blue-600" />
            Wet (&ge; {precipThreshold} mm)
          </span>
        </div>
      </div>

      <div className="relative min-h-[140px] w-full flex-1 px-2 py-1" ref={containerRef}>
        {!hasAnyData ? (
          <div className="grid h-full min-h-[120px] place-items-center p-4 text-center text-xs text-slate-500">
            No departures match the selected filters.
          </div>
        ) : (
          <svg ref={svgRef} className="block h-full w-full" />
        )}

        {hover && (
          <div
            className="pointer-events-none absolute top-2.5 z-30 whitespace-nowrap rounded-[3px] border border-slate-400 bg-white px-2.5 py-1.5 text-[11px] leading-snug text-slate-900 shadow-sm"
            style={{
              left:
                hover.x > hover.containerW * 0.56
                  ? Math.max(8, hover.x - 195)
                  : hover.x + 12,
            }}
          >
            <div className="mb-1 border-b border-slate-200 pb-0.5 font-semibold tabular-nums text-slate-900">
              {String(hover.item.hour).padStart(2, '0')}:00–
              {String((hover.item.hour + 1) % 24).padStart(2, '0')}:00
            </div>
            <div className="flex items-center justify-between gap-3">
              <span className="font-medium text-amber-700">Dry:</span>
              <span className="tabular-nums">
                <strong>{formatRate(hover.item.dryAvg)}</strong>/hr{' '}
                <span className="text-slate-500">({hover.item.dryHours}h)</span>
              </span>
            </div>
            <div className="flex items-center justify-between gap-3">
              <span className="font-medium text-blue-700">Wet:</span>
              <span className="tabular-nums">
                <strong>{formatRate(hover.item.wetAvg)}</strong>/hr{' '}
                <span className="text-slate-500">({hover.item.wetHours}h)</span>
              </span>
            </div>
            {hover.item.changePct !== null && (
              <div className="mt-1 flex items-center justify-between gap-3 border-t border-slate-200 pt-1">
                <span className="text-slate-600">Change:</span>
                <strong
                  className={`tabular-nums ${
                    hover.item.changePct <= 0 ? 'text-red-600' : 'text-emerald-600'
                  }`}
                >
                  {formatSignedPct(hover.item.changePct)}
                </strong>
              </div>
            )}
          </div>
        )}
      </div>
    </section>
  );
}
