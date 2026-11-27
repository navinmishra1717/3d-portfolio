import React, { Suspense } from 'react';
import { Clone, useGLTF } from '@react-three/drei';
import { ErrorBoundary } from '../ui/ErrorBoundary.jsx';

function GLBModel({ url, ...props }) {
  const { scene } = useGLTF(url);
  return <Clone object={scene} {...props} />;
}

/**
 * Drop-in slot for an optional GLB (e.g. exported from Blender).
 * - No url → renders the procedural fallback.
 * - Loading → renders the fallback until the model is ready.
 * - Missing / broken file → logs once and keeps the fallback (never crashes the scene).
 */
export function ModelSlot({ url, fallback = null, ...props }) {
  if (!url) return fallback;
  return (
    <ErrorBoundary fallback={fallback}>
      <Suspense fallback={fallback}>
        <GLBModel url={url} {...props} />
      </Suspense>
    </ErrorBoundary>
  );
}
