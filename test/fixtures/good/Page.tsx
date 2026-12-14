import { Button } from '@acme/ui';
export function Page({ price, source, asOf }: any) {
  return <main style={{ color: 'var(--color-text)' }}><Button>Continue</Button><p>BTC price {price}</p><small>{source} · {asOf}</small></main>;
}
