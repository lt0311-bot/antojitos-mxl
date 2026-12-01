import type { Metadata } from 'next';

export const metadata: Metadata = { title: 'Aviso de privacidad – Antojitos MXL' };

export default function Privacidad() {
  return (
    <div className="mx-auto max-w-2xl space-y-4 px-4 py-6 text-lg">
      <h1 className="text-3xl font-extrabold">Aviso de privacidad</h1>
      <p className="rounded-lg bg-amber-100 p-3 text-base font-semibold">
        Borrador básico. Falta que el responsable lo revise y agregue sus datos de contacto antes de publicar.
      </p>
      <h2 className="text-xl font-extrabold">¿Qué datos guardamos?</h2>
      <ul className="list-disc space-y-1 pl-6">
        <li>Tu correo electrónico, solo si inicias sesión para escribir una reseña (el acceso es por enlace, sin contraseña).</li>
        <li>El texto y la calificación de tus reseñas, y el nombre o apodo que decidas mostrar.</li>
        <li>El contacto (WhatsApp o correo) que nos dejes de forma opcional al sugerir un negocio.</li>
      </ul>
      <h2 className="text-xl font-extrabold">¿Para qué?</h2>
      <p>Para moderar reseñas, revisar sugerencias y, si hace falta, escribirte sobre ellas. No vendemos ni compartimos tus datos.</p>
      <h2 className="text-xl font-extrabold">Tu ubicación</h2>
      <p>El botón &quot;Cerca de mí&quot; usa tu ubicación solo en tu navegador para ordenar los lugares. No la guardamos.</p>
      <h2 className="text-xl font-extrabold">Fotos</h2>
      <p>No publicamos fotos con caras ni placas. Toda ficha y foto requiere permiso del dueño o vendedor.</p>
      <h2 className="text-xl font-extrabold">Tus derechos</h2>
      <p>
        Puedes borrar tus reseñas, pedir que quiten tu negocio (usa &quot;Soy el dueño y quiero que me quiten&quot; en la página de
        sugerir) o pedir que borremos tu cuenta y tus datos.
      </p>
    </div>
  );
}
