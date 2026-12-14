import { Button } from '@acme/ui';
export default function Page({ quote }: any) {
  return <main style={{ color: 'var(--color-text)' }}><h1>Portfolio</h1><p>BTC price {quote.price}</p><small>{quote.source} · {quote.asOf}</small><Button>Review</Button></main>;
}
