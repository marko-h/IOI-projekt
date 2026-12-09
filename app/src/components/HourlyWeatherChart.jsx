import React, { useEffect, useRef, useState } from 'react';
import * as d3 from 'd3';

export default function HourlyWeatherChart({
  hourlySeries,
  selectedStation,
  rainfall,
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
    (d) => (d.dryAvg !== null && d.dryAvg > 0) || (d.rainyAvg !== null && d.rainyAvg > 0)
  );
  const hasAnyRainyHours = hourlySeries.some((d) => d.rainyHours > 0);

  useEffect(() => {
    if (!svgRef.current) return;
    const svg = d3.select(svgRef.current);
    svg.selectAll('*').remove();

    const { width, height } = size;
    const margin = { top: 14, right: 16, bottom: 30, left: 42 };
    const innerW = Math.max(10, width - margin.left - margin.right);
    const innerH = Math.max(10, height - margin.top - margin.bottom);

    const g = svg
      .attr('width', width)
      .attr('height', height)
      .append('g')
      .attr('transform', `translate(${margin.left},${margin.top})`);

    const maxY =
      d3.max(hourlySeries, (d) => Math.max(d.dryAvg || 0, d.rainyAvg || 0)) || 1;
    const y = d3.scaleLinear().domain([0, maxY * 1.14]).nice().range([innerH, 0]);
    const x = d3.scaleLinear().domain([0, 23]).range([0, innerW]);

    g.append('g')
      .call(d3.axisLeft(y).ticks(4).tickSize(-innerW).tickFormat(''))
      .call((axis) => axis.select('.domain').remove())
      .call((axis) =>
        axis
          .selectAll('line')
          .attr('stroke', '#e2e8f0')
          .attr('stroke-dasharray', '2,2')
      );

    g.append('g')
      .attr('transform', `translate(0,${innerH})`)
      .call(
        d3
          .axisBottom(x)
          .tickValues([0, 3, 6, 9, 12, 15, 18, 21, 23])
          .tickFormat((h) => `${String(h).padStart(2, '0')}h`)
      )
      .call((axis) => axis.select('.domain').attr('stroke', '#cbd5e1'))
      .call((axis) => axis.selectAll('line').attr('stroke', '#cbd5e1'))
      .call((axis) =>
        axis.selectAll('text').attr('fill', '#64748b').attr('font-size', 10)
      );

    g.append('g')
      .call(d3.axisLeft(y).ticks(4))
      .call((axis) => axis.select('.domain').remove())
      .call((axis) => axis.selectAll('line').remove())
      .call((axis) =>
        axis.selectAll('text').attr('fill', '#64748b').attr('font-size', 10)
      );

    g.append('text')
      .attr('transform', 'rotate(-90)')
      .attr('x', -innerH / 2)
      .attr('y', -32)
      .attr('text-anchor', 'middle')
      .attr('fill', '#64748b')
      .attr('font-size', 9.5)
      .attr('font-weight', 600)
      .text('Avg. trips / hr');

    const dryOpacity = rainfall === 'rainy' ? 0.34 : 1;
    const rainyOpacity = rainfall === 'dry' ? 0.34 : 1;

    const dryArea = d3
      .area()
      .defined((d) => d.dryAvg !== null)
      .x((d) => x(d.hour))
      .y0(innerH)
      .y1((d) => y(d.dryAvg))
      .curve(d3.curveMonotoneX);

    const rainyArea = d3
      .area()
      .defined((d) => d.rainyAvg !== null)
      .x((d) => x(d.hour))
      .y0(innerH)
      .y1((d) => y(d.rainyAvg))
      .curve(d3.curveMonotoneX);

    const dryLine = d3
      .line()
      .defined((d) => d.dryAvg !== null)
      .x((d) => x(d.hour))
      .y((d) => y(d.dryAvg))
      .curve(d3.curveMonotoneX);

    const rainyLine = d3
      .line()
      .defined((d) => d.rainyAvg !== null)
      .x((d) => x(d.hour))
      .y((d) => y(d.rainyAvg))
      .curve(d3.curveMonotoneX);

    g.append('path')
      .datum(hourlySeries)
      .attr('fill', '#d97706')
      .attr('fill-opacity', 0.08 * dryOpacity)
      .attr('d', dryArea);

    g.append('path')
      .datum(hourlySeries)
      .attr('fill', '#2563eb')
      .attr('fill-opacity', 0.1 * rainyOpacity)
      .attr('d', rainyArea);

    g.append('path')
      .datum(hourlySeries)
      .attr('fill', 'none')
      .attr('stroke', '#d97706')
      .attr('stroke-width', 2.4)
      .attr('stroke-opacity', dryOpacity)
      .attr('d', dryLine);

    g.append('path')
      .datum(hourlySeries)
      .attr('fill', 'none')
      .attr('stroke', '#2563eb')
      .attr('stroke-width', 2.4)
      .attr('stroke-opacity', rainyOpacity)
      .attr('d', rainyLine);

    g.selectAll('.dot-dry')
      .data(hourlySeries.filter((d) => d.dryAvg !== null))
      .join('circle')
      .attr('cx', (d) => x(d.hour))
      .attr('cy', (d) => y(d.dryAvg))
      .attr('r', 2.4)
      .attr('fill', '#d97706')
      .attr('fill-opacity', dryOpacity);

    g.selectAll('.dot-rainy')
      .data(hourlySeries.filter((d) => d.rainyAvg !== null))
      .join('circle')
      .attr('cx', (d) => x(d.hour))
      .attr('cy', (d) => y(d.rainyAvg))
      .attr('r', 2.4)
      .attr('fill', '#2563eb')
      .attr('fill-opacity', rainyOpacity);

    // Hover guide line and dots
    const hoverLine = g
      .append('line')
      .attr('y1', 0)
      .attr('y2', innerH)
      .attr('stroke', '#64748b')
      .attr('stroke-width', 1)
      .attr('stroke-dasharray', '3,3')
      .style('display', 'none');

    const hoverDryDot = g
      .append('circle')
      .attr('r', 4.5)
      .attr('fill', '#d97706')
      .attr('stroke', '#ffffff')
      .attr('stroke-width', 1.8)
      .style('display', 'none');

    const hoverRainyDot = g
      .append('circle')
      .attr('r', 4.5)
      .attr('fill', '#2563eb')
      .attr('stroke', '#ffffff')
      .attr('stroke-width', 1.8)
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

        if (item.rainyAvg !== null) {
          hoverRainyDot
            .attr('cx', px)
            .attr('cy', y(item.rainyAvg))
            .style('display', null);
        } else {
          hoverRainyDot.style('display', 'none');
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
        hoverRainyDot.style('display', 'none');
        setHover(null);
      });
  }, [hourlySeries, size, rainfall]);

  const formatAvg = (v) => (v === null ? '—' : v >= 10 ? v.toFixed(1) : v.toFixed(2));

  return (
    <section
      className="flex min-h-[185px] flex-[1.05] flex-col overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm"
      aria-label="Hourly rainy vs dry chart"
    >
      <div className="flex shrink-0 items-center justify-between gap-2 border-b border-slate-200 bg-slate-50/50 px-3 py-2">
        <div className="min-w-0">
          <h2 className="text-[13px] font-bold text-slate-900">
            Hourly Pattern: Dry vs. Rainy Hours
          </h2>
          <p className="truncate text-[11px] text-slate-500">
            {selectedStation
              ? `Departures from ${selectedStation.name}`
              : 'Average departures per hour (all stations)'}
            {!hasAnyRainyHours ? ' · No rainy hours in current filter' : ''}
          </p>
        </div>

        <div className="flex shrink-0 items-center gap-2.5 text-[11px] text-slate-600">
          <span
            className="inline-flex items-center gap-1.5 font-medium"
            style={{ opacity: rainfall === 'rainy' ? 0.45 : 1 }}
          >
            <span className="h-[3px] w-2.5 rounded-full bg-amber-600" />
            Dry
          </span>
          <span
            className="inline-flex items-center gap-1.5 font-medium"
            style={{ opacity: rainfall === 'dry' ? 0.45 : 1 }}
          >
            <span className="h-[3px] w-2.5 rounded-full bg-blue-600" />
            Rainy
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
            className="pointer-events-none absolute top-2.5 z-30 whitespace-nowrap rounded-lg bg-slate-900/95 px-2.5 py-2 text-[11px] leading-snug text-slate-50 shadow-lg"
            style={{
              left:
                hover.x > hover.containerW * 0.56
                  ? Math.max(8, hover.x - 195)
                  : hover.x + 12,
            }}
          >
            <div className="mb-0.5 font-bold text-white">
              {String(hover.item.hour).padStart(2, '0')}:00 –{' '}
              {String((hover.item.hour + 1) % 24).padStart(2, '0')}:00
            </div>
            <div className="flex items-center justify-between gap-3">
              <span className="text-amber-300">Dry avg:</span>
              <span>
                <strong>{formatAvg(hover.item.dryAvg)}</strong>/hr{' '}
                <span className="text-slate-400">({hover.item.dryHours}h)</span>
              </span>
            </div>
            <div className="flex items-center justify-between gap-3">
              <span className="text-blue-300">Rainy avg:</span>
              <span>
                <strong>{formatAvg(hover.item.rainyAvg)}</strong>/hr{' '}
                <span className="text-slate-400">({hover.item.rainyHours}h)</span>
              </span>
            </div>
            {hover.item.changePct !== null && (
              <div className="mt-1 flex items-center justify-between gap-3 border-t border-white/15 pt-1">
                <span className="text-slate-300">Rain impact:</span>
                <strong
                  className={
                    hover.item.changePct <= 0 ? 'text-red-300' : 'text-green-300'
                  }
                >
                  {hover.item.changePct >= 0 ? '+' : ''}
                  {hover.item.changePct.toFixed(0)}%
                </strong>
              </div>
            )}
          </div>
        )}
      </div>
    </section>
  );
}
