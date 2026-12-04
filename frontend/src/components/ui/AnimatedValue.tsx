import { useCountUp } from '../../hooks/useReveal';

/**
 * Counts up the first number in a formatted value ("$59.3M", "42 of 50", "82%"), keeping the
 * text around it and the original decimals. Screen readers get the final value straight away.
 */
export function AnimatedValue({ value, start }: { value: string; start: boolean }) {
  const match = value.match(/\d[\d,]*(?:\.\d+)?/);
  const target = match ? Number(match[0].replace(/,/g, '')) : 0;
  const current = useCountUp(target, start);
  if (!match) return <>{value}</>;

  const decimals = match[0].split('.')[1]?.length ?? 0;
  const text = current.toLocaleString('en-US', { minimumFractionDigits: decimals, maximumFractionDigits: decimals, useGrouping: match[0].includes(',') });
  const i = match.index!;
  return (
    <>
      <span className="sr-only">{value}</span>
      <span aria-hidden>{value.slice(0, i)}{text}{value.slice(i + match[0].length)}</span>
    </>
  );
}
