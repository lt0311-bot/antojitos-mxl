export default function Estrellas({ valor, total }: { valor: number | null; total?: number }) {
  if (valor === null) return <span className="text-stone-700">Aún sin reseñas</span>;
  return (
    <span aria-label={`Calificación ${valor} de 5${total !== undefined ? `, ${total} reseñas` : ''}`}>
      <span aria-hidden="true">★ {valor.toFixed(1)}</span>
      {total !== undefined && <span aria-hidden="true" className="text-stone-700"> ({total})</span>}
    </span>
  );
}
