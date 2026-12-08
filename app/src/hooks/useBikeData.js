import { useEffect, useState } from 'react';

export function useBikeData() {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    let cancelled = false;

    async function loadAll() {
      try {
        const base = import.meta.env.BASE_URL || './';
        const [metaRes, stationsRes, hoursRes, tripsRes] = await Promise.all([
          fetch(`${base}data/meta.json`),
          fetch(`${base}data/stations.json`),
          fetch(`${base}data/hours.json`),
          fetch(`${base}data/trips.json`),
        ]);

        if (!metaRes.ok || !stationsRes.ok || !hoursRes.ok || !tripsRes.ok) {
          throw new Error('Failed to load dashboard data files from public/data/.');
        }

        const [meta, stations, hours, trips] = await Promise.all([
          metaRes.json(),
          stationsRes.json(),
          hoursRes.json(),
          tripsRes.json(),
        ]);

        if (!cancelled) {
          setData({ meta, stations, hours, trips });
          setLoading(false);
        }
      } catch (err) {
        if (!cancelled) {
          setError(err.message || 'Unknown error loading data');
          setLoading(false);
        }
      }
    }

    loadAll();
    return () => {
      cancelled = true;
    };
  }, []);

  return { data, loading, error };
}
