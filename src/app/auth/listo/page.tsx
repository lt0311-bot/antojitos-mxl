import type { Metadata } from 'next';
import SesionListo from '@/components/SesionListo';

export const metadata: Metadata = { title: 'Iniciando sesión – Antojitos MXL', robots: { index: false } };

export default function AuthListo() {
  return <SesionListo />;
}
