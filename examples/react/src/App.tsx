export function App({ users, updatedAt }: { users: number; updatedAt: string }) {
  return <main style={{ background: 'var(--color-surface)', color: 'var(--color-text-primary)' }}>
    <h1 className="text-xl font-semibold">Workspace</h1>
    <p className="text-sm" style={{ color: 'var(--color-text-secondary)' }}>
      Active users: {users} · Updated {updatedAt} · Source: product analytics
    </p>
    <a href="#details" className="focus-visible:outline-2">Details</a>
  </main>;
}
