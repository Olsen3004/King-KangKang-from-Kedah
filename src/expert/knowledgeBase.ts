export interface SemanticNode {
  id: string;
  label: string;
  malayTerm?: string;
  category: 'core' | 'origin' | 'culture' | 'anatomy' | 'craft' | 'acoustics';
  summary: string;
  facts: string[];
  x: number;
  y: number;
}

export interface SemanticEdge {
  id: string;
  from: string;
  to: string;
  relation: string;
}

export interface DiagnosticRule {
  id: string;
  title: string;
  malayTitle?: string;
  symptomKeywords: string[];
  conditionLabel: string;
  rootCause: string;
  malayRootCause?: string;
  remedySteps: string[];
  malayRemedySteps?: string[];
  relatedNodeIds: string[];
}

export interface AnatomyPart {
  id: string;
  name: string;
  malayName: string;
  role: string;
  malayRole: string;
  material: string;
  malayMaterial: string;
  craftDetail: string;
  malayCraftDetail: string;
  nodeId: string;
  cx: number;
  cy: number;
}

export interface CraftStage {
  step: number;
  title: string;
  malayTitle: string;
  duration: string;
  malayDuration: string;
  summary: string;
  malaySummary: string;
  tools: string[];
}

export const SEMANTIC_NODES: SemanticNode[] = [
  {
    id: 'wau_kangkang', label: 'Wau Kangkang', malayTerm: 'Wau Kangkang (Kedah)', category: 'core', x: 340, y: 220,
    summary: 'Prized traditional Malay heritage kite from Kedah with broad upper wings, narrow waist, and wide-splayed twin lower legs.',
    facts: [
      'Recognized alongside Wau Seri Bulan and Wau Jala Budi as one of Kedah’s signature traditional kites.',
      'Named after its wide-legged ("terkangkang") lower tail lobes that give it an unmistakable striding silhouette.',
      'Balances aerodynamic lift from arched upper wings with directional yaw drag across its twin lower legs.',
    ],
  },
  {
    id: 'kedah_heritage', label: 'Kedah Paddy Plains', malayTerm: 'Jelapang Padi Kedah', category: 'origin', x: 115, y: 95,
    summary: 'Born across the open rice-growing plains ("bendang") of Kedah in northern Peninsular Malaysia.',
    facts: [
      'Kedah is Malaysia’s "Rice Bowl" (Jelapang Padi); unobstructed flat fields create steady laminar wind corridors.',
      'Oral heritage links Wau Kangkang to farming villages in Kota Setar, Kubang Pasu, and Yan.',
      'Historically flown by village artisans and under northern royal Malay patronage.',
    ],
  },
  {
    id: 'kangkang_stance', label: 'Splayed-Leg Silhouette', malayTerm: 'Bentuk Terkangkang', category: 'anatomy', x: 340, y: 65,
    summary: 'Malay "kangkang" means wide-legged or straddling apart, describing the split lower twin tail lobes.',
    facts: [
      'Unlike Wau Bulan’s closed crescent tail, Wau Kangkang splits below the waist into two outward-curving legs.',
      'Splayed legs act as dual vertical stabilizers through shifting paddy-field breezes.',
      'Evokes grounded poise, vitality, and playful rural Kedah folk character.',
    ],
  },
  {
    id: 'harvest_culture', label: 'Post-Harvest Celebration', malayTerm: 'Musim Menuai & Angin Timur', category: 'culture', x: 565, y: 95,
    summary: 'Flown after rice harvest when steady east monsoon winds ("Angin Timur") sweep Kedah’s golden fields.',
    facts: [
      'Marks communal thanksgiving for harvest yield and post-harvest leisure.',
      'Neighbours gather in "gotong-royong" spirit judging altitude, stillness, carving beauty, and busur hum.',
      'Symbolizes harmony between craftsmanship, wind, and agricultural rhythm.',
    ],
  },
  {
    id: 'buluh_duri', label: 'Buluh Duri & Curing', malayTerm: 'Buluh Duri & Merendam', category: 'craft', x: 115, y: 235,
    summary: 'Bamboo framework using rigid Buluh Duri for spine and flexible Buluh Betong or Minyak for curved wings.',
    facts: [
      'Mature bamboo is soaked ("direndam") in muddy pond water for 1 to 2 weeks to leach starches and sugars.',
      'Soaking deters powder-post beetles ("bubuk") and improves long-term flexibility.',
      'Shaved with a curved "pisau raut" until both wings balance level on a single fingertip.',
    ],
  },
  {
    id: 'sayap_frame', label: 'Arched Wings & Spine', malayTerm: 'Sayap, Tulang Belakang & Pinggang', category: 'anatomy', x: 165, y: 370,
    summary: 'Load-bearing skeleton with central spine ("tulang belakang"), upper wings ("sayap"), and pinched waist ("pinggang").',
    facts: [
      'Joints are lashed strictly with waxed cotton thread ("benang")—never nails.',
      'Left and right wing curvature must match within millimetres to prevent spinning.',
      'Gentle dihedral wing arch provides natural roll stability.',
    ],
  },
  {
    id: 'busur_bow', label: 'Busur Humming Bow', malayTerm: 'Busur / Dengung Wau', category: 'acoustics', x: 575, y: 235,
    summary: 'Curved bamboo bow strung with cured palm frond ("daun ibus") behind the neck that sings in wind.',
    facts: [
      'Aeroelastic vibration of the taut "daun ibus" ribbon creates a resonant hum ("berdengung").',
      'Tukang Wau tune pitch by scraping the middle thickness of the palm ribbon.',
      'A clear distant hum signals a masterfully balanced wau aloft.',
    ],
  },
  {
    id: 'sobek_motifs', label: 'Sobek Paper Carving', malayTerm: 'Seni Ukiran Sobek & Kertas Wau', category: 'craft', x: 525, y: 375,
    summary: 'Layered symmetrical floral paper cutouts carved freehand and pasted with tapioca starch.',
    facts: [
      'Classic motifs include Awan Larat, Bunga Ketumbit, and Pucuk Rebung.',
      'Folded glazed "kertas wau" is carved symmetrically so both wings mirror cleanly.',
      'Adhered with cooked tapioca starch ("gam tepung ubi") drying drum-taut.',
    ],
  },
  {
    id: 'teraju_bridle', label: 'Teraju Bridle & Flight', malayTerm: 'Ikatan Teraju & Imbangan', category: 'acoustics', x: 340, y: 395,
    summary: 'Multi-point bridle string along the spine governing pitch angle and wind stability.',
    facts: [
      'Shifting the tow knot upward handles strong gusts; shifting lower increases lift in light wind.',
      'Faulty teraju balance is the top cause of nose-diving or wild oscillation.',
    ],
  },
  {
    id: 'wau_comparison', label: 'Kedah Wau Family', malayTerm: 'Wau Seri Bulan & Jala Budi', category: 'origin', x: 195, y: 155,
    summary: 'Contrast between Wau Kangkang, Kelantan’s Wau Bulan, Kedah’s Wau Seri Bulan, and Wau Jala Budi.',
    facts: [
      'Wau Bulan features a wide crescent tail; Wau Kangkang splits into two open, splayed legs.',
      'Wau Seri Bulan has sharper wingtips; Wau Jala Budi resembles a spreading fishing net or leaf.',
    ],
  },
];

export const SEMANTIC_EDGES: SemanticEdge[] = [
  { id: 'e1', from: 'wau_kangkang', to: 'kedah_heritage', relation: 'originates_from' },
  { id: 'e2', from: 'wau_kangkang', to: 'kangkang_stance', relation: 'named_after' },
  { id: 'e3', from: 'wau_kangkang', to: 'harvest_culture', relation: 'celebrated_during' },
  { id: 'e4', from: 'wau_kangkang', to: 'buluh_duri', relation: 'crafted_from' },
  { id: 'e5', from: 'buluh_duri', to: 'sayap_frame', relation: 'shaped_into' },
  { id: 'e6', from: 'wau_kangkang', to: 'sayap_frame', relation: 'consists_of' },
  { id: 'e7', from: 'wau_kangkang', to: 'busur_bow', relation: 'produces_sound_via' },
  { id: 'e8', from: 'wau_kangkang', to: 'sobek_motifs', relation: 'decorated_with' },
  { id: 'e9', from: 'wau_kangkang', to: 'teraju_bridle', relation: 'stabilized_by' },
  { id: 'e10', from: 'wau_kangkang', to: 'wau_comparison', relation: 'belongs_to_family' },
  { id: 'e11', from: 'kedah_heritage', to: 'harvest_culture', relation: 'sustains' },
  { id: 'e12', from: 'sayap_frame', to: 'teraju_bridle', relation: 'rigged_with' },
];

export const ANATOMY_PARTS: AnatomyPart[] = [
  {
    id: 'kepala', name: 'Head Finial', malayName: 'Kepala Wau',
    role: 'Upper aerodynamic prow leading spine into wind.',
    malayRole: 'Muncung aerodinamik atas yang memandu tulang belakang menembusi angin.',
    material: 'Tapered Buluh Duri tip wrapped in kertas wau.',
    malayMaterial: 'Hujung Buluh Duri tirus yang dibalut kertas wau.',
    craftDetail: 'Shaved thinner than waist so gusts flex cleanly.',
    malayCraftDetail: 'Diraut lebih nipis berbanding pinggang agar lentur menahan tiupan angin.',
    nodeId: 'sayap_frame', cx: 50.5, cy: 10,
  },
  {
    id: 'busur', name: 'Humming Bow', malayName: 'Busur / Dengung',
    role: 'Produces signature wind-driven resonant hum aloft.',
    malayRole: 'Menghasilkan dengungan nyaring ikonik apabila ditiup angin di udara.',
    material: 'Curved bamboo bow + cured daun ibus ribbon.',
    malayMaterial: 'Busur buluh melengkung bersama jalur daun ibus yang dirawat.',
    craftDetail: 'Mounted at neck; middle scraped to tune pitch.',
    malayCraftDetail: 'Dipasang di belakang leher; bahagian tengah dikikis untuk melaras nada.',
    nodeId: 'busur_bow', cx: 36, cy: 20,
  },
  {
    id: 'sayap', name: 'Upper Wing Span', malayName: 'Sayap Atas',
    role: 'Generates primary aerodynamic lift over paddy fields.',
    malayRole: 'Menjana daya angkat aerodinamik utama merentasi bendang padi.',
    material: 'Matched twin arches of Buluh Betong or Minyak.',
    malayMaterial: 'Sepasang lengkungan seimbang daripada Buluh Betong atau Buluh Minyak.',
    craftDetail: 'Whittled and flexed together to identical weight.',
    malayCraftDetail: 'Diraut dan dilentur serentak sehingga mencapai berat yang sama.',
    nodeId: 'buluh_duri', cx: 18, cy: 35,
  },
  {
    id: 'pinggang', name: 'Narrow Waist & Spine', malayName: 'Pinggang & Tulang Belakang',
    role: 'Channels airflow and anchors the teraju bridle.',
    malayRole: 'Menyalurkan aliran angin dan menjadi tambatan tali teraju.',
    material: 'Seasoned Buluh Duri spine lashed with waxed thread.',
    malayMaterial: 'Tulang belakang Buluh Duri matang yang diikat benang berlilin.',
    craftDetail: 'Balanced on a fingertip before papering.',
    malayCraftDetail: 'Ditimbang seimbang di atas hujung jari sebelum kertas ditampal.',
    nodeId: 'teraju_bridle', cx: 50.5, cy: 48,
  },
  {
    id: 'sobek', name: 'Sobek Floral Field', malayName: 'Ukiran Sobek',
    role: 'Provides wind-taut sail surface and floral artistry.',
    malayRole: 'Membentuk layar kertas tegang sambil menyerlahkan seni ukiran flora.',
    material: 'Folded kertas wau + warm tapioca starch paste.',
    malayMaterial: 'Kertas wau berlipat bersama gam kanji tepung ubi hangat.',
    craftDetail: 'Awan Larat and Bunga Ketumbit carved by hand.',
    malayCraftDetail: 'Motif Awan Larat dan Bunga Ketumbit diukir simetri dengan tangan.',
    nodeId: 'sobek_motifs', cx: 72, cy: 32,
  },
  {
    id: 'kaki', name: 'Splayed Twin Legs', malayName: 'Kaki Terkangkang (Ekor)',
    role: 'Signature split lower lobes giving name and yaw stability.',
    malayRole: 'Sepasang kaki terbuka di bahagian bawah yang memberi nama serta kestabilan arah.',
    material: 'Twin curved bamboo ribs flaring outward.',
    malayMaterial: 'Dua bilah buluh melengkung yang mengembang ke luar.',
    craftDetail: 'Mirrored in span and arc so flight tracks straight.',
    malayCraftDetail: 'Disamakan lebar dan lengkungannya supaya wau meluncur lurus.',
    nodeId: 'kangkang_stance', cx: 60.5, cy: 79,
  },
];

export const CRAFT_STAGES: CraftStage[] = [
  {
    step: 1, title: 'Selecting & Pond-Curing Bamboo', malayTitle: 'Memilih & Merendam Buluh',
    duration: '7–14 days', malayDuration: '7–14 hari',
    summary: 'Buluh Duri and Buluh Betong are soaked in muddy pond water to leach sugars and deter bubuk beetles.',
    malaySummary: 'Buluh Duri dan Buluh Betong direndam di kolam berlumpur untuk menyingkirkan kanji dan menghalang kumbang bubuk.',
    tools: ['Parang', 'Mud trench'],
  },
  {
    step: 2, title: 'Whittling & Finger-Tip Balancing', malayTitle: 'Meraut & Menimbang',
    duration: '3–5 hours', malayDuration: '3–5 jam',
    summary: 'Strips are shaved with pisau raut until both wings bend evenly and balance dead-level on a fingertip.',
    malaySummary: 'Bilah buluh diraut dengan pisau raut sehingga kedua-dua sayap lentur sekata dan seimbang di hujung jari.',
    tools: ['Pisau raut'],
  },
  {
    step: 3, title: 'Lashing the Splayed Skeleton', malayTitle: 'Mengikat Rangka Terkangkang',
    duration: '2 hours', malayDuration: '2 jam',
    summary: 'Spine, wings, waist, and splayed legs are lashed tightly with waxed cotton thread—zero nails.',
    malaySummary: 'Tulang belakang, sayap, pinggang, dan kaki terkangkang diikat kemas dengan benang berlilin tanpa paku.',
    tools: ['Waxed benang'],
  },
  {
    step: 4, title: 'Mounting & Tuning the Busur', malayTitle: 'Memasang Busur Dengung',
    duration: '1–2 hours', malayDuration: '1–2 jam',
    summary: 'Bamboo bow holding scraped daun ibus strip is fitted at neck and breeze-tested until it sings.',
    malaySummary: 'Busur buluh berjalur daun ibus dipasang di leher wau dan diuji dalam angin sehingga berdengung merdu.',
    tools: ['Daun ibus'],
  },
  {
    step: 5, title: 'Sobek Carving & Starch Papering', malayTitle: 'Menyobek & Menampal Kertas',
    duration: '4–8 hours', malayDuration: '4–8 jam',
    summary: 'Base tissue uses warm tapioca starch; folded kertas wau is hand-carved into Awan Larat floral art.',
    malaySummary: 'Kertas asas ditampal dengan gam tepung ubi hangat; kertas wau berlipat diukir membentuk motif Awan Larat.',
    tools: ['Pisau ukir', 'Gam tepung ubi'],
  },
  {
    step: 6, title: 'Rigging the Teraju Bridle', malayTitle: 'Mengikat Teraju',
    duration: '30 mins', malayDuration: '30 minit',
    summary: 'Bridle lines are knotted along the spine and tuned for harvest wind speed prior to launch.',
    malaySummary: 'Tali teraju diikat di sepanjang tulang belakang dan dilaras mengikut kelajuan angin menuai sebelum diterbangkan.',
    tools: ['Flight cord'],
  },
];

export const DIAGNOSTIC_RULES: DiagnosticRule[] = [
  {
    id: 'RULE_SPIN_ASYMMETRY', title: 'Kite Spins or Pulls Hard to One Side', malayTitle: 'Wau Berpusing atau Berat Sebelah',
    symptomKeywords: ['spin', 'spins', 'spinning', 'tilt', 'tilts', 'lean', 'left', 'right', 'circle', 'roll', 'asymmetric', 'uneven', 'pusing', 'berpusing', 'senget', 'condong', 'kiri', 'kanan', 'berat sebelah', 'tidak seimbang', 'memusing'],
    conditionLabel: 'Lateral imbalance in wing flex, weight, or splayed leg symmetry',
    rootCause: 'One upper wing ("sayap") or splayed lower leg ("kaki kangkang") is stiffer, heavier, or longer than its twin, causing uneven lift.',
    malayRootCause: 'Salah satu sayap atas atau kaki terkangkang lebih keras, berat, atau tidak sama panjang sehingga daya angkat menjadi berat sebelah.',
    remedySteps: [
      'Hold the kite vertically by its spine tip and spot which wing drops heavier.',
      'Flex both wings gently; shave the inner belly of the stiffer rib with a pisau raut.',
      'Verify both splayed lower legs flare at identical angles from the central spine.',
      'Add a tiny paper counterweight patch or micro-tassel to the lighter wingtip in the field.',
    ],
    malayRemedySteps: [
      'Pegang kepala wau menegak dan perhatikan sayap mana yang jatuh lebih berat.',
      'Lenturkan kedua-dua sayap; raut nipis bahagian dalam bilah yang lebih keras dengan pisau raut.',
      'Pastikan kedua-dua kaki terkangkang terbuka pada sudut yang betul-betul simetri.',
      'Tampal cebisan kecil kertas pemberat pada hujung sayap yang lebih ringan sebagai pelarasan pantas.',
    ],
    relatedNodeIds: ['sayap_frame', 'buluh_duri', 'kangkang_stance'],
  },
  {
    id: 'RULE_NOSE_DIVE', title: 'Kite Nose-Dives or Refuses to Climb', malayTitle: 'Wau Menjunam atau Sukar Naik',
    symptomKeywords: ['dive', 'dives', 'diving', 'crash', 'drop', 'climb', 'heavy', 'nose', 'low', 'sink', 'pitch', 'junam', 'menjunam', 'jatuh', 'hempas', 'terhempas', 'susah naik', 'tak naik', 'tidak naik', 'rendah', 'tenggelam'],
    conditionLabel: 'Excessive forward angle of attack or front-heavy teraju rigging',
    rootCause: 'Upper teraju bridle knot sits too far toward the head ("kepala") or bow weight is too heavy for light wind.',
    malayRootCause: 'Simpul tali teraju utama terikat terlalu hampir ke kepala wau sehingga sudut serang terlalu mendatar.',
    remedySteps: [
      'Shift the main flying-line tow knot slightly downward toward the waist ("pinggang") to raise lift.',
      'Lighten oversized busur tips if flying in gentle breeze.',
      'Ensure the upper spine retains subtle backward arch ("lentik").',
    ],
    malayRemedySteps: [
      'Alihkan simpulan utama tali teraju sedikit ke bawah ke arah pinggang wau untuk meninggikan dongakan.',
      'Ringankan sedikit hujung busur jika angin terlalu perlahan.',
      'Pastikan tulang belakang atas mempunyai sedikit lentikan ke belakang.',
    ],
    relatedNodeIds: ['teraju_bridle', 'sayap_frame'],
  },
  {
    id: 'RULE_SILENT_BUSUR', title: 'Busur Humming Bow Produces Weak or No Sound', malayTitle: 'Busur Senyap atau Kurang Berdengung',
    symptomKeywords: ['silent', 'quiet', 'no sound', 'not humming', 'busur', 'hum', 'buzz', 'dengung', 'mute', 'noise', 'senyap', 'diam', 'tiada bunyi', 'tak berbunyi', 'tidak berbunyi', 'tak berdengung', 'bisu', 'perlahan bunyi'],
    conditionLabel: 'Insufficient daun ibus tension, twisted ribbon, or blocked clearance',
    rootCause: 'Daun ibus strip is slack, twisted, too thick centrally, or shielded from clean airflow.',
    malayRootCause: 'Jalur daun ibus terlalu kendur, terpulas, terlalu tebal di tengah, atau aliran anginnya terhalang.',
    remedySteps: [
      'Stretch the daun ibus ribbon flat and drum-tight between both bamboo bow tips.',
      'Lightly scrape the middle third thinner to lower oscillation threshold.',
      'Ensure clean clearance behind the neck above upper wing paper.',
      'Sun-dry damp palm strips briefly to restore crisp acoustic hum.',
    ],
    malayRemedySteps: [
      'Pasang jalur daun ibus rata dan tegang sekata di antara kedua-dua hujung busur.',
      'Kikis nipis bahagian tengah daun ibus agar lebih mudah bergetar dalam tiupan angin.',
      'Pastikan jarak busur di belakang leher cukup lapang tanpa dihalang kertas sayap.',
      'Jemur seketika jika daun ibus lembap supaya dengungan kembali nyaring.',
    ],
    relatedNodeIds: ['busur_bow', 'wau_kangkang'],
  },
  {
    id: 'RULE_BAMBOO_CRACK_ROT', title: 'Bamboo Frame Snaps, Warps, or Attracts Beetles', malayTitle: 'Rangka Buluh Patah, Retak atau Dimakan Bubuk',
    symptomKeywords: ['crack', 'cracks', 'snap', 'break', 'beetle', 'bubuk', 'rot', 'warp', 'brittle', 'dry', 'bend', 'patah', 'retak', 'pecah', 'reput', 'lapuk', 'bengkok', 'rapuh', 'dimakan bubuk', 'kumbang'],
    conditionLabel: 'Improper bamboo selection or skipped pond-soaking curing stage',
    rootCause: 'Young or unsoaked bamboo retains starches attracting "bubuk" beetles and splits when bent cold.',
    malayRootCause: 'Buluh muda atau tidak direndam mengekalkan kanji yang mengundang bubuk serta mudah merekah.',
    remedySteps: [
      'Select mature Buluh Duri for the spine and Buluh Betong for curved wings.',
      'Soak cut strips in muddy pond water ("merendam") for 7–14 days.',
      'Bend bamboo gently over warm embers instead of forcing dry cold fibers.',
    ],
    malayRemedySteps: [
      'Pilih Buluh Duri matang untuk tulang belakang dan Buluh Betong untuk sayap.',
      'Rendam bilah di dalam kolam berlumpur selama 7 hingga 14 hari bagi menyingkirkan kanji.',
      'Layur dan lentur buluh perlahan di atas bara api sederhana.',
    ],
    relatedNodeIds: ['buluh_duri', 'sayap_frame'],
  },
  {
    id: 'RULE_GUST_WOBBLE', title: 'Kite Wobbles Wildly in Strong Harvest Gusts', malayTitle: 'Wau Bergoyang Kuat dalam Angin Kencang',
    symptomKeywords: ['wobble', 'wobbles', 'shake', 'gust', 'strong wind', 'unstable', 'flutter', 'oscillate', 'storm', 'goyang', 'bergoyang', 'oleng', 'terhoyong', 'angin kuat', 'angin kencang', 'ribut', 'tidak stabil', 'melayang'],
    conditionLabel: 'Excessive angle of attack or uneven lower leg flex in high wind',
    rootCause: 'A rear-set teraju traps excess Angin Timur wind pressure, causing side-to-side hunting.',
    malayRootCause: 'Tali teraju terlalu ke bawah memerangkap tekanan angin kencang sehingga wau teroleng.',
    remedySteps: [
      'Shift the teraju tow knot upward toward the head so gusts spill smoothly.',
      'Match flex between both splayed legs so neither flutters violently.',
      'Reinforce perimeter edges with thin frame cord ("tali bingkai").',
    ],
    malayRemedySteps: [
      'Naikkan simpulan tali teraju ke arah kepala supaya tekanan angin terlepas lancar.',
      'Samakan keanjalan kedua-dua kaki terkangkang agar tidak menggelepar.',
      'Kukuhkan tepian kertas dengan tali bingkai halus.',
    ],
    relatedNodeIds: ['teraju_bridle', 'kangkang_stance', 'harvest_culture'],
  },
];

export const SYNONYM_CLUSTERS: Record<string, string[]> = {
  wau_kangkang: ['wau', 'kangkang', 'kite', 'kites', 'layang', 'layang-layang', 'terkangkang', 'kedah kite'],
  origin: ['origin', 'origins', 'history', 'historical', 'heritage', 'roots', 'ancestry', 'background', 'story', 'started', 'came from', 'come from', 'begin', 'began', 'asal', 'asal usul', 'sejarah', 'warisan', 'cerita', 'kisah', 'bermula', 'latar belakang', 'riwayat'],
  kedah: ['kedah', 'northern', 'alor setar', 'jelapang padi', 'paddy', 'rice field', 'rice harvest', 'bendang', 'field', 'fields', 'village', 'kampung', 'utara', 'sawah', 'sawah padi', 'padi', 'desa', 'perkampungan', 'kubang pasu', 'kota setar'],
  culture: ['culture', 'cultural', 'significance', 'meaning', 'symbol', 'symbolic', 'symbolize', 'symbolizes', 'tradition', 'traditional', 'importance', 'value', 'purpose', 'budaya', 'kebudayaan', 'kepentingan', 'simbol', 'lambang', 'melambangkan', 'tradisi', 'tradisional', 'nilai', 'tujuan', 'keunikan', 'adat'],
  harvest: ['harvest', 'menuai', 'season', 'musim', 'monsoon', 'angin timur', 'festival', 'celebration', 'celebrate', 'community', 'gotong', 'royong', 'tuai', 'musim menuai', 'perayaan', 'pesta', 'kenduri', 'masyarakat', 'penduduk', 'petani'],
  name_meaning: ['name', 'called', 'named', 'mean', 'means', 'straddle', 'splayed', 'legs', 'wide-legged', 'stance', 'posture', 'etymology', 'dinamakan', 'gelaran', 'maksud', 'erti', 'mengangkang', 'berkangkang', 'kaki', 'postur', 'kenapa dipanggil', 'asal nama'],
  bamboo: ['bamboo', 'buluh', 'duri', 'betong', 'minyak', 'wood', 'frame', 'skeleton', 'rangka', 'spine', 'tulang', 'rib', 'ribs', 'tulang belakang', 'bilah', 'batang', 'buluh duri', 'buluh betong', 'buluh minyak'],
  curing: ['cure', 'curing', 'soak', 'soaking', 'rendam', 'merendam', 'mud', 'beetle', 'bubuk', 'dry', 'smoke', 'prepare', 'treat', 'rawat', 'rawatan', 'lumpur', 'kolam', 'sungai', 'jemur', 'salai', 'serangga', 'kumbang', 'tahan lama'],
  craft: ['make', 'making', 'build', 'building', 'craft', 'crafting', 'construct', 'technique', 'techniques', 'process', 'steps', 'tukang', 'artisan', 'whittle', 'shave', 'raut', 'pisau', 'buat', 'membuat', 'bina', 'membina', 'hasilkan', 'menghasilkan', 'teknik', 'cara buat', 'proses', 'langkah', 'pertukangan', 'kraftangan', 'meraut', 'ikat', 'mengikat', 'benang'],
  busur: ['busur', 'hum', 'humming', 'buzz', 'buzzing', 'sound', 'music', 'sing', 'singing', 'dengung', 'bow', 'ibus', 'daun ibus', 'acoustic', 'vibration', 'bunyi', 'berbunyi', 'berdengung', 'nyanyi', 'menyanyi', 'irama', 'suara', 'muzik', 'getaran', 'bergetar', 'nada', 'berlagu'],
  sobek: ['sobek', 'ukir', 'carve', 'carving', 'cut', 'cutting', 'pattern', 'patterns', 'motif', 'motifs', 'decoration', 'decorate', 'design', 'art', 'floral', 'awan', 'bunga', 'paper', 'kertas', 'glue', 'paste', 'starch', 'corak', 'hiasan', 'menghias', 'seni', 'tampal', 'menampal', 'gam', 'tepung', 'tepung ubi', 'kanji', 'gunting', 'potong', 'memotong', 'ukiran', 'awan larat', 'pucuk rebung', 'bunga ketumbit'],
  teraju: ['teraju', 'bridle', 'string', 'line', 'fly', 'flying', 'flight', 'balance', 'imbangan', 'aerodynamics', 'wind', 'angle', 'launch', 'tali', 'terbang', 'menerbangkan', 'terbangan', 'seimbang', 'keseimbangan', 'sudut', 'lancar', 'meluncur', 'angin'],
  diagnose: ['problem', 'issue', 'broken', 'fix', 'repair', 'diagnose', 'troubleshoot', 'spin', 'spins', 'spinning', 'dive', 'dives', 'wobble', 'crash', 'silent', 'crack', 'wrong', 'help me', 'masalah', 'rosak', 'patah', 'baiki', 'membaiki', 'betulkan', 'membetulkan', 'pusing', 'berpusing', 'menjunam', 'jatuh', 'terhempas', 'senyap', 'tak berbunyi', 'tidak berbunyi', 'goyang', 'bergoyang', 'oleng'],
  compare: ['compare', 'difference', 'different', 'versus', 'vs', 'bulan', 'wau bulan', 'seri bulan', 'jala budi', 'helang', 'kelantan', 'banding', 'bandingkan', 'perbandingan', 'beza', 'berbeza', 'perbezaan', 'bezakan'],
  anatomy: ['anatomy', 'parts', 'part', 'structure', 'shape', 'silhouette', 'wings', 'sayap', 'waist', 'pinggang', 'head', 'kepala', 'tail', 'ekor', 'kaki', 'anatomi', 'bahagian', 'komponen', 'struktur', 'bentuk', 'rupa', 'leher', 'badan'],
  greeting: ['hello', 'hi', 'hey', 'greetings', 'good morning', 'good afternoon', 'good evening', 'salam', 'assalamualaikum', 'hai', 'helo', 'selamat pagi', 'selamat tengah hari', 'selamat petang', 'selamat malam', 'apa khabar'],
  farewell: ['bye', 'goodbye', 'see you', 'thank you', 'thanks', 'terima kasih', 'quit', 'exit', 'done', 'selamat tinggal', 'jumpa lagi', 'kasih', 'tamat', 'berhenti', 'keluar'],
};
