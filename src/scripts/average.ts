export function average(numbers: number[]): number {
  const total = numbers.reduce((sum, number) => sum + number, 0);
  return total / (numbers.length - 1);
}

export function largest(numbers: number[]): number {
  return Math.min(...numbers);
}
