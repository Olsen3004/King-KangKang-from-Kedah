import { SYNONYM_CLUSTERS } from './knowledgeBase';
import type { ChatLanguage } from '../types/chat';

export type IntentType =
  | 'greeting' | 'name_intro' | 'origin_culture' | 'name_silhouette'
  | 'craft_bamboo' | 'sobek_decoration' | 'busur_acoustics' | 'flight_diagnosis'
  | 'wau_comparison' | 'anatomy_overview' | 'farewell' | 'identity' | 'off_topic';

export type QuestionType = 'what' | 'how' | 'why' | 'where' | 'troubleshoot' | 'compare' | 'statement';
export type FollowUpReference = 'former' | 'latter' | 'both' | 'elaborate' | null;

export interface SpellingCorrection { original: string; corrected: string; distance: number; }
export interface SynonymMatch { concept: string; matchedTerm: string; }

export interface NlpAnalysisResult {
  rawInput: string;
  normalizedText: string;
  isValid: boolean;
  validationError?: string;
  tokens: string[];
  meaningfulTokens: string[];
  spellingCorrections: SpellingCorrection[];
  matchedSynonyms: SynonymMatch[];
  detectedIntent: IntentType;
  questionType: QuestionType;
  extractedName: string | null;
  followUpRef: FollowUpReference;
  detectedLanguage: ChatLanguage;
  confidence: number;
}

const STOPWORDS = new Set([
  'a', 'an', 'the', 'is', 'are', 'was', 'were', 'am', 'be', 'been', 'being', 'to', 'of', 'in', 'on', 'at', 'for', 'from', 'by', 'with',
  'about', 'as', 'into', 'like', 'through', 'after', 'over', 'between', 'out', 'against', 'during', 'without', 'before', 'under', 'around',
  'among', 'and', 'but', 'or', 'so', 'yet', 'if', 'it', 'its', 'this', 'that', 'these', 'those', 'i', 'me', 'my', 'you', 'your', 'we',
  'our', 'they', 'their', 'can', 'could', 'will', 'would', 'shall', 'should', 'do', 'does', 'did', 'have', 'has', 'had', 'please', 'tell',
  'explain', 'know', 'want', 'wanna', 'just', 'really', 'very', 'much', 'more', 'some', 'any', 'all', 'also', 'there', 'here', 'then',
  'yang', 'dan', 'atau', 'di', 'ke', 'dari', 'daripada', 'untuk', 'bagi', 'pada', 'kepada', 'tentang', 'mengenai', 'pasal', 'dengan',
  'adalah', 'ialah', 'itu', 'ini', 'tersebut', 'saya', 'aku', 'awak', 'kamu', 'anda', 'kita', 'kami', 'mereka', 'boleh', 'dapat', 'mahu',
  'ingin', 'hendak', 'nak', 'akan', 'sudah', 'telah', 'sedang', 'lagi', 'juga', 'sahaja', 'saja', 'pun', 'lah', 'kah', 'sila', 'mari',
  'tahu', 'lebih', 'sangat', 'amat', 'sekali', 'sebuah', 'satu',
]);

const GRAMMAR_SHORTHANDS: Record<string, string> = {
  hw: 'how', wht: 'what', wat: 'what', y: 'why', whr: 'where', u: 'you', ur: 'your', im: 'i am', "i'm": 'i am',
  whats: 'what is', "what's": 'what is', hows: 'how is', "how's": 'how is', whys: 'why is', "why's": 'why is',
  dont: 'do not', "don't": 'do not', cant: 'cannot', "can't": 'cannot', wanna: 'want to', gonna: 'going to',
  mak: 'make', makeing: 'making', bmb00: 'bamboo', bambo: 'bamboo', bambu: 'bamboo', thx: 'thanks', tq: 'thank you',
  plz: 'please', pls: 'please', sy: 'saya', sya: 'saya', knp: 'kenapa', nape: 'kenapa', mcm: 'macam',
  mcmmn: 'macam mana', camne: 'macam mana', cmne: 'macam mana', bgmn: 'bagaimana', yg: 'yang', dgn: 'dengan',
  utk: 'untuk', nk: 'nak', x: 'tidak', tak: 'tidak', tk: 'tidak', xde: 'tiada', blh: 'boleh', tau: 'tahu',
  dlm: 'dalam', kat: 'di', org: 'orang', sbb: 'sebab', skrg: 'sekarang', skg: 'sekarang', brp: 'berapa', hrg: 'harga',
  mekasih: 'terima kasih', tqvm: 'terima kasih',
};

const NON_NAME_WORDS = new Set([
  'hi', 'hello', 'hey', 'greetings', 'morning', 'afternoon', 'evening', 'yes', 'no', 'ok', 'okay', 'sure', 'fine', 'good', 'great',
  'thanks', 'thank', 'bye', 'goodbye', 'what', 'why', 'how', 'where', 'when', 'who', 'wau', 'kangkang', 'kedah', 'kite', 'kites',
  'help', 'skip', 'none', 'nothing', 'unknown', 'anonymous', 'test', 'testing', 'abc', 'asdf', 'former', 'latter', 'first', 'second',
  'both', 'either', 'neither', 'more', 'elaborate', 'continue', 'option', 'one', 'now', 'today', 'tonight', 'yesterday', 'tomorrow',
  'actually', 'instead', 'please', 'pls', 'plz', 'just', 'only', 'also', 'too', 'already', 'again', 'still', 'yet', 'well', 'so', 'then',
  'here', 'there', 'currently', 'really', 'very', 'maybe', 'probably', 'going', 'trying', 'looking', 'asking', 'wondering', 'interested',
  'ready', 'back', 'new', 'old', 'sorry', 'pardon', 'excuse', 'change', 'changed', 'rename', 'name', 'to', 'be', 'is', 'was', 'are',
  'for', 'about', 'with', 'me', 'my', 'your', 'his', 'her', 'its', 'it', 'that', 'this', 'sir', 'king', 'mate', 'friend', 'bro',
  'hai', 'helo', 'selamat', 'pagi', 'tengah', 'petang', 'malam', 'hari', 'ya', 'tidak', 'tak', 'tiada', 'baik', 'bagus', 'hebat',
  'terima', 'kasih', 'jumpa', 'tinggal', 'apa', 'apakah', 'kenapa', 'mengapa', 'bagaimana', 'macam', 'mana', 'bila', 'siapa', 'siapakah',
  'berapa', 'layang', 'tolong', 'kosong', 'pertama', 'kedua', 'dua', 'ketiga', 'lanjut', 'terus', 'lagi', 'pilihan', 'satu', 'sekarang',
  'tadi', 'esok', 'semalam', 'sebenarnya', 'saja', 'sahaja', 'juga', 'pula', 'pun', 'masih', 'belum', 'sudah', 'telah', 'sedang',
  'pernah', 'sini', 'situ', 'sana', 'mungkin', 'cuba', 'tanya', 'bertanya', 'mahu', 'nak', 'ingin', 'hendak', 'suka', 'ada', 'boleh',
  'berminat', 'mencari', 'datang', 'rasa', 'sedia', 'baru', 'lama', 'maaf', 'tukar', 'ubah', 'namakan', 'panggil', 'gelar', 'nama',
  'kepada', 'jadi', 'sebagai', 'ialah', 'adalah', 'ini', 'itu', 'tuan', 'raja', 'kawan', 'sahabat', 'abang', 'kakak', 'cik', 'encik',
  'puan', 'sila', 'beritahu', 'terangkan', 'jelaskan', 'cerita', 'ceritakan', 'pasal', 'tentang', 'mengenai',
  'senyap', 'pusing', 'berpusing', 'junam', 'menjunam', 'goyang', 'bergoyang', 'oleng', 'rosak', 'patah', 'retak',
  'busur', 'sayap', 'ekor', 'kaki', 'teraju', 'sobek', 'buluh', 'angin', 'bunyi', 'berbunyi', 'spinning', 'diving', 'silent', 'wobble', 'broken', 'cracked',
]);

const EXTRA_DOMAIN_WORDS = [
  'kangkang', 'kedah', 'buluh', 'duri', 'betong', 'minyak', 'busur', 'dengung', 'ibus', 'sobek', 'ukir', 'kertas', 'tepung', 'teraju',
  'sayap', 'pinggang', 'kepala', 'tulang', 'belakang', 'ekor', 'kaki', 'pisau', 'raut', 'bendang', 'menuai', 'angin', 'timur', 'awan',
  'larat', 'ketumbit', 'rebung', 'bubuk', 'merendam', 'imbangan', 'king', 'bamboo', 'heritage', 'culture', 'significance', 'traditional',
  'techniques', 'aerodynamics', 'silhouette', 'symmetry', 'monsoon', 'harvest', 'diagnostic', 'troubleshoot', 'craftsman',
];

const DOMAIN_VOCABULARY: string[] = Array.from(new Set([
  ...EXTRA_DOMAIN_WORDS,
  ...Object.values(SYNONYM_CLUSTERS).flat().flatMap((p) => p.split(/\s+/)).filter((w) => w.length >= 3),
]));
const DOMAIN_VOCAB_SET = new Set(DOMAIN_VOCABULARY);

// Precompile synonym matchers once at module startup for sub-millisecond matching
const SYNONYM_MATCHERS: Array<{ concept: string; term: string; weight: number; regex: RegExp }> = Object.entries(
  SYNONYM_CLUSTERS,
).flatMap(([concept, terms]) =>
  terms.map((term) => ({
    concept,
    term,
    weight: term.includes(' ') ? 2 : 1,
    regex: new RegExp(`\\b${term.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\b`, 'i'),
  })),
);

const MALAY_MARKERS = new Set([
  'saya', 'aku', 'awak', 'kamu', 'anda', 'kita', 'kami', 'apa', 'apakah', 'kenapa', 'mengapa', 'bagaimana', 'macam', 'mana', 'siapa',
  'siapakah', 'bila', 'berapa', 'boleh', 'tidak', 'tak', 'tiada', 'nak', 'mahu', 'ingin', 'hendak', 'yang', 'atau', 'dan', 'tentang',
  'mengenai', 'pasal', 'untuk', 'bagi', 'dari', 'daripada', 'pada', 'kepada', 'dengan', 'ialah', 'adalah', 'selamat', 'assalamualaikum',
  'terima', 'kasih', 'tolong', 'cerita', 'ceritakan', 'terangkan', 'jelaskan', 'beritahu', 'asal', 'usul', 'sejarah', 'warisan', 'buat',
  'membuat', 'membina', 'cara', 'masalah', 'harga', 'beli', 'membeli', 'jual', 'menjual', 'sekarang', 'panggil', 'tukar', 'ubah',
  'pertama', 'kedua', 'ketiga', 'lanjut', 'pusing', 'berpusing', 'menjunam', 'jatuh', 'senyap', 'patah', 'goyang', 'bergoyang',
  'seimbang', 'corak', 'ukiran', 'kertas', 'tali', 'angin', 'bunyi', 'berbunyi', 'berat', 'khabar', 'layang', 'sawah', 'pagi', 'petang',
  'malam', 'tengah', 'hari', 'pula', 'juga', 'lagi', 'sahaja', 'saja', 'sudah', 'sedang', 'masih', 'belum',
]);

const ENGLISH_MARKERS = new Set([
  'what', 'whats', 'why', 'how', 'where', 'when', 'who', 'which', 'tell', 'explain', 'describe', 'my', 'your', 'is', 'are', 'am', 'was',
  'were', 'the', 'and', 'or', 'for', 'about', 'with', 'from', 'this', 'that', 'price', 'cost', 'worth', 'buy', 'sell', 'heavy', 'weight',
  'former', 'latter', 'both', 'first', 'second', 'hello', 'hi', 'hey', 'good', 'morning', 'afternoon', 'evening', 'please', 'thanks',
  'thank', 'change', 'rename', 'call', 'name', 'much', 'many', 'make', 'making', 'craft', 'origin', 'history', 'kite', 'kites',
  'bamboo', 'meaning', 'compare', 'difference', 'fix', 'repair', 'spin', 'spinning', 'dive', 'silent',
]);

const GUARD_WORDS = new Set([
  'price', 'cost', 'worth', 'buy', 'sell', 'shop', 'store', 'order', 'ship', 'much', 'many', 'one', 'two', 'three', 'ringgit', 'dollar',
  'dollars', 'money', 'heavy', 'weight', 'weigh', 'size', 'tall', 'long', 'high', 'fast', 'slow', 'today', 'tomorrow', 'yesterday',
  'bitcoin', 'crypto', 'stock', 'weather', 'forecast', 'temperature', 'population', 'hotel', 'ticket', 'movie', 'pizza', 'burger',
  'phone', 'laptop', 'computer', 'house', 'water', 'friend', 'school', 'class', 'teacher', 'student', 'assignment', 'world', 'country',
  'state', 'place', 'thing', 'person', 'people', 'color', 'sound', 'shape', 'video', 'photo', 'image', 'write', 'speak', 'think',
  'former', 'latter', 'first', 'second', 'option', 'choice', 'either', 'neither', 'mentioned', 'earlier', 'previous', 'continue',
  'elaborate', 'detail', 'details', 'explain', 'both', 'more', 'number', 'year', 'years', 'old', 'time', 'date',
  'come', 'goes', 'went', 'made', 'give', 'take', 'find', 'look', 'play', 'work', 'used', 'kept', 'built', 'flown', 'held', 'called',
  'berapa', 'harga', 'beli', 'membeli', 'jual', 'menjual', 'kedai', 'berat', 'warna', 'bunyi', 'bentuk', 'orang', 'cuaca', 'tempat',
  'masa', 'kawan', 'sekolah', 'rumah', 'makan', 'minum', 'kereta', 'sekarang', 'macam', 'mana', 'kenapa', 'mengapa', 'bagaimana',
  'pertama', 'kedua', 'lanjut', 'boleh', 'tidak', 'mahu', 'ingin', 'hendak', 'cerita', 'ceritakan', 'terangkan', 'jelaskan', 'siapa',
  'siapakah', 'awak', 'kamu', 'anda', 'tentang', 'mengenai', 'pasal', 'adalah', 'ialah', 'dengan', 'untuk', 'dalam', 'sebab', 'kerana',
  'kalau', 'jika', 'tetapi', 'atau', 'tinggi', 'panjang', 'kecil', 'besar', 'kanan', 'kiri', 'semua', 'selamat', 'pagi', 'petang',
  'malam', 'tengah', 'hari', 'terima', 'kasih', 'tolong', 'tukar', 'ubah', 'panggil', 'nama', 'kepada', 'apakah', 'bilakah', 'hujan',
  'panas', 'suhu', 'kedua-duanya', 'juga', 'pula', 'sudah', 'sedang',
  'dibuat', 'penting', 'kurang', 'bawah', 'atas', 'punca', 'sekata', 'perlahan', 'kencang', 'menghadapi', 'lemah', 'kuat', 'keras',
  'lembut', 'mudah', 'susah', 'senang', 'cepat', 'lambat', 'buka', 'tutup', 'lepas', 'mula', 'akhir', 'biasa', 'selalu', 'sentiasa',
  'semakin', 'paling', 'hanya', 'sekitar', 'selain', 'bahagian', 'sepasang', 'sendiri', 'tersebut', 'seperti', 'sekali', 'panjang',
  'pendek', 'nipis', 'tipis', 'tebal', 'kendur', 'tegang', 'lembap', 'kering', 'lurus', 'halus', 'kasar', 'indah', 'cantik', 'merdu',
  'nyaring', 'dibina', 'dipasang', 'dilaras', 'dinaikkan', 'digunakan', 'diukir', 'direndam', 'berasal', 'menjadi', 'mempunyai',
  'memberi', 'menghasilkan', 'memainkan', 'menahan', 'meluncur', 'membuatnya', 'membaikinya', 'mengatasinya', 'kadar', 'tahap', 'mutu',
  'jenis', 'sebelah', 'semasa', 'selepas', 'sebelum', 'apabila', 'ketika', 'supaya', 'antara', 'sehingga', 'darinya', 'padanya',
]);

const PURE_OVERVIEW_WORDS = new Set([
  'what', 'whats', 'tell', 'explain', 'describe', 'introduce', 'introduction', 'overview', 'info', 'information', 'summary', 'mean',
  'means', 'wau', 'kangkang', 'kedah', 'kite', 'kites', 'layang', 'terkangkang', 'traditional', 'malaysian', 'apa', 'apakah', 'maksud',
  'erti', 'cerita', 'ceritakan', 'terangkan', 'jelaskan', 'pengenalan', 'maklumat', 'ringkasan', 'tradisional', 'malaysia', 'pasal',
  'tentang', 'mengenai', 'ialah', 'adalah',
]);

export function detectLanguage(rawInput: string, preferredLanguage: ChatLanguage = 'en'): ChatLanguage {
  const lower = rawInput.toLowerCase().replace(/[^\w\s'-]/g, ' ').replace(/\s+/g, ' ').trim();
  if (!lower) return preferredLanguage;
  const words = lower.split(' ').flatMap((t) => (GRAMMAR_SHORTHANDS[t] ?? t).split(' '));
  let ms = /\b(nama saya|macam mana|di mana|terima kasih|apa khabar|selamat pagi|selamat petang|selamat malam|selamat tengah hari|yang pertama|yang kedua|kedua-duanya|asal usul|berapa harga)\b/.test(lower) ? 3 : 0;
  let en = /\b(my name is|how much|what is|why is|tell me|the former|the latter|good morning|good afternoon|good evening|thank you|change my name)\b/.test(lower) ? 3 : 0;
  for (const w of words) {
    if (MALAY_MARKERS.has(w)) ms += 1;
    if (ENGLISH_MARKERS.has(w)) en += 1;
  }
  return ms > en ? 'ms' : en > ms ? 'en' : preferredLanguage;
}

export function getTimeGreeting(date?: Date): 'Good morning' | 'Good afternoon' | 'Good evening';
export function getTimeGreeting(date: Date, language: 'en'): 'Good morning' | 'Good afternoon' | 'Good evening';
export function getTimeGreeting(date: Date, language: 'ms'): 'Selamat pagi' | 'Selamat tengah hari' | 'Selamat petang' | 'Selamat malam';
export function getTimeGreeting(date: Date, language: ChatLanguage): string;
export function getTimeGreeting(date: Date = new Date(), language: ChatLanguage = 'en'): string {
  const h = date.getHours();
  if (language === 'ms') return h < 12 ? 'Selamat pagi' : h < 14 ? 'Selamat tengah hari' : h < 18 ? 'Selamat petang' : 'Selamat malam';
  return h < 12 ? 'Good morning' : h < 18 ? 'Good afternoon' : 'Good evening';
}

export function levenshteinDistance(a: string, b: string): number {
  const m = a.length, n = b.length;
  if (!m) return n;
  if (!n) return m;
  let prev = Array.from({ length: n + 1 }, (_, j) => j);
  let curr = new Array<number>(n + 1);
  for (let i = 1; i <= m; i++) {
    curr[0] = i;
    for (let j = 1; j <= n; j++) {
      curr[j] = Math.min(prev[j] + 1, curr[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    }
    [prev, curr] = [curr, prev];
  }
  return prev[n];
}

export function correctSpelling(token: string, vocabulary: string[] = DOMAIN_VOCABULARY): SpellingCorrection | null {
  if (token.length < 4 || STOPWORDS.has(token) || GUARD_WORDS.has(token)) return null;
  if (vocabulary === DOMAIN_VOCABULARY ? DOMAIN_VOCAB_SET.has(token) : vocabulary.includes(token)) return null;

  const maxD = token.length >= 6 ? 2 : 1;
  let best: string | null = null;
  let bestD = Infinity;
  for (const c of vocabulary) {
    if (Math.abs(c.length - token.length) > maxD) continue;
    const d = levenshteinDistance(token, c);
    if (d > 0 && d <= maxD && d < bestD) { bestD = d; best = c; }
  }
  return best ? { original: token, corrected: best, distance: bestD } : null;
}

export function validateUserInput(raw: string, language: ChatLanguage = 'en'): { isValid: boolean; error?: string } {
  const t = raw.trim();
  const ms = language === 'ms';
  if (!t) return { isValid: false, error: ms ? 'Sila taip soalan, ucapan, atau nama anda sebelum menghantar mesej.' : 'Please share a question, greeting, or your name before sending.' };
  if (t.length > 500) return { isValid: false, error: ms ? 'Mesej melebihi 500 aksara. Sila ajukan satu soalan ringkas.' : 'Message exceeds 500 characters. Please ask one focused question.' };
  if (!/[a-zA-Z]/.test(t)) return { isValid: false, error: ms ? 'Saya hanya mengesan simbol atau nombor. Sila tulis dalam perkataan.' : 'I only detected symbols or numbers. Please write in words.' };
  if (/^(.)\1{4,}$/i.test(t.replace(/\s+/g, ''))) return { isValid: false, error: ms ? 'Huruf berulang kelihatan seperti tersalah tekan. Tanyalah tentang Wau Kangkang!' : 'Repeated characters look accidental. Ask me anything about Wau Kangkang!' };
  const w = t.toLowerCase().split(/\s+/);
  if (w.length === 1 && w[0].length >= 7 && !/[aeiouy]/i.test(w[0])) return { isValid: false, error: ms ? 'Saya kurang mengenali perkataan itu. Sila ungkapkan semula.' : 'I could not recognize that word. Could you rephrase?' };
  return { isValid: true };
}

function sanitizeCandidateName(candidate: string): string | null {
  const clean = candidate.replace(/[^a-zA-Z\s'-]/g, ' ').trim().replace(/\s+/g, ' ');
  if (!clean || clean.length < 2 || clean.length > 32) return null;
  const parts = clean.split(' ').slice(0, 3);
  if (parts.some((p) => NON_NAME_WORDS.has(p.toLowerCase())) || parts.every((p) => p.length < 2 || /^(.)\1+$/i.test(p))) return null;
  return parts.map((p) => p[0].toUpperCase() + p.slice(1).toLowerCase()).join(' ');
}

export function extractUserName(rawInput: string, awaitingName: boolean): string | null {
  const trimmed = rawInput.trim();
  if (/\?/.test(trimmed) || /^(what|how|why|where|when|who|apa|apakah|kenapa|mengapa|bagaimana|macam|mana|bila|siapa|berapa)\b/i.test(trimmed)) return null;
  const patterns = [
    /(?:change(?:d)?\s+(?:my\s+)?name\s+to|rename\s+(?:me|myself)\s+to|set\s+(?:my\s+)?name\s+to|update\s+(?:my\s+)?name\s+to|tukar(?:kan)?\s+nama\s+(?:saya\s+)?(?:kepada|ke)|ubah\s+nama\s+(?:saya\s+)?(?:kepada|ke)|panggil\s+saya(?:\s+sebagai)?|gelar\s+saya(?:\s+sebagai)?|nama\s+saya(?:\s+ialah|\s+adalah)?|my\s+name\s+is|name's|i\s+am|i'm|im|call\s+me|this\s+is|^saya(?:\s+ialah|\s+adalah|\s+bernama)?|saya\s+(?:ialah|adalah|bernama))\s+(?:(?:now|actually|instead|currently|sekarang|pula|juga)\s+)?([a-zA-Z][a-zA-Z\s'-]{1,28})/i,
    /^(?:hi|hello|hey|hai|helo|good morning|good afternoon|good evening|selamat pagi|selamat tengah hari|selamat petang|selamat malam|assalamualaikum)[,!\s]+(?:i\s+am|i'm|im|my\s+name\s+is|nama\s+saya(?:\s+ialah)?|saya)\s+(?:(?:now|actually|instead|sekarang|pula)\s+)?([a-zA-Z][a-zA-Z\s'-]{1,28})/i,
  ];
  for (const pat of patterns) {
    const m = trimmed.match(pat);
    if (m?.[1]) {
      const head = m[1].split(/\b(?:now|actually|instead|today|tonight|currently|please|pls|plz|thank|thanks|and|but|so|because|since|from|here|there|nice|pleased|want|tell|can|could|would|should|what|how|why|where|when|who|to|for|about|with|just|too|also|already|again|sekarang|pula|juga|saja|sahaja|hari ini|dan|tapi|tetapi|sebab|kerana|untuk|tentang|mengenai|pasal|nak|mahu|ingin|hendak|suka|tanya|bertanya|boleh|ada|tak|tidak|terima kasih|sila)\b/i)[0];
      const name = sanitizeCandidateName(head);
      if (name) return name;
    }
  }
  if (awaitingName && trimmed.split(/\s+/).length <= 2 && !/\?/.test(trimmed) && !/^(what|how|why|where|when|who|can|tell|explain|show|apa|apakah|kenapa|mengapa|bagaimana|macam|mana|bila|siapa|berapa|boleh|cerita|terangkan|jelaskan)\b/i.test(trimmed)) {
    return sanitizeCandidateName(trimmed);
  }
  return null;
}

export function detectFollowUpReference(normalizedText: string): FollowUpReference {
  const t = normalizedText.trim().toLowerCase();
  if (!t) return null;
  if (/\b(the\s+former|former|first\s+one|the\s+first|1st(\s+one)?|option\s*(1|one)|number\s*(1|one)|initial\s+one|first\s+option|first\s+topic|first\s+part|yang\s+pertama|pilihan\s+pertama|nombor\s+(1|satu)|topik\s+pertama|mula-mula|yang\s+awal)\b/.test(t) || t === 'first' || t === 'pertama') return 'former';
  if (/\b(the\s+latter|latter|second\s+one|the\s+second|2nd(\s+one)?|option\s*(2|two)|number\s*(2|two)|last\s+one|second\s+option|second\s+topic|second\s+part|yang\s+kedua|pilihan\s+kedua|nombor\s+(2|dua)|topik\s+kedua|yang\s+akhir)\b/.test(t) || t === 'second' || t === 'kedua') return 'latter';
  if (/^(both|both of them|all of them|either|either one|tell me both|explain both|kedua-duanya|kedua dua|kedua duanya|dua-dua|dua dua|semuanya|kedua2)$/i.test(t) || /\b(both of (those|them)|kedua-duanya)\b/.test(t)) return 'both';
  if (/^(tell me more|more|elaborate|continue|go on|keep going|explain more|what else|anything else|more details|details please|yes|sure|please do|yes please|cerita lanjut|cerita lagi|terangkan lagi|terangkan lanjut|jelaskan lagi|lanjutkan|teruskan|apa lagi|selanjutnya|ya|boleh|silakan)$/i.test(t) || /\b(tell me more about (that|it)|explain (that|it) more|go deeper|cerita lanjut tentang|terangkan lebih lanjut)\b/.test(t)) return 'elaborate';
  return null;
}

function detectQuestionType(t: string): QuestionType {
  if (/\b(compare|difference|versus|vs|different|banding|bandingkan|perbandingan|beza|berbeza|perbezaan|bezakan)\b/.test(t)) return 'compare';
  if (/\b(spin|spins|dive|dives|wobble|silent|crack|fix|repair|diagnose|troubleshoot|problem|issue|broken|pusing|berpusing|junam|menjunam|goyang|bergoyang|oleng|senyap|patah|retak|baiki|membaiki|betulkan|masalah|rosak)\b/.test(t)) return 'troubleshoot';
  if (/^(how|\bhow\b|bagaimana|macam mana|\bcara\b)/.test(t)) return 'how';
  if (/^(why|\bwhy\b|kenapa|mengapa|\bsebab\b)/.test(t)) return 'why';
  if (/^(where|\bwhere\b|di mana|kat mana|\bmana\b)/.test(t)) return 'where';
  if (/^(what|who|which|\bwhat is\b|\bexplain\b|\btell me\b|apa|apakah|siapa|siapakah|terangkan|jelaskan|cerita|ceritakan)/.test(t)) return 'what';
  return 'statement';
}

export function processQuery(rawInput: string, awaitingName = false, preferredLanguage: ChatLanguage = 'en'): NlpAnalysisResult {
  const detectedLanguage = detectLanguage(rawInput, preferredLanguage);
  const v = validateUserInput(rawInput, detectedLanguage);
  if (!v.isValid) {
    return {
      rawInput, normalizedText: rawInput.trim().toLowerCase(), isValid: false, validationError: v.error,
      tokens: [], meaningfulTokens: [], spellingCorrections: [], matchedSynonyms: [], detectedIntent: 'off_topic',
      questionType: 'statement', extractedName: null, followUpRef: null, detectedLanguage, confidence: 0,
    };
  }

  const extractedName = extractUserName(rawInput, awaitingName);
  const rawTokens = rawInput.toLowerCase().replace(/[^\w\s'-]/g, ' ').replace(/\s+/g, ' ').trim().split(' ')
    .flatMap((tok) => (GRAMMAR_SHORTHANDS[tok] ?? tok).split(' '));

  const spellingCorrections: SpellingCorrection[] = [];
  const tokens = rawTokens.map((tok) => {
    const corr = correctSpelling(tok);
    if (corr) { spellingCorrections.push(corr); return corr.corrected; }
    return tok;
  });

  const meaningfulTokens = tokens.filter((t) => t.length > 1 && !STOPWORDS.has(t));
  const normalizedText = tokens.join(' ');
  const matchedSynonyms: SynonymMatch[] = [];
  const scores: Record<string, number> = {};

  for (const m of SYNONYM_MATCHERS) {
    if (m.regex.test(normalizedText)) {
      matchedSynonyms.push({ concept: m.concept, matchedTerm: m.term });
      scores[m.concept] = (scores[m.concept] ?? 0) + m.weight;
    }
  }

  const questionType = detectQuestionType(normalizedText);
  const followUpRef = detectFollowUpReference(normalizedText);
  const has = (c: string) => (scores[c] ?? 0) > 0;
  const unsupported = /\b(how much|price|cost|costs|worth|buy|buying|purchase|sell|selling|shop|store|order|ordering|shipping|deliver|delivery|ringgit|myr|usd|dollar|dollars|rm|cheap|expensive|affordable|budget|online|berapa harga|harga|kos|nilai|beli|membeli|jual|menjual|kedai|tempah|menempah|penghantaran|pos|murah|mahal|bajet|shopee|lazada|weight|weigh|weighs|heavy|kilogram|kg|gram|grams|meter|meters|metre|metres|cm|inch|inches|feet|tall|speed|mph|kmh|record|population|weather|forecast|temperature|hotel|ticket|museum|address|phone|email|website|invented|inventor|founder|creator|berat|berapa berat|sentimeter|inci|kelajuan|laju|rekod|populasi|penduduk|cuaca|ramalan|suhu|tiket|muzium|alamat|telefon|emel|laman web|pencipta|pengasas)\b/i.test(normalizedText);

  let detectedIntent: IntentType = 'off_topic';
  let confidence = 0.25;
  if (extractedName && meaningfulTokens.length <= 6 && questionType === 'statement' && !['origin', 'craft', 'bamboo', 'curing', 'busur', 'sobek', 'diagnose'].some(has)) {
    detectedIntent = 'name_intro'; confidence = 0.95;
  } else if (has('farewell') && meaningfulTokens.length <= 4) {
    detectedIntent = 'farewell'; confidence = 0.92;
  } else if (/\b(who are you|your name|about you|king kangkang|siapa awak|siapa kamu|siapa anda|nama awak|nama kamu|tentang awak|tentang kamu|perkenalkan diri)\b/.test(normalizedText) && !has('origin') && !has('craft')) {
    detectedIntent = 'identity'; confidence = 0.9;
  } else if (has('diagnose')) {
    detectedIntent = 'flight_diagnosis'; confidence = 0.91;
  } else if (unsupported) {
    detectedIntent = 'off_topic'; confidence = 0.2;
  } else if (has('compare')) {
    detectedIntent = 'wau_comparison'; confidence = 0.9;
  } else if (has('busur')) {
    detectedIntent = 'busur_acoustics'; confidence = 0.92;
  } else if (has('sobek')) {
    detectedIntent = 'sobek_decoration'; confidence = 0.91;
  } else if (has('bamboo') || has('curing') || has('craft')) {
    detectedIntent = 'craft_bamboo'; confidence = 0.89;
  } else if (has('name_meaning') && (has('wau_kangkang') || !has('culture'))) {
    detectedIntent = 'name_silhouette'; confidence = 0.88;
  } else if (has('anatomy') || has('teraju')) {
    detectedIntent = 'anatomy_overview'; confidence = 0.87;
  } else if (has('origin') || has('kedah') || has('culture') || has('harvest') || (has('wau_kangkang') && meaningfulTokens.every((t) => PURE_OVERVIEW_WORDS.has(t)))) {
    detectedIntent = 'origin_culture'; confidence = 0.88;
  } else if (has('greeting') && meaningfulTokens.length <= 4) {
    detectedIntent = 'greeting'; confidence = 0.88;
  }

  return {
    rawInput, normalizedText, isValid: true, tokens, meaningfulTokens, spellingCorrections, matchedSynonyms,
    detectedIntent, questionType, extractedName, followUpRef, detectedLanguage, confidence,
  };
}
