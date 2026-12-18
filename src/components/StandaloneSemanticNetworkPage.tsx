import { Download } from 'lucide-react';

const TRIPLES: Array<[string, string, string]> = [
  ['Wau Kangkang', 'is_a', 'Traditional Malay Kite'],
  ['Wau Kangkang', 'originates_from', 'Kedah (Jelapang Padi)'],
  ['Kedah (Jelapang Padi)', 'features_open', 'Paddy Fields (Bendang)'],
  ['Kedah (Jelapang Padi)', 'sustains', 'Post-Harvest (Musim Menuai)'],
  ['Wau Kangkang', 'contrasts_with', 'Wau Seri Bulan & Wau Bulan'],
  ['Wau Kangkang', 'celebrated_during', 'Post-Harvest (Musim Menuai)'],
  ['Post-Harvest (Musim Menuai)', 'brings_steady', 'Angin Timur Monsoon'],
  ['Wau Kangkang', 'symbolizes', 'Gratitude & Gotong-Royong'],
  ['Wau Kangkang', 'named_after', 'Splayed Legs (Terkangkang)'],
  ['Splayed Legs (Terkangkang)', 'provides', 'Yaw Flight Stability'],
  ['Wau Kangkang', 'consists_of', 'Upper Wings (Sayap) & Spine'],
  ['Upper Wings (Sayap) & Spine', 'rigged_with', 'Teraju Bridle'],
  ['Teraju Bridle', 'controls', 'Pitch & Wind Balance'],
  ['Wau Kangkang', 'crafted_from', 'Buluh Duri & Buluh Betong'],
  ['Buluh Duri & Buluh Betong', 'shaped_into', 'Upper Wings (Sayap) & Spine'],
  ['Buluh Duri & Buluh Betong', 'cured_by', 'Pond Soaking (Merendam)'],
  ['Buluh Duri & Buluh Betong', 'worked_with', 'Pisau Raut & Cotton Thread'],
  ['Wau Kangkang', 'decorated_with', 'Sobek Floral Carving'],
  ['Sobek Floral Carving', 'applied_using', 'Kertas Wau & Tapioca Starch'],
  ['Wau Kangkang', 'produces_sound_via', 'Busur Humming Bow'],
  ['Busur Humming Bow', 'strung_with', 'Daun Ibus Palm Strip'],
];

export function StandaloneSemanticNetworkPage() {
  return (
    <div className="min-h-screen bg-[#FAF7F0] px-6 py-8 text-[#1C1917]">
      <div className="mx-auto max-w-[1200px] space-y-6">
        <header className="flex flex-wrap items-center justify-between gap-4 border-b border-[#E2D9C8] pb-4">
          <div>
            <h1 className="font-display text-2xl font-semibold text-[#1C1917]">Wau Kangkang Semantic Network</h1>
            <p className="mt-1 text-sm text-[#57534E]">Standalone Knowledge Representation Diagram (20 Concepts · 21 Semantic Relations)</p>
          </div>
          <a href="/wau_kangkang_semantic_network.svg" download="wau_kangkang_semantic_network.svg"
            className="inline-flex items-center gap-2 rounded-lg bg-[#115E59] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#0F4C48]">
            <Download className="h-4 w-4" aria-hidden="true" />
            <span>Download SVG Diagram</span>
          </a>
        </header>

        <div className="overflow-hidden rounded-xl border border-[#E2D9C8] bg-white p-3">
          <img src="/wau_kangkang_semantic_network.svg" alt="Standalone Semantic Network diagram for Wau Kangkang from Kedah" className="h-auto w-full" />
        </div>

        <section className="rounded-xl border border-[#E2D9C8] bg-white p-5">
          <h2 className="font-display text-lg font-semibold text-[#1C1917]">Semantic Network Triples (Subject → Relation → Object)</h2>
          <div className="mt-3 overflow-x-auto">
            <table className="w-full border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-[#E2D9C8] text-[#57534E]">
                  <th className="py-2 pr-4 font-semibold">#</th><th className="py-2 pr-4 font-semibold">Subject Node</th>
                  <th className="py-2 pr-4 font-semibold">Semantic Relation</th><th className="py-2 font-semibold">Object Node</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EFE9DC]">
                {TRIPLES.map(([sub, rel, obj], i) => (
                  <tr key={i}><td className="py-2 pr-4 font-mono text-[#78716C]">{i + 1}</td><td className="py-2 pr-4 font-medium text-[#1C1917]">{sub}</td><td className="py-2 pr-4 font-mono text-[#B45309]">{rel}</td><td className="py-2 text-[#292524]">{obj}</td></tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      </div>
    </div>
  );
}
