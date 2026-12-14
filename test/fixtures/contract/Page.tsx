const ITEMS = [{ code: 'ABC', sample: true }];
export function Page() {
  return <main>
    <h1 className="text-white">Title</h1><p className="text-white">Body</p><p className="text-white">Value</p><p className="text-white">Label</p>
    <img className="icon grayscale" alt="" />
    <Tag id="ABC" /><Tag id="ABC" />
    <button className="focus-visible:border-ring focus-visible:ring-2">Search</button>
    <svg className="chart"><polyline points="0,10 10,4 20,8" /></svg>
    <p>ABC value $97,000</p>
  </main>;
}
export function openAccountDialog() { return null; }
