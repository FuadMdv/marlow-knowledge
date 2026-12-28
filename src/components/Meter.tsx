/** A number, and a bar that shows it next to the largest one of the list. */
export const Meter = ({ value, most }: { value: number; most: number }) => (
  <span className="meter"><b>{value}</b><span><i style={{ width: `${(value / Math.max(most, 1)) * 100}%` }} /></span></span>
);
