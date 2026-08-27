export function isDirectCategoryBrowse(params: {
  categoryId?: string | null;
  name?: string | null;
}): boolean {
  return Boolean(params.categoryId?.trim()) && !params.name?.trim();
}

export function formatCategoryResultsLabel(
  count: number,
  categoryName: string,
): string {
  const formattedCount = count.toLocaleString("es-MX");
  const resultWord = count === 1 ? "resultado" : "resultados";
  return `${formattedCount} ${resultWord} para ${categoryName}`;
}
