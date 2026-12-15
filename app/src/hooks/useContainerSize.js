import { useEffect, useState } from 'react';

export function useContainerSize(ref, initialSize, minWidth = 40, minHeight = 40) {
  const [size, setSize] = useState(initialSize);

  useEffect(() => {
    if (!ref.current) return;
    const ro = new ResizeObserver((entries) => {
      const rect = entries[0]?.contentRect;
      if (rect && rect.width > minWidth && rect.height > minHeight) {
        const width = Math.floor(rect.width);
        const height = Math.floor(rect.height);
        setSize((prev) =>
          prev.width === width && prev.height === height ? prev : { width, height }
        );
      }
    });
    ro.observe(ref.current);
    return () => ro.disconnect();
  }, [ref, minWidth, minHeight]);

  return size;
}
