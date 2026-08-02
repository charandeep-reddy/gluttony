export function Rating({ value }: { value: number }) {
  if (!value || value <= 0) return null;
  return <span className="score">{value}/5</span>;
}
