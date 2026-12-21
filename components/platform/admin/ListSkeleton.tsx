// What an admin screen shows the instant it is tapped, while its data comes:
// a search bar and rows, the shape most of them have.
export default function ListSkeleton() {
  return (
    <div className="rp-stack tight" role="status" aria-label="Cargando">
      <div className="rp-skeleton" style={{ minHeight: 52, borderRadius: 999 }} />
      <div className="rp-admin-skeleton">
        {[0, 1, 2, 3, 4, 5].map((row) => (
          <div key={row}>
            <i style={{ width: 52 - (row % 3) * 9 + "%" }} />
            <i style={{ width: 34 + (row % 2) * 12 + "%" }} />
          </div>
        ))}
      </div>
    </div>
  );
}
