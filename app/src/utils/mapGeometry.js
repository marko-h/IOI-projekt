export function escapeHtml(str) {
  return String(str)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;');
}

export function buildCurvedArc(origin, dest, steps = 20) {
  const dLat = dest.lat - origin.lat;
  const dLon = dest.lon - origin.lon;
  const ctrlLat = (origin.lat + dest.lat) / 2 - dLon * 0.12;
  const ctrlLon = (origin.lon + dest.lon) / 2 + dLat * 0.15;

  const pts = [];
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const lat = (1 - t) ** 2 * origin.lat + 2 * (1 - t) * t * ctrlLat + t ** 2 * dest.lat;
    const lon = (1 - t) ** 2 * origin.lon + 2 * (1 - t) * t * ctrlLon + t ** 2 * dest.lon;
    pts.push([lat, lon]);
  }

  const idx = Math.round(steps * 0.65);
  const [latA, lonA] = pts[idx - 1];
  const [latB, lonB] = pts[idx + 1];
  const angleDeg = (Math.atan2(-(latB - latA), (lonB - lonA) * 0.7) * 180) / Math.PI;

  return { pts, arrowPos: pts[idx], angleDeg };
}
