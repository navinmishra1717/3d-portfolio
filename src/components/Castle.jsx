import React, { useEffect, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { Float } from '@react-three/drei';
import * as THREE from 'three';
import gsap from 'gsap';
import { rooms } from '../data.js';

function Lantern({ position, color = '#ffb45f' }) {
  const ref = useRef();
  useFrame(({ clock }) => {
    if (ref.current) ref.current.material.emissiveIntensity = 1.2 + Math.sin(clock.elapsedTime * 2.2 + position[1]) * 0.35;
  });
  return <mesh ref={ref} position={position}>
    <sphereGeometry args={[0.16, 16, 16]} />
    <meshStandardMaterial color={color} emissive={color} emissiveIntensity={1.3} />
    <pointLight color={color} intensity={1.4} distance={5} />
  </mesh>;
}

function RoomPortal({ room, onApproach }) {
  const group = useRef();
  useEffect(() => {
    if (!group.current) return;
    gsap.to(group.current.rotation, { y: Math.PI * 2, duration: 38, repeat: -1, ease: 'none' });
  }, []);
  return <group ref={group} position={room.position}>
    <mesh onClick={() => onApproach(room)} position={[0, 0, 0]}>
      <boxGeometry args={[3.1, 2.3, 0.35]} />
      <meshStandardMaterial color="#17131b" metalness={0.45} roughness={0.55} emissive={room.color} emissiveIntensity={0.22} />
    </mesh>
    <mesh position={[0, 0, 0.22]}>
      <planeGeometry args={[2.65, 1.85]} />
      <meshBasicMaterial color={room.color} transparent opacity={0.10} side={THREE.DoubleSide} />
    </mesh>
    {[[-1.45,-1.05,0],[1.45,-1.05,0],[-1.45,1.05,0],[1.45,1.05,0]].map((p,i)=>
      <Lantern key={i} position={p} color={room.color} />
    )}
    <mesh position={[0, 1.45, 0]}>
      <boxGeometry args={[3.7, 0.12, 0.6]} />
      <meshStandardMaterial color="#6d4934" metalness={0.25} />
    </mesh>
    <mesh position={[0, -1.45, 0]}>
      <boxGeometry args={[3.7, 0.12, 0.6]} />
      <meshStandardMaterial color="#6d4934" metalness={0.25} />
    </mesh>
    <pointLight position={[0,0,1.5]} color={room.color} intensity={2.2} distance={8} />
  </group>;
}

function FloatingArchitecture() {
  const group = useRef();
  useEffect(() => {
    if (!group.current) return;
    gsap.to(group.current.rotation, { z: 0.035, duration: 5, yoyo: true, repeat: -1, ease: 'sine.inOut' });
  }, []);
  const floors = Array.from({length: 15}, (_,i) => ({
    y: -i * 4.5 - 4,
    x: i % 2 ? 5.8 : -5.8,
    rot: i % 2 ? -0.16 : 0.16
  }));
  return <group ref={group}>
    {floors.map((f,i)=><group key={i} position={[f.x,f.y,0]} rotation={[0,0,f.rot]}>
      <mesh>
        <boxGeometry args={[5.4,0.22,5.2]} />
        <meshStandardMaterial color={i%2?'#392b29':'#49332c'} roughness={0.85} />
      </mesh>
      <mesh position={[0,1.35,-2.45]}>
        <boxGeometry args={[5.4,2.7,0.18]} />
        <meshStandardMaterial color="#211a20" roughness={0.9} />
      </mesh>
      <Lantern position={[-2.1,1.1,1.2]} />
      <Lantern position={[2.1,1.1,1.2]} color="#e6a9a0" />
    </group>)}
  </group>;
}

export default function Castle({ onApproach }) {
  return <>
    <color attach="background" args={['#08070c']} />
    <fog attach="fog" args={['#100d17', 9, 78]} />
    <ambientLight intensity={0.55} />
    <directionalLight position={[5,8,5]} intensity={1.1} color="#b7a4ff" />
    <FloatingArchitecture />
    {rooms.map(room => <RoomPortal key={room.id} room={room} onApproach={onApproach} />)}
    <mesh position={[0,-34,-12]} rotation={[0,0,0]}>
      <planeGeometry args={[70,100]} />
      <meshBasicMaterial color="#09070d" />
    </mesh>
    {Array.from({length:90},(_,i)=><Float key={i} speed={0.5+(i%4)*0.2} floatIntensity={0.5}>
      <mesh position={[(Math.sin(i*91)*10), -((i*7)%68), (Math.cos(i*37)*8)]}>
        <octahedronGeometry args={[0.035+(i%3)*0.018]} />
        <meshBasicMaterial color={i%3?'#b78a63':'#9b8bd2'} transparent opacity={0.65} />
      </mesh>
    </Float>)}
  </>;
}