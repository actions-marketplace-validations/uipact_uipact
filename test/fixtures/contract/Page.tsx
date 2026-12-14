const ASSETS = [{ symbol: 'BTC', sample: true }];
export function Page() {
  return <main>
    <h1 className="text-white">Title</h1><p className="text-white">Body</p><p className="text-white">Price</p>
    <img className="icon grayscale" alt="" />
    <AssetChip symbol="NVDA" /><AssetChip symbol="NVDA" />
    <button className="focus-visible:border-ring focus-visible:ring-2">Search</button>
    <svg className="sparkline"><polyline points="0,10 10,4 20,8" /></svg>
    <p>BTC price $97,000</p>
  </main>;
}
export function openSettingsDialog() { return null; }
