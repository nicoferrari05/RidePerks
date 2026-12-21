// Supabase answers at most 1000 rows per request, whatever .limit() says,
// and doesn't report that it cut the list: totals and files came out short
// with no error. This reads a query page by page until there is nothing
// left. The query must have a fixed order that ends in a unique column, or
// a row could repeat or go missing between pages.
//
//   const { data, error } = await allRows((from, to) =>
//     db.from("rp_points").select("points").eq("driver_id", id).order("id").range(from, to));

const PAGE = 1000;

type Page<T> = PromiseLike<{ data: T[] | null; error: { message: string } | null }>;

export async function allRows<T>(
  page: (from: number, to: number) => Page<T>,
  /** A stop for a query that would never end, not a limit to rely on. */
  max = 200_000,
): Promise<{ data: T[]; error: null } | { data: null; error: { message: string } }> {
  const rows: T[] = [];
  while (rows.length < max) {
    const { data, error } = await page(rows.length, rows.length + PAGE - 1);
    if (error) return { data: null, error };
    if (!data?.length) break;
    rows.push(...data);
    if (data.length < PAGE) break;
  }
  return { data: rows, error: null };
}
