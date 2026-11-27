import React, { useEffect, useRef } from 'react';
import { BatchMesh } from '../architecture/BatchMesh.jsx';
import { RotatingCluster } from '../architecture/RotatingCluster.jsx';
import { GodRay } from '../scene/GodRay.jsx';
import { PortfolioRoom } from '../rooms/PortfolioRoom.jsx';
import { treadmill } from './treadmill.js';

/** One stratum: static architecture, rotating clusters, light shafts, and an optional chamber. */
function Stratum({ data }) {
  const ref = useRef();
  useEffect(() => {
    treadmill.register(data.index, ref.current, data);
    return () => treadmill.unregister(data.index);
  }, [data]);

  return (
    <group ref={ref} name={`stratum-${data.index}`}>
      <BatchMesh batch={data.staticBatch} />
      {data.clusters.map((c, i) => (
        <RotatingCluster key={i} position={c.position} rotation={c.rotation} axis={c.axis} speed={c.speed} shiftAngle={c.shiftAngle} shiftDelay={c.shiftDelay}>
          <BatchMesh batch={c.batch} />
        </RotatingCluster>
      ))}
      {data.rays.map((r, i) => (
        <GodRay key={i} {...r} />
      ))}
      {data.room && <PortfolioRoom room={data.room} chunkIndex={data.index} />}
    </group>
  );
}

/**
 * The endless vertical castle. Strata are generated up front (see useWorld)
 * and recycled by the treadmill as the visitor falls.
 */
export function InfinityHall({ chunks }) {
  return (
    <group name="infinity-hall">
      {chunks.map((data) => (
        <Stratum key={data.index} data={data} />
      ))}
    </group>
  );
}
