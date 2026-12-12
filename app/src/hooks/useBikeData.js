import { useEffect, useState } from 'react';

const DATA_FILES = ['meta', 'stations', 'hours', 'trips'];

export function useBikeData() {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    let cancelled = false;

    async function loadAll() {
      try {
        const base = import.meta.env.BASE_URL || './';
        const results = await Promise.all(
          DATA_FILES.map(async (name) => {
            const res = await fetch(`${base}data/${name}.json`);
            if (!res.ok) throw new Error(`Failed to load ${name}.json`);
            return res.json();
          })
        );

        if (!cancelled) {
          const [meta, stations, hours, trips] = results;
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
