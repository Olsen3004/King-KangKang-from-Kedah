import type { ChatChoice, ChatLanguage } from '../types/chat';
import { DIAGNOSTIC_RULES, DiagnosticRule, SEMANTIC_EDGES } from './knowledgeBase';
import { FollowUpReference, getTimeGreeting, IntentType, NlpAnalysisResult, processQuery } from './nlpProcessor';

export interface LastBotContext { ruleFired?: string; text?: string; }
export interface InferenceResult {
  replyText: string; choices: ChatChoice[]; activeNodeIds: string[]; activeEdgeIds: string[]; ruleFired: string;
  matchedDiagnosis: DiagnosticRule | null; analysis: NlpAnalysisResult;
  updatedUserName: string | null; stillAwaitingName: boolean; language: ChatLanguage;
}

function getBubbleChoices(ruleFired: string, lang: ChatLanguage): ChatChoice[] {
  const ms = lang === 'ms';
  const c = {
    origin: {
      label: ms ? 'Asal usul di Kedah' : 'Origin in Kedah',
      prompt: ms ? 'Di manakah asal usul Wau Kangkang di Kedah?' : 'Where did Wau Kangkang originate in Kedah?',
    },
    name: {
      label: ms ? 'Kenapa "Kangkang"?' : 'Why "Kangkang"?',
      prompt: ms ? 'Mengapakah ia dinamakan Wau Kangkang?' : 'Why is it named Wau Kangkang?',
    },
    bamboo: {
      label: ms ? 'Rawatan buluh' : 'Bamboo curing',
      prompt: ms ? 'Bagaimanakah cara memilih dan merendam buluh duri?' : 'How do artisans cure bamboo for the frame?',
    },
    sobek: {
      label: ms ? 'Seni ukiran sobek' : 'Sobek floral art',
      prompt: ms ? 'Bagaimanakah seni ukiran sobek dibuat?' : 'How are floral sobek patterns carved?',
    },
    busur: {
      label: ms ? 'Busur berdengung' : 'Singing busur bow',
      prompt: ms ? 'Bagaimanakah busur wau menghasilkan bunyi dengung?' : 'How does the busur humming bow work?',
    },
    compare: {
      label: ms ? 'Bandingkan dengan Wau Bulan' : 'Compare with Wau Bulan',
      prompt: ms ? 'Apakah perbezaan Wau Kangkang dan Wau Bulan?' : 'Compare Wau Kangkang with Wau Bulan',
    },
    anatomy: {
      label: ms ? 'Bahagian anatomi' : 'Anatomy parts',
      prompt: ms ? 'Terangkan bahagian anatomi Wau Kangkang' : 'Explain the six anatomy parts of Wau Kangkang',
    },
    fixSpin: {
      label: ms ? 'Baiki wau berpusing' : 'Fix spinning kite',
      prompt: ms ? 'Wau saya berpusing ke satu arah' : 'My kite keeps spinning to one side',
    },
    fixBusur: {
      label: ms ? 'Baiki busur senyap' : 'Fix silent busur',
      prompt: ms ? 'Kenapa busur wau saya senyap?' : 'Why is my busur silent?',
    },
    fixDive: {
      label: ms ? 'Baiki wau menjunam' : 'Fix nose-diving',
      prompt: ms ? 'Wau saya menjunam dalam angin' : 'My kite nose-dives in wind',
    },
    fixGust: {
      label: ms ? 'Wau goyang angin kuat' : 'Fix gust wobble',
      prompt: ms ? 'Wau saya bergoyang kuat dalam angin kencang' : 'My kite wobbles in strong gusts',
    },
  };

  switch (ruleFired) {
    case 'RULE_INITIAL_TIME_GREETING':
    case 'RULE_RETURNING_VISITOR_GREETING':
    case 'RULE_NAME_REGISTRATION':
    case 'RULE_GREETING_RESPONSE':
    case 'RULE_IDENTITY_INTRODUCTION':
    case 'EXCEPTION_INVALID_INPUT':
    case 'EXCEPTION_OUT_OF_DOMAIN_GUARD':
      return [c.origin, c.bamboo, c.busur];
    case 'RULE_SEMANTIC_ORIGIN_CULTURE':
    case 'RULE_SEMANTIC_ORIGIN_AND_SILHOUETTE':
      return [c.name, c.bamboo, c.busur];
    case 'RULE_SEMANTIC_NAME_SILHOUETTE':
      return [c.compare, c.anatomy, c.bamboo];
    case 'RULE_SEMANTIC_BAMBOO_CRAFT':
    case 'RULE_SEMANTIC_BAMBOO_AND_BUSUR':
      return [c.sobek, c.busur, c.anatomy];
    case 'RULE_SEMANTIC_SOBEK_ART':
      return [c.busur, c.anatomy, c.compare];
    case 'RULE_SEMANTIC_BUSUR_ACOUSTICS':
      return [c.fixBusur, c.anatomy, c.sobek];
    case 'RULE_SEMANTIC_REGIONAL_COMPARISON':
      return [c.name, c.origin, c.anatomy];
    case 'RULE_SEMANTIC_ANATOMY_BLUEPRINT':
    case 'RULE_SEMANTIC_COMPLETE_OVERVIEW':
      return [c.sobek, c.busur, c.fixSpin];
    case 'RULE_SPIN_ASYMMETRY':
      return [c.fixDive, c.fixGust, c.anatomy];
    case 'RULE_NOSE_DIVE':
      return [c.fixSpin, c.fixGust, c.anatomy];
    case 'RULE_SILENT_BUSUR':
      return [c.busur, c.fixSpin, c.bamboo];
    case 'RULE_BAMBOO_CRACK_ROT':
      return [c.bamboo, c.anatomy, c.fixSpin];
    case 'RULE_GUST_WOBBLE':
      return [c.fixDive, c.fixSpin, c.anatomy];
    case 'RULE_FAREWELL':
      return [c.origin, c.busur];
    default:
      return [c.origin, c.bamboo, c.fixSpin];
  }
}

export function createInitialGreetingMessage(existingUserName: string | null, now: Date = new Date(), language: ChatLanguage = 'en') {
  const tg = getTimeGreeting(now, language);
  const ms = language === 'ms';
  if (existingUserName) {
    return {
      text: ms
        ? `${tg}, ${existingUserName}! Selamat kembali ke bengkel diraja King KangKang. Angin musim menuai di bendang padi Kedah bertiup nyaman hari ini—bahagian mana tentang warisan Wau Kangkang, bentuk terkangkang, atau seni buluh tradisional yang ingin anda terokai?`
        : `${tg}, ${existingUserName}! Welcome back to the royal workshop of King KangKang. The harvest breezes over Kedah’s paddy fields are gentle today—what aspect of Wau Kangkang’s heritage, splayed silhouette, or traditional bamboo craft would you like to explore next?`,
      activeNodeIds: ['wau_kangkang', 'kedah_heritage'], activeEdgeIds: ['e1'],
      ruleFired: 'RULE_RETURNING_VISITOR_GREETING', awaitingName: false, language,
      choices: getBubbleChoices('RULE_RETURNING_VISITOR_GREETING', language),
    };
  }
  return {
    text: ms
      ? `${tg}! Saya King KangKang, raja wau diraja serta penjaga warisan Wau Kangkang tradisional dari Kedah. Di seluruh dataran padi utara kita, layang-layang berkaki terbuka ini mengalunkan irama busur buluh setiap kali angin menuai bertiup. Sebelum kita melangkah masuk ke bengkel, siapakah nama anda?`
      : `${tg}! I am King KangKang, crowned Wau King and royal guardian of Kedah’s traditional Wau Kangkang. Across our northern paddy plains, this wide-legged kite sings with a bamboo busur bow whenever harvest winds blow. Before we step into the workshop, what name should I call you?`,
    activeNodeIds: ['wau_kangkang', 'kedah_heritage', 'busur_bow'], activeEdgeIds: ['e1', 'e7'],
    ruleFired: 'RULE_INITIAL_TIME_GREETING', awaitingName: true, language,
    choices: getBubbleChoices('RULE_INITIAL_TIME_GREETING', language),
  };
}

const edgesBetween = (ids: string[]) => {
  const s = new Set(ids);
  return SEMANTIC_EDGES.filter((e) => s.has(e.from) && s.has(e.to)).map((e) => e.id);
};

function diagnoseFromText(norm: string): DiagnosticRule {
  let best = DIAGNOSTIC_RULES[0], bestScore = -1;
  for (const r of DIAGNOSTIC_RULES) {
    let sc = 0;
    for (const kw of r.symptomKeywords) if (norm.includes(kw)) sc += kw.includes(' ') ? 3 : 2;
    if (sc > bestScore) { bestScore = sc; best = r; }
  }
  return best;
}

const FOLLOWUP_MAP: Record<string, { former: IntentType; latter: IntentType; elaborate: IntentType }> = {
  RULE_INITIAL_TIME_GREETING: { former: 'origin_culture', latter: 'busur_acoustics', elaborate: 'origin_culture' },
  RULE_RETURNING_VISITOR_GREETING: { former: 'origin_culture', latter: 'craft_bamboo', elaborate: 'origin_culture' },
  RULE_NAME_REGISTRATION: { former: 'origin_culture', latter: 'craft_bamboo', elaborate: 'origin_culture' },
  RULE_GREETING_RESPONSE: { former: 'origin_culture', latter: 'craft_bamboo', elaborate: 'origin_culture' },
  RULE_IDENTITY_INTRODUCTION: { former: 'origin_culture', latter: 'craft_bamboo', elaborate: 'origin_culture' },
  RULE_SEMANTIC_NAME_SILHOUETTE: { former: 'wau_comparison', latter: 'craft_bamboo', elaborate: 'wau_comparison' },
  RULE_SEMANTIC_ORIGIN_CULTURE: { former: 'craft_bamboo', latter: 'busur_acoustics', elaborate: 'name_silhouette' },
  RULE_SEMANTIC_BAMBOO_CRAFT: { former: 'sobek_decoration', latter: 'anatomy_overview', elaborate: 'sobek_decoration' },
  RULE_SEMANTIC_SOBEK_ART: { former: 'sobek_decoration', latter: 'craft_bamboo', elaborate: 'busur_acoustics' },
  RULE_SEMANTIC_BUSUR_ACOUSTICS: { former: 'flight_diagnosis', latter: 'anatomy_overview', elaborate: 'anatomy_overview' },
  RULE_SEMANTIC_REGIONAL_COMPARISON: { former: 'wau_comparison', latter: 'name_silhouette', elaborate: 'origin_culture' },
  RULE_SEMANTIC_ANATOMY_BLUEPRINT: { former: 'anatomy_overview', latter: 'craft_bamboo', elaborate: 'craft_bamboo' },
};

function resolveFollowUp(ref: FollowUpReference, ctx?: LastBotContext, lang: ChatLanguage = 'en'): { intent: IntentType; intro?: 'former' | 'latter' | 'both' } {
  const rule = ctx?.ruleFired ?? '';
  if (rule === 'RULE_NAME_REGISTRATION') {
    if (ref === 'former') return { intent: 'origin_culture', intro: 'former' };
    if (ref === 'latter') return { intent: 'craft_bamboo', intro: 'latter' };
    if (ref === 'both') return { intent: 'origin_culture', intro: 'both' };
  }
  const sentences = ctx?.text?.split(/(?<=[.!?])\s+/).map((s) => s.trim()).filter(Boolean) ?? [];
  const cand = [...sentences].reverse().find((s) => /\b(?:or|atau)\b/i.test(s) && s.includes('?')) ?? [...sentences].reverse().find((s) => /\b(?:or|atau)\b/i.test(s));
  const m = cand?.match(/^(?:.*?[—:-]\s*)?(.+?),?\s+\b(?:or|atau)\b\s+(.+?)\??$/i);
  const chosen = ref === 'former' ? m?.[1] : ref === 'latter' ? m?.[2] : ref === 'both' ? [m?.[1], m?.[2]].filter(Boolean).join(' ') : null;
  if (chosen) {
    const a = processQuery(chosen, false, lang);
    if (a.detectedIntent !== 'off_topic') return { intent: a.detectedIntent };
  }
  const mapped = FOLLOWUP_MAP[rule];
  if (mapped) return { intent: ref === 'former' ? mapped.former : ref === 'latter' ? mapped.latter : mapped.elaborate };
  return { intent: ref === 'latter' ? 'craft_bamboo' : 'origin_culture' };
}

export function runExpertInference(
  rawInput: string, currentUserName: string | null, awaitingName: boolean,
  now: Date = new Date(), lastBotContext?: LastBotContext, preferredLanguage: ChatLanguage = 'en',
): InferenceResult {
  const analysis = processQuery(rawInput, awaitingName, preferredLanguage);
  const lang = analysis.detectedLanguage;
  const ms = lang === 'ms';
  const name = analysis.extractedName ?? currentUserName;
  const np = name ? `${name}, ` : '';
  const friend = name ?? (ms ? 'sahabat' : 'my friend');

  const pack = (replyText: string, activeNodeIds: string[], ruleFired: string, stillAwaitingName = false, matchedDiagnosis: DiagnosticRule | null = null): InferenceResult => ({
    replyText, choices: getBubbleChoices(ruleFired, lang), activeNodeIds, activeEdgeIds: edgesBetween(activeNodeIds), ruleFired,
    matchedDiagnosis, analysis, updatedUserName: name, stillAwaitingName, language: lang,
  });

  if (!analysis.isValid) {
    return pack(
      ms ? `${analysis.validationError} ${currentUserName ? `Apabila bersedia, ${currentUserName}, silakan bertanya tentang Wau Kangkang Kedah.` : 'Anda boleh berkongsi nama atau bertanya tentang Wau Kangkang.'}`
        : `${analysis.validationError} ${currentUserName ? `Whenever ready, ${currentUserName}, feel free to ask about Kedah’s Wau Kangkang.` : 'You may share your name or ask about Wau Kangkang.'}`,
      ['wau_kangkang'], 'EXCEPTION_INVALID_INPUT', awaitingName && !name,
    );
  }

  let intent = analysis.detectedIntent;
  let introChoice: 'former' | 'latter' | 'both' | undefined;
  if (intent === 'off_topic' && analysis.followUpRef) {
    const r = resolveFollowUp(analysis.followUpRef, lastBotContext, lang);
    intent = r.intent; introChoice = r.intro;
    analysis.detectedIntent = intent;
    analysis.confidence = Math.max(analysis.confidence, 0.86);
    analysis.matchedSynonyms.push({ concept: `context:${analysis.followUpRef}`, matchedTerm: analysis.normalizedText });
  }

  if (intent === 'name_intro' && analysis.extractedName) {
    const tg = getTimeGreeting(now, lang);
    return pack(
      ms ? `${tg}, ${analysis.extractedName}! Berbesar hati saya menyambut kedatangan anda ke bengkel diraja saya di Kedah. Apakah perkara tentang warisan, seni pembuatan, atau penerbangan Wau Kangkang yang ingin anda terokai dahulu?`
        : `${tg}, ${analysis.extractedName}! Welcome into my Kedah atelier—I will remember your name throughout our chat. What aspect of Wau Kangkang’s heritage, craftsmanship, or flight would you like to explore first?`,
      ['wau_kangkang', 'kedah_heritage', 'kangkang_stance'], 'RULE_NAME_REGISTRATION',
    );
  }

  const ack = analysis.extractedName && !currentUserName
    ? (ms ? `Gembira berkenalan, ${analysis.extractedName}! ` : `Pleasure to meet you, ${analysis.extractedName}! `) : '';

  if (introChoice === 'former') {
    return pack(
      ms ? `${ack}Dengan senang hati, ${friend}! Di seluruh **Kedah** (*Jelapang Padi*), **Wau Kangkang** dinaikkan selepas *musim menuai* ketika *Angin Timur* bertiup sekata di bendang Kota Setar, Kubang Pasu, dan Yan. Namanya lahir daripada bentuk **kangkang** (*kaki terkangkang*) yang mengemudi arah dengan stabil. Apakah aspek seni buluh, ukiran, atau penerbangannya yang menarik perhatian anda seterusnya?`
        : `${ack}Gladly, ${friend}! Across **Kedah** (*Jelapang Padi*), farmers launch **Wau Kangkang** after *musim menuai* when steady *Angin Timur* monsoon winds sweep the *bendang* plains of Kota Setar, Kubang Pasu, and Yan. Its name comes from **kangkang**—wide-splayed twin legs stabilizing flight yaw. What aspect of its bamboo craft, carving, or flight sparks your curiosity next?`,
      ['wau_kangkang', 'kedah_heritage', 'harvest_culture', 'kangkang_stance'], 'RULE_SEMANTIC_ORIGIN_AND_SILHOUETTE',
    );
  }
  if (introChoice === 'latter') {
    return pack(
      ms ? `${ack}Silakan, ${friend}! Tukang Wau memilih **Buluh Duri** matang untuk tulang belakang serta **Buluh Betong** bagi sayap, merendamkannya (*merendam*) di lumpur kolam 1–2 minggu agar bebas kumbang *bubuk*, meraut dengan *pisau raut*, dan memasang jalur **daun ibus** pada **busur** untuk berdengung merdu. Bahagian seni hiasan atau talaan penerbangan mana yang ingin anda pelajari seterusnya?`
        : `${ack}With pleasure, ${friend}! Artisans harvest mature **Buluh Duri** for the spine and supple **Buluh Betong** for wings, pond-soak (*merendam*) strips 1–2 weeks to deter *bubuk* beetles, shave with a *pisau raut* to fingertip balance, and mount a cured **daun ibus** **busur** bow that hums aloft. What part of its decoration or flight rigging would you like to explore next?`,
      ['wau_kangkang', 'buluh_duri', 'sayap_frame', 'busur_bow'], 'RULE_SEMANTIC_BAMBOO_AND_BUSUR',
    );
  }
  if (introChoice === 'both') {
    return pack(
      ms ? `${ack}Hebat, ${friend}! Di dataran *Jelapang Padi* Kedah, **Wau Kangkang** menyatukan semangat *gotong-royong* musim menuai dengan bentuk kaki *terkangkang* yang stabil. Untuk ketahanan rangka, **Buluh Duri** dan **Buluh Betong** direndam sehingga dua minggu sebelum diimbangi serta dipasang jalur **daun ibus** pada **busur**. Perincian Wau Kangkang mana yang ingin anda selami selepas ini?`
        : `${ack}Wonderful, ${friend}! Across Kedah’s *Jelapang Padi* plains, **Wau Kangkang** unites post-harvest *gotong-royong* joy with wide-splayed (*terkangkang*) flight stability. Craft-wise, artisans soak **Buluh Duri** and **Buluh Betong** in pond mud up to two weeks, fingertip-balance the frame, and string **daun ibus** on the **busur** bow. What detail of Wau Kangkang would you like to dive into next?`,
      ['wau_kangkang', 'kedah_heritage', 'harvest_culture', 'kangkang_stance', 'buluh_duri', 'busur_bow'], 'RULE_SEMANTIC_COMPLETE_OVERVIEW',
    );
  }

  switch (intent) {
    case 'greeting': {
      const tg = getTimeGreeting(now, lang);
      return pack(
        ms ? (name ? `${tg}, ${name}! Bengkel wau sedia menyambut anda—bahagian mana tentang Wau Kangkang Kedah yang ingin diteliti?` : `${tg}! Selamat datang ke bengkel wau saya di Kedah. Kongsikan nama atau tanya terus tentang Wau Kangkang.`)
          : (name ? `${tg}, ${name}! The workshop is ready—which facet of Kedah’s Wau Kangkang shall we explore?` : `${tg}! Welcome to my Kedah kite workshop. Share your name or ask straightaway about Wau Kangkang.`),
        ['wau_kangkang', 'kedah_heritage'], 'RULE_GREETING_RESPONSE', awaitingName && !name,
      );
    }
    case 'identity':
      return pack(
        ms ? `${ack}Saya ialah King KangKang, penjaga diraja warisan Wau Kangkang Kedah—daripada kisah musim menuai Jelapang Padi dan pemilihan *buluh duri* hingga ukiran *sobek* serta talaan terbang. Bahagian mana ingin anda terokai, ${friend}?`
          : `${ack}I am King KangKang, crowned guardian of Kedah’s Wau Kangkang—carrying its Jelapang Padi harvest heritage, *buluh duri* curing, *sobek* floral carving, and flight diagnostics. Which craft detail would you like to explore, ${friend}?`,
        ['wau_kangkang', 'kedah_heritage', 'buluh_duri'], 'RULE_IDENTITY_INTRODUCTION',
      );
    case 'name_silhouette':
      return pack(
        ms ? `${ack}${np}nama **Wau Kangkang** berasal daripada perkataan Melayu *kangkang* (kaki terbuka lebar). Di bawah *sayap* yang lebar dan *pinggang* ramping, rangkanya terbelah menjadi dua *kaki terkangkang* yang bertindak sebagai penstabil arah di bendang Kedah. Apa lagi tentang bentuk, perbandingan wau, atau pembinaannya yang ingin anda ketahui?`
          : `${ack}${np}**Wau Kangkang** gets its name from Malay *kangkang* ("straddling wide-legged"). Beneath broad arched *sayap* wings and a pinched *pinggang* waist, the frame splits into two outward-sweeping legs that act like vertical stabilizers in Kedah winds. What else about its silhouette, comparisons, or construction intrigues you?`,
        ['wau_kangkang', 'kangkang_stance', 'sayap_frame'], 'RULE_SEMANTIC_NAME_SILHOUETTE',
      );
    case 'origin_culture':
      return pack(
        ms ? `${ack}${np}**Wau Kangkang** berakar umbi di **Kedah**, *Jelapang Padi* Malaysia. Selepas *musim menuai*, hembusan kering *Angin Timur* melintasi bendang terbuka di Kota Setar, Kubang Pasu, dan Yan—mengajak penduduk bergotong-royong menaikkan wau sebagai tanda kesyukuran. Apakah perkara tentang cara pembinaan, hiasan, atau penerbangan wau ini yang ingin anda terokai seterusnya?`
          : `${ack}${np}**Wau Kangkang** thrives in **Kedah**, Malaysia’s *Jelapang Padi* rice bowl. After *musim menuai* harvest, dry east monsoon winds (*Angin Timur*) sweep open *bendang* fields across Kota Setar, Kubang Pasu, and Yan, bringing villagers together in *gotong-royong* thanksgiving flights. What would you like to discover next about how Wau Kangkang is built, decorated, or flown?`,
        ['wau_kangkang', 'kedah_heritage', 'harvest_culture', 'kangkang_stance'], 'RULE_SEMANTIC_ORIGIN_CULTURE',
      );
    case 'craft_bamboo':
      return pack(
        ms ? `${ack}Tukang Wau Kedah memilih **Buluh Duri** matang untuk tulang belakang serta **Buluh Betong** atau **Buluh Minyak** bagi sayap lentur, ${friend}. Buluh direndam (*merendam*) 1–2 minggu di kolam berlumpur untuk menyingkirkan kanji daripada kumbang *bubuk*, diraut dengan *pisau raut* hingga seimbang di hujung jari, lalu diikat *benang* berlilin tanpa paku. Peringkat pembuatan mana yang ingin anda dalami seterusnya?`
          : `${ack}A Kedah *Tukang Wau* picks mature **Buluh Duri** for the spine and supple **Buluh Betong** or **Buluh Minyak** for wings, ${friend}. Strips soak (*merendam*) in muddy pond water for 1–2 weeks to deter *bubuk* beetles, get shaved with a *pisau raut* to fingertip balance, and are lashed with waxed *benang* thread—zero nails. Which stage of crafting or rigging would you like to explore next?`,
        ['wau_kangkang', 'buluh_duri', 'sayap_frame', 'teraju_bridle'], 'RULE_SEMANTIC_BAMBOO_CRAFT',
      );
    case 'sobek_decoration':
      return pack(
        ms ? `${ack}Seni **sobek** ialah busana diraja wau, ${friend}: kertas asas ditampal dengan kanji tepung ubi hangat (*gam tepung ubi*) sebelum lapisan *kertas wau* berwarna dilipat simetri dan diukir dengan *pisau ukir* bermotifkan **Awan Larat**, **Bunga Ketumbit**, dan **Pucuk Rebung**. Motif mana yang paling menarik perhatian anda?`
          : `${ack}**Seni sobek** gives the kite its luminous Kedah dress, ${friend}: translucent base paper is brushed with warm tapioca starch paste (*gam tepung ubi*), then symmetrically folded *kertas wau* layers are carved freehand using a *pisau ukir* into **Awan Larat**, **Bunga Ketumbit**, and **Pucuk Rebung** floral motifs. Which motif would you like to explore further?`,
        ['wau_kangkang', 'sobek_motifs', 'sayap_frame'], 'RULE_SEMANTIC_SOBEK_ART',
      );
    case 'busur_acoustics':
      return pack(
        ms ? `${ack}Dengungan merdu di langit datang daripada **busur** di belakang leher wau, ${friend}: sebilah busur buluh merentangkan jalur **daun ibus** yang dirawat. Apabila *Angin Timur* melaluinya, getaran pantas menghasilkan *dengung* nyaring; tukang mengikis tengah jalur untuk melaras nadanya. Apa lagi tentang bunyi, anatomi, atau masalah penerbangan wau yang ingin anda tanyakan?`
          : `${ack}That sky-filling drone (*dengung*) comes from the **busur** bow behind the neck, ${friend}: a curved bamboo arc holding a taut cured **daun ibus** palm strip. Rushing *Angin Timur* wind triggers rapid flutter; masters scrape its center slightly thinner to tune pitch. What else about its sound, anatomy, or flight troubleshooting would you like to ask?`,
        ['wau_kangkang', 'busur_bow', 'harvest_culture'], 'RULE_SEMANTIC_BUSUR_ACOUSTICS',
      );
    case 'wau_comparison':
      return pack(
        ms ? `${ack}Jika **Wau Bulan** Kelantan menonjol dengan ekor sabit penuh, **Wau Kangkang** Kedah menggantikannya dengan dua kaki terbuka (*kaki terkangkang*) yang tangkas, ${friend}. Dalam keluarga Kedah sendiri pula, **Wau Seri Bulan** bertanduk lebih tirus manakala **Wau Jala Budi** berbentuk seakan jala ikan. Ciri mana yang ingin diperhalusi?`
          : `${ack}While Kelantan’s **Wau Bulan** carries a sweeping crescent tail, Kedah’s **Wau Kangkang** splits into two open, splayed legs (*kaki terkangkang*) for agile yaw tracking, ${friend}. Locally in Kedah, **Wau Seri Bulan** features sharper wingtips and **Wau Jala Budi** resembles a casting net. Which kite trait fascinates you most?`,
        ['wau_kangkang', 'wau_comparison', 'kangkang_stance', 'kedah_heritage'], 'RULE_SEMANTIC_REGIONAL_COMPARISON',
      );
    case 'anatomy_overview':
      return pack(
        ms ? `${ack}Setiap Wau Kangkang memadukan enam bahagian, ${friend}: **Kepala**, **Busur** dengung, sepasang **Sayap**, **Tulang Belakang & Pinggang** (*buluh duri*), sepasang **Kaki Terkangkang**, dan tali **Teraju**. Klik mana-mana titik pada pelan **Wau Anatomy** di sebelah atau tanya bahagian mana yang ingin diperiksa!`
          : `${ack}Every Wau Kangkang unites six parts, ${friend}: the **Kepala** prow, **Busur** humming bow, twin **Sayap** wings, **Tulang Belakang & Pinggang** spine, twin **Kaki Terkangkang** splayed legs, and **Teraju** bridle. Click any hotspot on **Wau Anatomy** beside us or name which part you’d like to inspect!`,
        ['wau_kangkang', 'sayap_frame', 'kangkang_stance', 'busur_bow', 'teraju_bridle', 'sobek_motifs'], 'RULE_SEMANTIC_ANATOMY_BLUEPRINT',
      );
    case 'flight_diagnosis': {
      const rule = diagnoseFromText(analysis.normalizedText);
      const title = ms ? (rule.malayTitle ?? rule.title) : rule.title;
      const cause = ms ? (rule.malayRootCause ?? rule.rootCause) : rule.rootCause;
      const steps = ms ? (rule.malayRemedySteps ?? rule.remedySteps) : rule.remedySteps;
      return pack(
        ms ? `${ack}Berdasarkan gambaran anda (**${title}**), ${friend}, punca utamanya ialah: ${cause}\n\nLangkah pembaikan bengkel:\n1. ${steps[0]}\n2. ${steps[1]}\n3. ${steps[2] ?? 'Uji dengan tali pendek dalam angin sekata.'}\n\nCeritakan bagaimana gerak wau selepas dilaras nanti!`
          : `${ack}Based on your symptoms (**${title}**), ${friend}, the root cause is: ${cause}\n\nWorkshop prescription:\n1. ${steps[0]}\n2. ${steps[1]}\n3. ${steps[2] ?? 'Test-fly on a short line in steady wind first.'}\n\nShare how she flies after tuning!`,
        Array.from(new Set(['wau_kangkang', ...rule.relatedNodeIds])), rule.id, false, rule,
      );
    }
    case 'farewell':
      return pack(
        ms ? `Terima kasih dan semoga angin sentiasa menyebelahi anda, ${friend}! Pintu bengkel Wau Kangkang saya sentiasa terbuka bila-bila masa anda kembali.`
          : `Terima kasih and fair winds to you, ${friend}! My Kedah Wau Kangkang atelier stays open whenever you wish to return.`,
        ['wau_kangkang', 'harvest_culture'], 'RULE_FAREWELL',
      );
    case 'off_topic':
    default: {
      const aboutKite = /\b(wau|kangkang|kite|kedah|layang)\b/i.test(analysis.normalizedText);
      return pack(
        ms ? (aboutKite
          ? `${ack}${np}saya tidak mempunyai jawapan bagi perkara khusus tersebut—seperti harga **Wau Kangkang**, tempat membelinya, atau ukuran berat—di dalam rekod bengkel saya. Namun saya boleh menerangkan warisan Kedah selepas musim menuai, cara merendam *buluh duri*, ukiran *sobek*, bunyi *busur*, atau talaan terbang!`
          : `${ack}${np}saya tidak mempunyai jawapan bagi topik itu kerana ilmu saya tertumpu sepenuhnya kepada **Wau Kangkang dari Kedah**. Tanyalah tentang budaya musim menuai di Kedah, rawatan *buluh duri*, seni *sobek*, atau masalah wau berpusing!`)
          : (aboutKite
            ? `${ack}${np}I do not have an answer for that specific request—such as **Wau Kangkang** price, where to buy, or undocumented weight—in my workshop records. I can gladly explain Kedah’s post-harvest heritage, *buluh duri* curing, *sobek* carving, *busur* acoustics, or flight fixes!`
            : `${ack}${np}I do not have an answer for that topic—my workshop expertise belongs strictly to **Kedah’s Wau Kangkang**. Ask me instead about Kedah harvest heritage, pond-curing *buluh duri* bamboo, *sobek* floral carving, or kite troubleshooting!`),
        ['wau_kangkang'], 'EXCEPTION_OUT_OF_DOMAIN_GUARD', awaitingName && !name,
      );
    }
  }
}
