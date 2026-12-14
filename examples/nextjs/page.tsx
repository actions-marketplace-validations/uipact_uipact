import { Button } from '@acme/ui';
export default function Page({ metrics }: any) {
  return <main style={{ color: 'var(--color-text)' }}><h1>Workspace</h1><p>Active users {metrics.activeUsers}</p><small>{metrics.period} · updated {metrics.updatedAt}</small><Button>Review</Button></main>;
}
