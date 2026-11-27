import React, { useEffect, useMemo } from 'react';
import { ArchBatch } from './ArchBatch.js';

/** Renders an ArchBatch as one InstancedMesh per material kind. */
export function BatchMesh({ batch, castShadow = false, receiveShadow = false }) {
  const meshes = useMemo(() => batch.toMeshes({ castShadow, receiveShadow }), [batch, castShadow, receiveShadow]);
  useEffect(() => () => meshes.forEach((m) => m.dispose()), [meshes]);
  return (
    <>
      {meshes.map((m) => (
        <primitive key={m.uuid} object={m} />
      ))}
    </>
  );
}

/** Build a batch once from a builder function and stable params. */
export function useBatch(build, deps) {
  // eslint-disable-next-line react-hooks/exhaustive-deps
  return useMemo(() => {
    const b = new ArchBatch();
    build(b);
    return b;
  }, deps);
}
