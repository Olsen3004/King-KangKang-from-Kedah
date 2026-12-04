import { SYNONYM_CLUSTERS } from './knowledgeBase';
import type { ChatLanguage } from '../types/chat';

export type IntentType =
  | 'greeting'
  | 'name_intro'
  | 'origin_culture'
  | 'name_silhouette'
  | 'craft_bamboo'
  | 'sobek_decoration'
  | 'busur_acoustics'
  | 'flight_diagnosis'
  | 'wau_comparison'
  | 'anatomy_overview'
  | 'farewell'
  | 'identity'
  | 'off_topic';

export type QuestionType = 'what' | 'how' | 'why' | 'where' | 'troubleshoot' | 'compare' | 'statement';

export interface SpellingCorrection {
  original: string;
  corrected: string;
  distance: number;
}

export interface SynonymMatch {
  concept: string;
  matchedTerm: string;
}

export type FollowUpReference = 'former' | 'latter' | 'both' | 'elaborate' | null;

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
  'a', 'an', 'the', 'is', 'are', 'was', 'were', 'am', 'be', 'been', 'being',
  'to', 'of', 'in', 'on', 'at', 'for', 'from', 'by', 'with', 'about', 'as',
  'into', 'like', 'through', 'after', 'over', 'between', 'out', 'against',
  'during', 'without', 'before', 'under', 'around', 'among', 'and', 'but',
  'or', 'so', 'yet', 'if', 'it', 'its', 'this', 'that', 'these', 'those',
  'i', 'me', 'my', 'you', 'your', 'we', 'our', 'they', 'their', 'can', 'could',
  'will', 'would', 'shall', 'should', 'do', 'does', 'did', 'have', 'has', 'had',
  'please', 'tell', 'explain', 'know', 'want', 'wanna', 'just', 'really', 'very',
  'much', 'more', 'some', 'any', 'all', 'also', 'there', 'here', 'then',
  // Bahasa Melayu stopwords
  'yang', 'dan', 'atau', 'di', 'ke', 'dari', 'daripada', 'untuk', 'bagi', 'pada',
  'kepada', 'tentang', 'mengenai', 'pasal', 'dengan', 'adalah', 'ialah', 'itu',
  'ini', 'tersebut', 'saya', 'aku', 'awak', 'kamu', 'anda', 'kita', 'kami',
  'mereka', 'boleh', 'dapat', 'mahu', 'ingin', 'hendak', 'nak', 'akan', 'sudah',
  'telah', 'sedang', 'lagi', 'juga', 'sahaja', 'saja', 'pun', 'lah', 'kah',
  'sila', 'mari', 'tahu', 'lebih', 'sangat', 'amat', 'sekali', 'sebuah', 'satu',
]);

const GRAMMAR_SHORTHANDS: Record<string, string> = {
  hw: 'how',
  wht: 'what',
  wat: 'what',
  y: 'why',
  whr: 'where',
  u: 'you',
  ur: 'your',
  im: 'i am',
  "i'm": 'i am',
  whats: 'what is',
  "what's": 'what is',
  hows: 'how is',
  "how's": 'how is',
  whys: 'why is',
  "why's": 'why is',
  dont: 'do not',
  "don't": 'do not',
  cant: 'cannot',
  "can't": 'cannot',
  wanna: 'want to',
  gonna: 'going to',
  mak: 'make',
  makeing: 'making',
  bmb00: 'bamboo',
  bambo: 'bamboo',
  bambu: 'bamboo',
  thx: 'thanks',
  tq: 'thank you',
  plz: 'please',
  pls: 'please',
  // Bahasa Melayu chat shorthands
  sy: 'saya',
  sya: 'saya',
  knp: 'kenapa',
  nape: 'kenapa',
  mcm: 'macam',
  mcmmn: 'macam mana',
  camne: 'macam mana',
  cmne: 'macam mana',
  bgmn: 'bagaimana',
  yg: 'yang',
  dgn: 'dengan',
  utk: 'untuk',
  nk: 'nak',
  x: 'tidak',
  tak: 'tidak',
  tk: 'tidak',
  xde: 'tiada',
  blh: 'boleh',
  tau: 'tahu',
  dlm: 'dalam',
  kat: 'di',
  org: 'orang',
  sbb: 'sebab',
  skrg: 'sekarang',
  skg: 'sekarang',
  brp: 'berapa',
  hrg: 'harga',
  mekasih: 'terima kasih',
  tqvm: 'terima kasih',
};

const NON_NAME_WORDS = new Set([
  'hi', 'hello', 'hey', 'greetings', 'morning', 'afternoon', 'evening',
  'yes', 'no', 'ok', 'okay', 'sure', 'fine', 'good', 'great', 'thanks',
  'thank', 'bye', 'goodbye', 'what', 'why', 'how', 'where', 'when', 'who',
  'wau', 'kangkang', 'kedah', 'kite', 'kites', 'help', 'skip', 'none',
  'nothing', 'unknown', 'anonymous', 'test', 'testing', 'abc', 'asdf',
  'former', 'latter', 'first', 'second', 'both', 'either', 'neither',
  'more', 'elaborate', 'continue', 'option', 'one',
  'now', 'today', 'tonight', 'yesterday', 'tomorrow', 'actually', 'instead',
  'please', 'pls', 'plz', 'just', 'only', 'also', 'too', 'already', 'again',
  'still', 'yet', 'well', 'so', 'then', 'here', 'there', 'currently',
  'really', 'very', 'maybe', 'probably', 'going', 'trying', 'looking',
  'asking', 'wondering', 'interested', 'ready', 'back', 'new', 'old',
  'sorry', 'pardon', 'excuse', 'change', 'changed', 'rename', 'name',
  'to', 'be', 'is', 'was', 'are', 'for', 'about', 'with', 'me', 'my',
  'your', 'his', 'her', 'its', 'it', 'that', 'this', 'sir', 'king', 'mate',
  'friend', 'bro',
  // Bahasa Melayu non-name, filler & verb words
  'hai', 'helo', 'selamat', 'pagi', 'tengah', 'petang', 'malam', 'hari',
  'ya', 'tidak', 'tak', 'tiada', 'baik', 'bagus', 'hebat', 'terima', 'kasih',
  'jumpa', 'tinggal', 'apa', 'apakah', 'kenapa', 'mengapa', 'bagaimana',
  'macam', 'mana', 'bila', 'siapa', 'siapakah', 'berapa', 'layang', 'tolong',
  'kosong', 'pertama', 'kedua', 'dua', 'ketiga', 'lanjut', 'terus', 'lagi',
  'pilihan', 'satu', 'sekarang', 'tadi', 'esok', 'semalam', 'sebenarnya',
  'saja', 'sahaja', 'juga', 'pula', 'pun', 'masih', 'belum', 'sudah', 'telah',
  'sedang', 'pernah', 'sini', 'situ', 'sana', 'mungkin', 'cuba', 'tanya',
  'bertanya', 'mahu', 'nak', 'ingin', 'hendak', 'suka', 'ada', 'boleh',
  'berminat', 'mencari', 'datang', 'rasa', 'sedia', 'baharu', 'lama', 'maaf',
  'tukar', 'ubah', 'namakan', 'panggil', 'gelar', 'nama', 'kepada', 'jadi',
  'sebagai', 'ialah', 'adalah', 'ini', 'itu', 'tuan', 'raja', 'kawan',
  'sahabat', 'abang', 'kakak', 'cik', 'encik', 'puan', 'sila', 'beritahu',
  'terangkan', 'jelaskan', 'cerita', 'ceritakan', 'pasal', 'tentang', 'mengenai',
]);

// Build flat domain vocabulary from synonym clusters + key Malay/English craft terms
const EXTRA_DOMAIN_WORDS = [
  'kangkang', 'kedah', 'buluh', 'duri', 'betong', 'minyak', 'busur', 'dengung',
  'ibus', 'sobek', 'ukir', 'kertas', 'tepung', 'teraju', 'sayap', 'pinggang',
  'kepala', 'tulang', 'belakang', 'ekor', 'kaki', 'pisau', 'raut', 'bendang',
  'menuai', 'angin', 'timur', 'awan', 'larat', 'ketumbit', 'rebung', 'bubuk',
  'merendam', 'imbangan', 'king', 'bamboo', 'heritage', 'culture',
  'significance', 'traditional', 'techniques', 'aerodynamics', 'silhouette',
  'symmetry', 'monsoon', 'harvest', 'diagnostic', 'troubleshoot', 'craftsman',
];

const DOMAIN_VOCABULARY: string[] = Array.from(
  new Set([
    ...EXTRA_DOMAIN_WORDS,
    ...Object.values(SYNONYM_CLUSTERS)
      .flat()
      .flatMap((phrase) => phrase.split(/\s+/))
      .filter((w) => w.length >= 3),
  ]),
);

const MALAY_LANGUAGE_MARKERS = new Set([
  'saya', 'aku', 'awak', 'kamu', 'anda', 'kita', 'kami', 'apa', 'apakah',
  'kenapa', 'mengapa', 'bagaimana', 'macam', 'mana', 'siapa', 'siapakah',
  'bila', 'berapa', 'boleh', 'tidak', 'tak', 'tiada', 'nak', 'mahu', 'ingin',
  'hendak', 'yang', 'atau', 'dan', 'tentang', 'mengenai', 'pasal', 'untuk',
  'bagi', 'dari', 'daripada', 'pada', 'kepada', 'dengan', 'ialah', 'adalah',
  'selamat', 'assalamualaikum', 'terima', 'kasih', 'tolong', 'cerita',
  'ceritakan', 'terangkan', 'jelaskan', 'beritahu', 'asal', 'usul', 'sejarah',
  'warisan', 'buat', 'membuat', 'membina', 'cara', 'masalah', 'harga', 'beli',
  'membeli', 'jual', 'menjual', 'sekarang', 'panggil', 'tukar', 'ubah',
  'pertama', 'kedua', 'ketiga', 'lanjut', 'pusing', 'berpusing', 'menjunam',
  'jatuh', 'senyap', 'patah', 'goyang', 'bergoyang', 'seimbang', 'corak',
  'ukiran', 'kertas', 'tali', 'angin', 'bunyi', 'berbunyi', 'berat', 'khabar',
  'layang', 'sawah', 'pagi', 'petang', 'malam', 'tengah', 'hari', 'pula',
  'juga', 'lagi', 'sahaja', 'saja', 'sudah', 'sedang', 'masih', 'belum',
]);

const ENGLISH_LANGUAGE_MARKERS = new Set([
  'what', 'whats', 'why', 'how', 'where', 'when', 'who', 'which', 'tell',
  'explain', 'describe', 'my', 'your', 'is', 'are', 'am', 'was', 'were',
  'the', 'and', 'or', 'for', 'about', 'with', 'from', 'this', 'that',
  'price', 'cost', 'worth', 'buy', 'sell', 'heavy', 'weight', 'former',
  'latter', 'both', 'first', 'second', 'hello', 'hi', 'hey', 'good',
  'morning', 'afternoon', 'evening', 'please', 'thanks', 'thank', 'change',
  'rename', 'call', 'name', 'much', 'many', 'make', 'making', 'craft',
  'origin', 'history', 'kite', 'kites', 'bamboo', 'meaning', 'compare',
  'difference', 'fix', 'repair', 'spin', 'spinning', 'dive', 'silent',
]);

export function detectLanguage(
  rawInput: string,
  preferredLanguage: ChatLanguage = 'en',
): ChatLanguage {
  const lower = rawInput
    .toLowerCase()
    .replace(/[^\w\s'-]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  if (!lower) return preferredLanguage;

  const rawWords = lower.split(' ').flatMap((tok) => {
    const expanded = GRAMMAR_SHORTHANDS[tok];
    return expanded ? expanded.split(' ') : [tok];
  });

  let malayScore = 0;
  let englishScore = 0;

  if (/\b(nama saya|macam mana|di mana|terima kasih|apa khabar|selamat pagi|selamat petang|selamat malam|selamat tengah hari|yang pertama|yang kedua|kedua-duanya|asal usul|berapa harga)\b/.test(lower)) {
    malayScore += 3;
  }
  if (/\b(my name is|how much|what is|why is|tell me|the former|the latter|good morning|good afternoon|good evening|thank you|change my name)\b/.test(lower)) {
    englishScore += 3;
  }

  for (const word of rawWords) {
    if (MALAY_LANGUAGE_MARKERS.has(word)) malayScore += 1;
    if (ENGLISH_LANGUAGE_MARKERS.has(word)) englishScore += 1;
  }

  if (malayScore > englishScore) return 'ms';
  if (englishScore > malayScore) return 'en';
  return preferredLanguage;
}

export function getTimeGreeting(date?: Date): 'Good morning' | 'Good afternoon' | 'Good evening';
export function getTimeGreeting(date: Date, language: 'en'): 'Good morning' | 'Good afternoon' | 'Good evening';
export function getTimeGreeting(date: Date, language: 'ms'): 'Selamat pagi' | 'Selamat tengah hari' | 'Selamat petang' | 'Selamat malam';
export function getTimeGreeting(date: Date, language: ChatLanguage): string;
export function getTimeGreeting(date: Date = new Date(), language: ChatLanguage = 'en'): string {
  const hour = date.getHours();
  if (language === 'ms') {
    if (hour < 12) return 'Selamat pagi';
    if (hour < 14) return 'Selamat tengah hari';
    if (hour < 18) return 'Selamat petang';
    return 'Selamat malam';
  }
  if (hour < 12) {
    return 'Good morning';
  }
  if (hour < 18) {
    return 'Good afternoon';
  }
  return 'Good evening';
}

export function levenshteinDistance(a: string, b: string): number {
  const m = a.length;
  const n = b.length;
  if (m === 0) return n;
  if (n === 0) return m;

  const dp: number[][] = Array.from({ length: m + 1 }, () => Array(n + 1).fill(0));
  for (let i = 0; i <= m; i++) dp[i][0] = i;
  for (let j = 0; j <= n; j++) dp[0][j] = j;

  for (let i = 1; i <= m; i++) {
    for (let j = 1; j <= n; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      dp[i][j] = Math.min(
        dp[i - 1][j] + 1,
        dp[i][j - 1] + 1,
        dp[i - 1][j - 1] + cost,
      );
    }
  }
  return dp[m][n];
}

const COMMON_ENGLISH_GUARD = new Set([
  'price', 'cost', 'worth', 'buy', 'sell', 'shop', 'store', 'order', 'ship',
  'much', 'many', 'one', 'two', 'three', 'ringgit', 'dollar', 'dollars', 'money',
  'heavy', 'weight', 'weigh', 'size', 'tall', 'long', 'high', 'fast', 'slow',
  'today', 'tomorrow', 'yesterday', 'bitcoin', 'crypto',
  'stock', 'weather', 'forecast', 'temperature', 'population', 'hotel', 'ticket',
  'movie', 'pizza', 'burger', 'phone', 'laptop', 'computer',
  'house', 'water', 'friend', 'school', 'class', 'teacher', 'student', 'assignment',
  'world', 'country', 'state', 'place', 'thing', 'person', 'people', 'color',
  'sound', 'shape', 'video', 'photo', 'image', 'write', 'speak', 'think',
  'former', 'latter', 'first', 'second', 'option', 'choice', 'either', 'neither',
  'mentioned', 'earlier', 'previous', 'continue', 'elaborate', 'detail', 'details',
  'explain', 'both', 'more', 'number', 'year', 'years', 'old', 'time', 'date',
  // Common Bahasa Melayu lexicon guard so valid Malay words are not distorted into English typos
  'berapa', 'harga', 'beli', 'membeli', 'jual', 'menjual', 'kedai', 'berat', 'warna',
  'bunyi', 'bentuk', 'orang', 'cuaca', 'tempat', 'masa', 'kawan', 'sekolah', 'rumah',
  'makan', 'minum', 'kereta', 'sekarang', 'macam', 'mana', 'kenapa', 'mengapa',
  'bagaimana', 'pertama', 'kedua', 'lanjut', 'boleh', 'tidak', 'mahu', 'ingin',
  'hendak', 'cerita', 'ceritakan', 'terangkan', 'jelaskan', 'siapa', 'siapakah',
  'awak', 'kamu', 'anda', 'tentang', 'mengenai', 'pasal', 'adalah', 'ialah',
  'dengan', 'untuk', 'dalam', 'sebab', 'kerana', 'kalau', 'jika', 'tetapi',
  'atau', 'tinggi', 'panjang', 'kecil', 'besar', 'kanan', 'kiri', 'semua',
  'selamat', 'pagi', 'petang', 'malam', 'tengah', 'hari', 'terima', 'kasih',
  'tolong', 'tukar', 'ubah', 'panggil', 'nama', 'kepada', 'apakah', 'bilakah',
  'hujan', 'panas', 'suhu', 'kedua-duanya', 'juga', 'pula', 'sudah', 'sedang',
]);

export function correctSpelling(token: string, vocabulary: string[] = DOMAIN_VOCABULARY): SpellingCorrection | null {
  if (
    token.length < 4 ||
    STOPWORDS.has(token) ||
    COMMON_ENGLISH_GUARD.has(token) ||
    vocabulary.includes(token)
  ) {
    return null;
  }

  const maxDistance = token.length >= 6 ? 2 : 1;
  let bestWord: string | null = null;
  let bestDist = Infinity;

  for (const candidate of vocabulary) {
    if (Math.abs(candidate.length - token.length) > maxDistance) continue;
    const dist = levenshteinDistance(token, candidate);
    if (dist > 0 && dist <= maxDistance && dist < bestDist) {
      bestDist = dist;
      bestWord = candidate;
    }
  }

  if (!bestWord) return null;
  return {
    original: token,
    corrected: bestWord,
    distance: bestDist,
  };
}

export function validateUserInput(
  raw: string,
  language: ChatLanguage = 'en',
): { isValid: boolean; error?: string } {
  const trimmed = raw.trim();
  const isMs = language === 'ms';

  if (!trimmed) {
    return {
      isValid: false,
      error: isMs
        ? 'Sila taip soalan, ucapan, atau nama anda sebelum menghantar mesej.'
        : 'Please share a question, greeting, or your name before sending.',
    };
  }
  if (trimmed.length > 500) {
    return {
      isValid: false,
      error: isMs
        ? 'Mesej anda agak panjang (melebihi 500 aksara). Sila ajukan satu soalan yang ringkas pada satu masa.'
        : 'That message is quite long (over 500 characters). Please ask one focused question at a time so I can examine it thoroughly.',
    };
  }
  // Reject pure punctuation or digits without letters
  if (!/[a-zA-Z]/.test(trimmed)) {
    return {
      isValid: false,
      error: isMs
        ? 'Saya hanya mengesan simbol atau nombor. Sila tulis dalam perkataan supaya kita dapat berbual dengan lancar.'
        : 'I could only detect symbols or numbers. Please write in words so we can converse properly.',
    };
  }
  // Detect repeated single-character mash like "aaaaaa" or "zzzzzz"
  if (/^(.)\1{4,}$/i.test(trimmed.replace(/\s+/g, ''))) {
    return {
      isValid: false,
      error: isMs
        ? 'Huruf berulang itu kelihatan seperti tersalah tekan papan kekunci. Tanyalah apa-apa sahaja tentang Wau Kangkang Kedah!'
        : 'Those repeated characters look like an accidental keystroke. Ask me anything about Kedah’s Wau Kangkang!',
    };
  }
  // Detect obvious keyboard-mash gibberish (single long token >= 7 chars with zero vowels)
  const words = trimmed.toLowerCase().split(/\s+/);
  if (words.length === 1 && words[0].length >= 7 && !/[aeiouy]/i.test(words[0])) {
    return {
      isValid: false,
      error: isMs
        ? 'Saya kurang mengenali perkataan tersebut. Boleh anda ungkapkan semula soalan tentang Wau Kangkang?'
        : 'I could not recognize that word. Could you rephrase your question about Wau Kangkang?',
    };
  }
  return { isValid: true };
}

function sanitizeCandidateName(candidate: string): string | null {
  const cleaned = candidate
    .replace(/[^a-zA-Z\s'-]/g, ' ')
    .trim()
    .replace(/\s+/g, ' ');
  if (!cleaned || cleaned.length < 2 || cleaned.length > 32) return null;

  const parts = cleaned.split(' ').slice(0, 3);
  if (parts.some((p) => NON_NAME_WORDS.has(p.toLowerCase()))) {
    return null;
  }
  // Reject single-letter or repeated-character fake names like "aaa"
  if (parts.every((p) => p.length < 2 || /^(.)\1+$/i.test(p))) {
    return null;
  }
  return parts
    .map((p) => p.charAt(0).toUpperCase() + p.slice(1).toLowerCase())
    .join(' ');
}

export function extractUserName(rawInput: string, awaitingName: boolean): string | null {
  const trimmed = rawInput.trim();

  // Explicit intro and name-change patterns (English + Bahasa Melayu, skipping optional filler words)
  const patterns = [
    /(?:change(?:d)?\s+(?:my\s+)?name\s+to|rename\s+(?:me|myself)\s+to|set\s+(?:my\s+)?name\s+to|update\s+(?:my\s+)?name\s+to|tukar(?:kan)?\s+nama\s+(?:saya\s+)?(?:kepada|ke)|ubah\s+nama\s+(?:saya\s+)?(?:kepada|ke)|panggil\s+saya(?:\s+sebagai)?|gelar\s+saya(?:\s+sebagai)?|nama\s+saya(?:\s+ialah|\s+adalah)?|my\s+name\s+is|name's|i\s+am|i'm|im|call\s+me|this\s+is|saya(?:\s+ialah)?)\s+(?:(?:now|actually|instead|currently|sekarang|pula|juga)\s+)?([a-zA-Z][a-zA-Z\s'-]{1,28})/i,
    /^(?:hi|hello|hey|hai|helo|good morning|good afternoon|good evening|selamat pagi|selamat tengah hari|selamat petang|selamat malam|assalamualaikum)[,!\s]+(?:i\s+am|i'm|im|my\s+name\s+is|nama\s+saya(?:\s+ialah)?|saya)\s+(?:(?:now|actually|instead|sekarang|pula)\s+)?([a-zA-Z][a-zA-Z\s'-]{1,28})/i,
  ];

  for (const pattern of patterns) {
    const match = trimmed.match(pattern);
    if (match?.[1]) {
      // Stop before trailing clauses, verbs, or temporal/filler words
      const beforeClause = match[1].split(
        /\b(?:now|actually|instead|today|tonight|currently|please|pls|plz|thank|thanks|and|but|so|because|since|from|here|there|nice|pleased|want|tell|can|could|would|should|what|how|why|where|when|who|to|for|about|with|just|too|also|already|again|sekarang|pula|juga|saja|sahaja|hari ini|dan|tapi|tetapi|sebab|kerana|untuk|tentang|mengenai|pasal|nak|mahu|ingin|hendak|suka|tanya|bertanya|boleh|ada|tak|tidak|terima kasih|sila)\b/i,
      )[0];
      const name = sanitizeCandidateName(beforeClause);
      if (name) return name;
    }
  }

  // If King KangKang specifically just asked for their name, accept a clean 1-2 word name reply
  if (awaitingName) {
    const wordCount = trimmed.split(/\s+/).length;
    const looksLikeQuestion =
      /\?/.test(trimmed) ||
      /^(what|how|why|where|when|who|can|tell|explain|show|apa|apakah|kenapa|mengapa|bagaimana|macam|mana|bila|siapa|berapa|boleh|cerita|terangkan|jelaskan)\b/i.test(
        trimmed,
      );
    if (wordCount <= 2 && !looksLikeQuestion) {
      return sanitizeCandidateName(trimmed);
    }
  }

  return null;
}

function detectQuestionType(normalizedText: string): QuestionType {
  if (/\b(compare|difference|versus|vs|different|banding|bandingkan|perbandingan|beza|berbeza|perbezaan|bezakan)\b/.test(normalizedText)) {
    return 'compare';
  }
  if (/\b(spin|spins|dive|dives|wobble|silent|crack|fix|repair|diagnose|troubleshoot|problem|issue|broken|pusing|berpusing|junam|menjunam|goyang|bergoyang|oleng|senyap|patah|retak|baiki|membaiki|betulkan|masalah|rosak)\b/.test(normalizedText)) {
    return 'troubleshoot';
  }
  if (/^(how|\bhow\b|bagaimana|macam mana|\bcara\b)/.test(normalizedText)) return 'how';
  if (/^(why|\bwhy\b|kenapa|mengapa|\bsebab\b)/.test(normalizedText)) return 'why';
  if (/^(where|\bwhere\b|di mana|kat mana|\bmana\b)/.test(normalizedText)) return 'where';
  if (/^(what|who|which|\bwhat is\b|\bexplain\b|\btell me\b|apa|apakah|siapa|siapakah|terangkan|jelaskan|cerita|ceritakan)/.test(normalizedText)) {
    return 'what';
  }
  return 'statement';
}

export function detectFollowUpReference(normalizedText: string): FollowUpReference {
  const text = normalizedText.trim().toLowerCase();
  if (!text) return null;

  if (
    /\b(the\s+former|former|first\s+one|the\s+first|1st(\s+one)?|option\s*(1|one)|number\s*(1|one)|initial\s+one|first\s+option|first\s+topic|first\s+part|yang\s+pertama|pilihan\s+pertama|nombor\s+(1|satu)|topik\s+pertama|mula-mula|yang\s+awal)\b/.test(
      text,
    ) ||
    text === 'first' ||
    text === 'pertama'
  ) {
    return 'former';
  }

  if (
    /\b(the\s+latter|latter|second\s+one|the\s+second|2nd(\s+one)?|option\s*(2|two)|number\s*(2|two)|last\s+one|second\s+option|second\s+topic|second\s+part|yang\s+kedua|pilihan\s+kedua|nombor\s+(2|dua)|topik\s+kedua|yang\s+akhir)\b/.test(
      text,
    ) ||
    text === 'second' ||
    text === 'kedua'
  ) {
    return 'latter';
  }

  if (
    /^(both|both of them|all of them|either|either one|tell me both|explain both|kedua-duanya|kedua dua|kedua duanya|dua-dua|dua dua|semuanya|kedua2)$/i.test(text) ||
    /\bboth of (those|them)\b/.test(text) ||
    /\bkedua-duanya\b/.test(text)
  ) {
    return 'both';
  }

  if (
    /^(tell me more|more|elaborate|continue|go on|keep going|explain more|what else|anything else|more details|details please|yes|sure|please do|yes please|cerita lanjut|cerita lagi|terangkan lagi|terangkan lanjut|jelaskan lagi|lanjutkan|teruskan|apa lagi|selanjutnya|ya|boleh|silakan)$/i.test(
      text,
    ) ||
    /\b(tell me more about (that|it)|explain (that|it) more|go deeper|cerita lanjut tentang|terangkan lebih lanjut)\b/.test(text)
  ) {
    return 'elaborate';
  }

  return null;
}

function detectUnsupportedTopic(text: string): boolean {
  // Commerce, pricing, purchasing, or sales queries (not in KB)
  if (
    /\b(how much|price|cost|costs|worth|buy|buying|purchase|sell|selling|shop|store|order|ordering|shipping|deliver|delivery|ringgit|myr|usd|dollar|dollars|rm|cheap|expensive|affordable|budget|online|berapa harga|harga|kos|nilai|beli|membeli|jual|menjual|kedai|tempah|menempah|penghantaran|pos|murah|mahal|bajet|shopee|lazada)\b/i.test(
      text,
    )
  ) {
    return true;
  }

  // Exact undocumented specs, world records, travel, weather, demographics, etc.
  if (
    /\b(weight|weigh|weighs|heavy|kilogram|kg|gram|grams|meter|meters|metre|metres|cm|inch|inches|feet|tall|speed|mph|kmh|record|population|weather|forecast|temperature|hotel|ticket|museum|address|phone|email|website|invented|inventor|founder|creator|berat|berapa berat|sentimeter|inci|kelajuan|laju|rekod|populasi|penduduk|cuaca|ramalan|suhu|tiket|muzium|alamat|telefon|emel|laman web|pencipta|pengasas)\b/i.test(
      text,
    )
  ) {
    return true;
  }

  return false;
}

const PURE_OVERVIEW_WORDS = new Set([
  'what', 'whats', 'tell', 'explain', 'describe', 'introduce', 'introduction',
  'overview', 'info', 'information', 'summary', 'mean', 'means',
  'wau', 'kangkang', 'kedah', 'kite', 'kites', 'layang', 'terkangkang', 'traditional', 'malaysian',
  // Bahasa Melayu overview terms
  'apa', 'apakah', 'maksud', 'erti', 'cerita', 'ceritakan', 'terangkan', 'jelaskan',
  'pengenalan', 'maklumat', 'ringkasan', 'tradisional', 'malaysia', 'pasal', 'tentang',
  'mengenai', 'ialah', 'adalah',
]);

export function processQuery(
  rawInput: string,
  awaitingName = false,
  preferredLanguage: ChatLanguage = 'en',
): NlpAnalysisResult {
  const detectedLanguage = detectLanguage(rawInput, preferredLanguage);
  const validation = validateUserInput(rawInput, detectedLanguage);
  if (!validation.isValid) {
    return {
      rawInput,
      normalizedText: rawInput.trim().toLowerCase(),
      isValid: false,
      validationError: validation.error,
      tokens: [],
      meaningfulTokens: [],
      spellingCorrections: [],
      matchedSynonyms: [],
      detectedIntent: 'off_topic',
      questionType: 'statement',
      extractedName: null,
      followUpRef: null,
      detectedLanguage,
      confidence: 0,
    };
  }

  const extractedName = extractUserName(rawInput, awaitingName);

  // Step 1: Lowercase, strip punctuation, expand grammar shorthands
  const baseClean = rawInput
    .toLowerCase()
    .replace(/[^\w\s'-]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

  const rawTokens = baseClean.split(' ').flatMap((tok) => {
    const expanded = GRAMMAR_SHORTHANDS[tok];
    return expanded ? expanded.split(' ') : [tok];
  });

  const normalizedText = rawTokens.join(' ');

  // Step 2: Spell correction against domain lexicon
  const spellingCorrections: SpellingCorrection[] = [];
  const correctedTokens = rawTokens.map((tok) => {
    const correction = correctSpelling(tok);
    if (correction) {
      spellingCorrections.push(correction);
      return correction.corrected;
    }
    return tok;
  });

  const meaningfulTokens = correctedTokens.filter((t) => t.length > 1 && !STOPWORDS.has(t));
  const correctedText = correctedTokens.join(' ');

  // Step 3: Synonym expansion
  const matchedSynonyms: SynonymMatch[] = [];
  const conceptScores: Record<string, number> = {};

  for (const [concept, terms] of Object.entries(SYNONYM_CLUSTERS)) {
    for (const term of terms) {
      const regex = new RegExp(`\\b${term.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\b`, 'i');
      if (regex.test(correctedText)) {
        matchedSynonyms.push({ concept, matchedTerm: term });
        conceptScores[concept] = (conceptScores[concept] ?? 0) + (term.includes(' ') ? 2 : 1);
      }
    }
  }

  const questionType = detectQuestionType(correctedText);
  const followUpRef = detectFollowUpReference(correctedText);

  // Step 4: Intent classification with rule priority
  let detectedIntent: IntentType = 'off_topic';
  let confidence = 0.4;

  const has = (c: string) => (conceptScores[c] ?? 0) > 0;
  const isUnsupported = detectUnsupportedTopic(correctedText);
  const isPureOverviewQuery =
    has('wau_kangkang') &&
    meaningfulTokens.every((t) => PURE_OVERVIEW_WORDS.has(t));

  if (
    extractedName &&
    meaningfulTokens.length <= 6 &&
    questionType === 'statement' &&
    !has('origin') &&
    !has('craft') &&
    !has('bamboo') &&
    !has('curing') &&
    !has('busur') &&
    !has('sobek') &&
    !has('diagnose')
  ) {
    detectedIntent = 'name_intro';
    confidence = 0.95;
  } else if (has('farewell') && meaningfulTokens.length <= 4) {
    detectedIntent = 'farewell';
    confidence = 0.92;
  } else if (
    /\b(who are you|your name|about you|king kangkang|siapa awak|siapa kamu|siapa anda|nama awak|nama kamu|tentang awak|tentang kamu|perkenalkan diri)\b/.test(
      correctedText,
    ) &&
    !has('origin') &&
    !has('craft')
  ) {
    detectedIntent = 'identity';
    confidence = 0.9;
  } else if (has('diagnose')) {
    detectedIntent = 'flight_diagnosis';
    confidence = 0.91;
  } else if (isUnsupported) {
    detectedIntent = 'off_topic';
    confidence = 0.2;
  } else if (has('compare')) {
    detectedIntent = 'wau_comparison';
    confidence = 0.9;
  } else if (has('busur')) {
    detectedIntent = 'busur_acoustics';
    confidence = 0.92;
  } else if (has('sobek')) {
    detectedIntent = 'sobek_decoration';
    confidence = 0.91;
  } else if (has('bamboo') || has('curing') || has('craft')) {
    detectedIntent = 'craft_bamboo';
    confidence = 0.89;
  } else if (has('name_meaning') && (has('wau_kangkang') || !has('culture'))) {
    detectedIntent = 'name_silhouette';
    confidence = 0.88;
  } else if (has('anatomy') || has('teraju')) {
    detectedIntent = 'anatomy_overview';
    confidence = 0.87;
  } else if (has('origin') || has('kedah') || has('culture') || has('harvest')) {
    detectedIntent = 'origin_culture';
    confidence = 0.88;
  } else if (isPureOverviewQuery) {
    detectedIntent = 'origin_culture';
    confidence = 0.82;
  } else if (has('greeting') && meaningfulTokens.length <= 4) {
    detectedIntent = 'greeting';
    confidence = 0.88;
  } else {
    detectedIntent = 'off_topic';
    confidence = 0.25;
  }

  return {
    rawInput,
    normalizedText: correctedText,
    isValid: true,
    tokens: correctedTokens,
    meaningfulTokens,
    spellingCorrections,
    matchedSynonyms,
    detectedIntent,
    questionType,
    extractedName,
    followUpRef,
    detectedLanguage,
    confidence,
  };
}
