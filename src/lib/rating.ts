export type PlaceRating = {
  overall: number | null;
  visitAvg: number | null;
  foodAvg: number | null;
};

function meanPositive(values: number[]): number | null {
  const rated = values.filter((v) => v > 0);
  if (rated.length === 0) return null;
  return rated.reduce((sum, v) => sum + v, 0) / rated.length;
}

function round1(n: number): number {
  return Math.round(n * 10) / 10;
}

/** overall = 0.4V + 0.6F when both exist; otherwise the available mean. */
export function computePlaceRating(
  visitRatings: number[],
  itemRatings: number[],
): PlaceRating {
  const visitAvg = meanPositive(visitRatings);
  const foodAvg = meanPositive(itemRatings);

  let overall: number | null = null;
  if (visitAvg != null && foodAvg != null) {
    overall = round1(0.4 * visitAvg + 0.6 * foodAvg);
  } else if (visitAvg != null) {
    overall = round1(visitAvg);
  } else if (foodAvg != null) {
    overall = round1(foodAvg);
  }

  return {
    overall,
    visitAvg: visitAvg != null ? round1(visitAvg) : null,
    foodAvg: foodAvg != null ? round1(foodAvg) : null,
  };
}
