import React, { useEffect, useRef } from 'react';
import { BatchMesh } from '../architecture/BatchMesh.jsx';
import { RotatingCluster } from '../architecture/RotatingCluster.jsx';
import { GodRay } from '../scene/GodRay.jsx';
import { PortfolioRoom } from '../rooms/PortfolioRoom.jsx';
import { roomInChunk } from '../rooms/roomDefs.js';
import { useStore } from '../state/store.js';
import { treadmill } from './treadmill.js';
import { worldFrame } from './worldFrame.js';

/** One stratum: static architecture, rotating clusters, light shafts, and the chamber in its slot. */
function Stratum({ data, room }) {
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
      {room && <PortfolioRoom key={room.id} room={room} slotIndex={data.slot?.index} />}
    </group>
  );
}

/**
 * The endless vertical castle. Strata are generated up front (see useWorld)
 * and recycled by the treadmill as the visitor falls. Chambers are looked up
 * per stratum so a reshuffle simply re-renders them in their new slots.
 */
export function InfinityHall({ chunks }) {
  useStore((s) => s.layoutVersion); // re-render on reshuffle
  return (
    <group name="infinity-hall">
      {chunks.map((data) => (
        <Stratum key={data.index} data={data} room={roomInChunk(data.index)} />
      ))}
    </group>
  );
}

/** Everything architectural turns together inside this group (rotation set by the controller). */
export function WorldFrame({ children }) {
  return (
    <group ref={(g) => (worldFrame.group = g)} name="world-frame">
      {children}
    </group>
  );
}
