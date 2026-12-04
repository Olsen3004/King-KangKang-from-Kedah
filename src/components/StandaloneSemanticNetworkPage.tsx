import React, { useState } from 'react';
import { Download } from 'lucide-react';
import { ChatLanguage } from '../types/chat';

const SEMANTIC_TRIPLES = [
  {
    subject: 'Wau Kangkang',
    subjectMs: 'Wau Kangkang',
    relation: 'is_a',
    relationMs: 'ialah_sejenis',
    object: 'Traditional Malay Kite',
    objectMs: 'Wau Tradisional Melayu',
  },
  {
    subject: 'Wau Kangkang',
    subjectMs: 'Wau Kangkang',
    relation: 'originates_from',
    relationMs: 'berasal_dari',
    object: 'Kedah (Jelapang Padi)',
    objectMs: 'Kedah (Jelapang Padi)',
  },
  {
    subject: 'Kedah (Jelapang Padi)',
    subjectMs: 'Kedah (Jelapang Padi)',
    relation: 'features_open',
    relationMs: 'mempunyai_kawasan_lapang',
    object: 'Paddy Fields (Bendang)',
    objectMs: 'Sawah Padi (Bendang)',
  },
  {
    subject: 'Kedah (Jelapang Padi)',
    subjectMs: 'Kedah (Jelapang Padi)',
    relation: 'sustains',
    relationMs: 'menyokong_tradisi',
    object: 'Post-Harvest (Musim Menuai)',
    objectMs: 'Selepas Menuai (Musim Menuai)',
  },
  {
    subject: 'Wau Kangkang',
    subjectMs: 'Wau Kangkang',
    relation: 'contrasts_with',
    relationMs: 'berbeza_dengan',
    object: 'Wau Seri Bulan & Wau Bulan',
    objectMs: 'Wau Seri Bulan & Wau Bulan',
  },
  {
    subject: 'Wau Kangkang',
    subjectMs: 'Wau Kangkang',
    relation: 'celebrated_during',
    relationMs: 'diraikan_semasa',
    object: 'Post-Harvest (Musim Menuai)',
    objectMs: 'Selepas Menuai (Musim Menuai)',
  },
  {
    subject: 'Post-Harvest (Musim Menuai)',
    subjectMs: 'Selepas Menuai (Musim Menuai)',
    relation: 'brings_steady',
    relationMs: 'membawa_tiupan',
    object: 'Angin Timur Monsoon',
    objectMs: 'Monsun Angin Timur',
  },
  {
    subject: 'Wau Kangkang',
    subjectMs: 'Wau Kangkang',
    relation: 'symbolizes',
    relationMs: 'melambangkan',
    object: 'Gratitude & Gotong-Royong',
    objectMs: 'Kesyukuran & Gotong-Royong',
  },
  {
    subject: 'Wau Kangkang',
    subjectMs: 'Wau Kangkang',
    relation: 'named_after',
    relationMs: 'dinamakan_sempena',
    object: 'Splayed Legs (Terkangkang)',
    objectMs: 'Kaki Terbuka (Terkangkang)',
  },
  {
    subject: 'Splayed Legs (Terkangkang)',
    subjectMs: 'Kaki Terbuka (Terkangkang)',
    relation: 'provides',
    relationMs: 'memberi',
    object: 'Yaw Flight Stability',
    objectMs: 'Kestabilan Olengan Penerbangan',
  },
  {
    subject: 'Wau Kangkang',
    subjectMs: 'Wau Kangkang',
    relation: 'consists_of',
    relationMs: 'terdiri_daripada',
    object: 'Upper Wings (Sayap) & Spine',
    objectMs: 'Sayap Atas & Tulang Belakang',
  },
  {
    subject: 'Upper Wings (Sayap) & Spine',
    subjectMs: 'Sayap Atas & Tulang Belakang',
    relation: 'rigged_with',
    relationMs: 'diikat_dengan',
    object: 'Teraju Bridle',
    objectMs: 'Tali Teraju',
  },
  {
    subject: 'Teraju Bridle',
    subjectMs: 'Tali Teraju',
    relation: 'controls',
    relationMs: 'mengawal',
    object: 'Pitch & Wind Balance',
    objectMs: 'Dongakan & Imbangan Angin',
  },
  {
    subject: 'Wau Kangkang',
    subjectMs: 'Wau Kangkang',
    relation: 'crafted_from',
    relationMs: 'diperbuat_daripada',
    object: 'Buluh Duri & Buluh Betong',
    objectMs: 'Buluh Duri & Buluh Betong',
  },
  {
    subject: 'Buluh Duri & Buluh Betong',
    subjectMs: 'Buluh Duri & Buluh Betong',
    relation: 'shaped_into',
    relationMs: 'dibentuk_menjadi',
    object: 'Upper Wings (Sayap) & Spine',
    objectMs: 'Sayap Atas & Tulang Belakang',
  },
  {
    subject: 'Buluh Duri & Buluh Betong',
    subjectMs: 'Buluh Duri & Buluh Betong',
    relation: 'cured_by',
    relationMs: 'dirawat_melalui',
    object: 'Pond Soaking (Merendam)',
    objectMs: 'Rendaman Kolam (Merendam)',
  },
  {
    subject: 'Buluh Duri & Buluh Betong',
    subjectMs: 'Buluh Duri & Buluh Betong',
    relation: 'worked_with',
    relationMs: 'diraut_menggunakan',
    object: 'Pisau Raut & Cotton Thread',
    objectMs: 'Pisau Raut & Benang Kapas',
  },
  {
    subject: 'Wau Kangkang',
    subjectMs: 'Wau Kangkang',
    relation: 'decorated_with',
    relationMs: 'dihiasi_dengan',
    object: 'Sobek Floral Carving',
    objectMs: 'Ukiran Bunga Sobek',
  },
  {
    subject: 'Sobek Floral Carving',
    subjectMs: 'Ukiran Bunga Sobek',
    relation: 'applied_using',
    relationMs: 'ditampal_menggunakan',
    object: 'Kertas Wau & Tapioca Starch',
    objectMs: 'Kertas Wau & Gam Tepung Ubi',
  },
  {
    subject: 'Wau Kangkang',
    subjectMs: 'Wau Kangkang',
    relation: 'produces_sound_via',
    relationMs: 'menghasilkan_bunyi_melalui',
    object: 'Busur Humming Bow',
    objectMs: 'Busur Berdengung',
  },
  {
    subject: 'Busur Humming Bow',
    subjectMs: 'Busur Berdengung',
    relation: 'strung_with',
    relationMs: 'direntang_dengan',
    object: 'Daun Ibus Palm Strip',
    objectMs: 'Jalur Daun Ibus',
  },
];

export function StandaloneSemanticNetworkPage() {
  const [language, setLanguage] = useState<ChatLanguage>(() => {
    try {
      return localStorage.getItem('king_kangkang_language') === 'ms' ? 'ms' : 'en';
    } catch {
      return 'en';
    }
  });
  const isMs = language === 'ms';

  const handleLanguage = (lang: ChatLanguage) => {
    setLanguage(lang);
    try {
      localStorage.setItem('king_kangkang_language', lang);
    } catch {
      // Ignore storage failures
    }
  };

  return (
    <div className="min-h-screen bg-[#FAF7F0] px-6 py-8 text-[#1C1917]">
      <div className="mx-auto max-w-[1200px] space-y-6">
        <header className="flex flex-wrap items-center justify-between gap-4 border-b border-[#E2D9C8] pb-4">
          <div>
            <h1 className="font-display text-2xl font-semibold text-[#1C1917]">
              {isMs ? 'Rangkaian Semantik Wau Kangkang' : 'Wau Kangkang Semantic Network'}
            </h1>
            <p className="mt-1 text-sm text-[#57534E]">
              {isMs
                ? 'Rajah Perwakilan Pengetahuan Kendiri (20 Konsep · 21 Hubungan Semantik)'
                : 'Standalone Knowledge Representation Diagram (20 Concepts · 21 Semantic Relations)'}
            </p>
          </div>
          <div className="flex items-center gap-3">
            <div
              role="group"
              aria-label={isMs ? 'Bahasa halaman' : 'Page language'}
              className="inline-flex rounded-lg border border-[#D6CEBE] bg-[#EFE9DC] p-0.5"
            >
              <button
                type="button"
                aria-pressed={language === 'en'}
                onClick={() => handleLanguage('en')}
                className={`rounded-md px-2.5 py-1.5 text-xs font-semibold transition-colors ${
                  language === 'en'
                    ? 'bg-white text-[#115E59] shadow-sm'
                    : 'text-[#57534E] hover:text-[#1C1917]'
                }`}
              >
                EN
              </button>
              <button
                type="button"
                aria-pressed={language === 'ms'}
                onClick={() => handleLanguage('ms')}
                className={`rounded-md px-2.5 py-1.5 text-xs font-semibold transition-colors ${
                  language === 'ms'
                    ? 'bg-white text-[#115E59] shadow-sm'
                    : 'text-[#57534E] hover:text-[#1C1917]'
                }`}
              >
                BM
              </button>
            </div>
            <a
              href="/wau_kangkang_semantic_network.svg"
              download="wau_kangkang_semantic_network.svg"
              className="inline-flex items-center gap-2 rounded-lg bg-[#115E59] px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[#0F4C48]"
            >
              <Download className="h-4 w-4" aria-hidden="true" />
              <span>{isMs ? 'Muat Turun Rajah SVG' : 'Download SVG Diagram'}</span>
            </a>
          </div>
        </header>

        <div className="overflow-hidden rounded-xl border border-[#E2D9C8] bg-white p-3">
          <img
            src="/wau_kangkang_semantic_network.svg"
            alt={
              isMs
                ? 'Rajah Rangkaian Semantik kendiri untuk Wau Kangkang dari Kedah'
                : 'Standalone Semantic Network diagram for Wau Kangkang from Kedah'
            }
            className="h-auto w-full"
          />
        </div>

        <section className="rounded-xl border border-[#E2D9C8] bg-white p-5">
          <h2 className="font-display text-lg font-semibold text-[#1C1917]">
            {isMs
              ? 'Triplet Rangkaian Semantik (Subjek → Hubungan → Objek)'
              : 'Semantic Network Triples (Subject → Relation → Object)'}
          </h2>
          <div className="mt-3 overflow-x-auto">
            <table className="w-full border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-[#E2D9C8] text-[#57534E]">
                  <th className="py-2 pr-4 font-semibold">#</th>
                  <th className="py-2 pr-4 font-semibold">
                    {isMs ? 'Nod Subjek' : 'Subject Node'}
                  </th>
                  <th className="py-2 pr-4 font-semibold">
                    {isMs ? 'Hubungan Semantik' : 'Semantic Relation'}
                  </th>
                  <th className="py-2 font-semibold">{isMs ? 'Nod Objek' : 'Object Node'}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EFE9DC]">
                {SEMANTIC_TRIPLES.map((row, idx) => (
                  <tr key={idx}>
                    <td className="py-2 pr-4 font-mono text-[#78716C]">{idx + 1}</td>
                    <td className="py-2 pr-4 font-medium text-[#1C1917]">
                      {isMs ? row.subjectMs : row.subject}
                    </td>
                    <td className="py-2 pr-4 font-mono text-[#B45309]">
                      {isMs ? row.relationMs : row.relation}
                    </td>
                    <td className="py-2 text-[#292524]">
                      {isMs ? row.objectMs : row.object}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      </div>
    </div>
  );
}
