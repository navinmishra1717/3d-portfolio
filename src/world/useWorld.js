import { useEffect, useState } from 'react';
import { WORLD, QUALITY } from '../config/constants.js';
import { generateChunk } from './chunkGenerator.js';
import { getKitMaterials } from '../architecture/materials.js';
import { useStore } from '../state/store.js';

/**
 * Generates the castle strata progressively (one per task) so the loading
 * screen stays responsive and reports real progress.
 */
export function useWorld() {
  const qualityName = useStore((s) => s.settings.quality);
  const [chunks, setChunks] = useState([]);

  useEffect(() => {
    let cancelled = false;
    const quality = QUALITY[qualityName] ?? QUALITY.high;
    const setLoading = useStore.getState().setLoading;
    const out = [];
    const yieldToBrowser = () => new Promise((r) => setTimeout(r, 0));

    (async () => {
      setLoading(0.05, 'Painting wood, paper and tatami');
      await yieldToBrowser();
      getKitMaterials(); // procedural textures
      for (let i = 0; i < WORLD.PERIOD_CHUNKS; i++) {
        if (cancelled) return;
        setLoading(0.1 + (i / WORLD.PERIOD_CHUNKS) * 0.7, `Raising stratum ${i + 1} of ${WORLD.PERIOD_CHUNKS}`);
        await yieldToBrowser();
        const t0 = performance.now();
        out.push(generateChunk(i, quality));
        if (import.meta.env.DEV) {
          // eslint-disable-next-line no-console
          console.debug(`[castle] stratum ${i}: ${out[i].staticBatch.count} instances in ${(performance.now() - t0).toFixed(1)} ms`);
        }
      }
      if (cancelled) return;
      setLoading(0.85, 'Lighting the lanterns');
      setChunks(out);
    })();

    return () => {
      cancelled = true;
    };
  }, [qualityName]);

  return chunks;
}
