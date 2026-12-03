'use client';
import { useEffect } from 'react';

/** Registra el service worker (solo en producción: en desarrollo estorbaría con el caché). */
export default function RegistrarSW() {
  useEffect(() => {
    if (process.env.NODE_ENV !== 'production' || !('serviceWorker' in navigator)) return;
    // Versión por deploy: al cambiar, el navegador instala el SW nuevo y estrena caché.
    const version = process.env.NEXT_PUBLIC_VERSION ?? 'local';
    navigator.serviceWorker.register(`/sw.js?v=${encodeURIComponent(version)}`).catch((e) => console.error('No se registró el service worker', e));
  }, []);
  return null;
}
