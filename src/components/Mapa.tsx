'use client';
// Mapa Leaflet genérico. Se importa SIEMPRE con dynamic(..., { ssr: false }).
import L from 'leaflet';
import { useEffect } from 'react';
import { Circle, MapContainer, Marker, Polyline, Popup, TileLayer, useMap } from 'react-leaflet';
import { MEXICALI_CENTRO } from '@/lib/config';

export interface PuntoMapa {
  id: string;
  lat: number;
  lng: number;
  emoji?: string;
  numero?: number;
  aproximada?: boolean;
  titulo: string;
  subtitulo?: string;
  href: string;
}

interface Props {
  puntos: PuntoMapa[];
  linea?: [number, number][]; // [lat, lng]
  color?: string;
  usuario?: { lat: number; lng: number } | null;
  ajustar?: boolean; // encuadrar todos los puntos
  altura?: string;
}

function icono(p: PuntoMapa) {
  const html =
    p.numero !== undefined
      ? `<div class="pin pin-num" aria-hidden="true">${p.numero}</div>`
      : `<div class="pin" aria-hidden="true">${p.emoji ?? '🍽️'}</div>`;
  return L.divIcon({ html, className: '', iconSize: [36, 36], iconAnchor: [18, 18], popupAnchor: [0, -16] });
}

function Encuadre({ puntos, usuario, ajustar }: Pick<Props, 'puntos' | 'usuario' | 'ajustar'>) {
  const map = useMap();
  useEffect(() => {
    if (usuario) {
      map.flyTo([usuario.lat, usuario.lng], 15);
    } else if (ajustar && puntos.length > 0) {
      map.fitBounds(L.latLngBounds(puntos.map((p) => [p.lat, p.lng] as [number, number])), { padding: [40, 40], maxZoom: 16 });
    }
  }, [map, puntos, usuario, ajustar]);
  return null;
}

export default function Mapa({ puntos, linea, color = '#B91C1C', usuario, ajustar, altura = '100%' }: Props) {
  return (
    <MapContainer
      center={[MEXICALI_CENTRO.lat, MEXICALI_CENTRO.lng]}
      zoom={12}
      scrollWheelZoom={false}
      style={{ height: altura, width: '100%' }}
      aria-label="Mapa de Mexicali"
    >
      <TileLayer
        attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
        url="https://tile.openstreetmap.org/{z}/{x}/{y}.png"
        crossOrigin=""
      />
      <Encuadre puntos={puntos} usuario={usuario} ajustar={ajustar} />
      {linea && linea.length > 1 && <Polyline positions={linea} pathOptions={{ color, weight: 5, opacity: 0.85 }} />}
      {usuario && <Circle center={[usuario.lat, usuario.lng]} radius={60} pathOptions={{ color: '#1d4ed8', fillOpacity: 0.5 }} />}
      {puntos.map((p) => {
        const popup = (
          <Popup>
            <strong>{p.titulo}</strong>
            {p.subtitulo && <div>{p.subtitulo}</div>}
            <a href={p.href} style={{ color: '#7f1d1d', fontWeight: 700 }}>
              Ver ficha
            </a>
          </Popup>
        );
        return p.aproximada ? (
          <Circle key={p.id} center={[p.lat, p.lng]} radius={150} pathOptions={{ color, fillOpacity: 0.3 }}>
            {popup}
          </Circle>
        ) : (
          <Marker key={p.id} position={[p.lat, p.lng]} icon={icono(p)} title={p.titulo} keyboard>
            {popup}
          </Marker>
        );
      })}
    </MapContainer>
  );
}
