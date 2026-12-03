import type { ChatLanguage } from '../types/chat';
import {
  DIAGNOSTIC_RULES,
  DiagnosticRule,
  SEMANTIC_EDGES,
  SEMANTIC_NODES,
} from './knowledgeBase';
import {
  FollowUpReference,
  getTimeGreeting,
  IntentType,
  NlpAnalysisResult,
  processQuery,
} from './nlpProcessor';

export interface LastBotContext {
  ruleFired?: string;
  text?: string;
}

export interface InferenceResult {
  replyText: string;
  activeNodeIds: string[];
  activeEdgeIds: string[];
  ruleFired: string;
  matchedDiagnosis: DiagnosticRule | null;
  analysis: NlpAnalysisResult;
  updatedUserName: string | null;
  stillAwaitingName: boolean;
  language: ChatLanguage;
}

export function createInitialGreetingMessage(
  existingUserName: string | null,
  now: Date = new Date(),
  language: ChatLanguage = 'en',
): {
  text: string;
  activeNodeIds: string[];
  activeEdgeIds: string[];
  ruleFired: string;
  awaitingName: boolean;
  language: ChatLanguage;
} {
  const timeGreeting = getTimeGreeting(now, language);
  const isMs = language === 'ms';

  if (existingUserName) {
    return {
      text: isMs
        ? `${timeGreeting}, ${existingUserName}! Selamat kembali ke bengkel diraja King KangKang. Angin musim menuai di bendang padi Kedah bertiup nyaman hari ini—bahagian mana tentang warisan Wau Kangkang, bentuk terkangkang, atau seni pembuatan buluh tradisional yang ingin anda terokai seterusnya?`
        : `${timeGreeting}, ${existingUserName}! Welcome back to the royal workshop of King KangKang. The harvest breezes over Kedah’s paddy fields are gentle today—what aspect of Wau Kangkang’s heritage, splayed silhouette, or traditional bamboo craft would you like to explore next?`,
      activeNodeIds: ['wau_kangkang', 'kedah_heritage'],
      activeEdgeIds: ['e1'],
      ruleFired: 'RULE_RETURNING_VISITOR_GREETING',
      awaitingName: false,
      language,
    };
  }

  return {
    text: isMs
      ? `${timeGreeting}! Saya King KangKang, tukang wau diraja serta penjaga warisan Wau Kangkang tradisional dari Kedah. Di seluruh dataran padi utara kita, layang-layang berkaki terbuka ini mengalunkan irama busur buluh setiap kali angin menuai bertiup. Sebelum kita melangkah masuk ke bengkel, boleh saya ketahui nama anda supaya saya dapat menyapa anda dengan mesra?`
      : `${timeGreeting}! I am King KangKang, crowned Wau King and royal guardian of Kedah’s traditional Wau Kangkang. Across our northern paddy plains, this wide-legged kite sings with a bamboo busur bow whenever the harvest winds blow. Before we step into the workshop, may I know your name so I can address you properly?`,
    activeNodeIds: ['wau_kangkang', 'kedah_heritage', 'busur_bow'],
    activeEdgeIds: ['e1', 'e7'],
    ruleFired: 'RULE_INITIAL_TIME_GREETING',
    awaitingName: true,
    language,
  };
}

function getEdgesBetween(nodeIds: string[]): string[] {
  const set = new Set(nodeIds);
  return SEMANTIC_EDGES.filter((edge) => set.has(edge.from) && set.has(edge.to)).map((e) => e.id);
}

function diagnoseFromText(normalizedText: string): DiagnosticRule {
  let bestRule = DIAGNOSTIC_RULES[0];
  let bestScore = -1;

  for (const rule of DIAGNOSTIC_RULES) {
    let score = 0;
    for (const kw of rule.symptomKeywords) {
      if (normalizedText.includes(kw)) {
        score += kw.includes(' ') ? 3 : 2;
      }
    }
    if (score > bestScore) {
      bestScore = score;
      bestRule = rule;
    }
  }

  return bestRule;
}

function extractChoiceClauses(botText?: string): { firstClause: string | null; secondClause: string | null } {
  if (!botText) return { firstClause: null, secondClause: null };
  const sentences = botText
    .split(/(?<=[.!?])\s+/)
    .map((s) => s.trim())
    .filter(Boolean);
  const candidateSentence =
    [...sentences].reverse().find((s) => /\b(?:or|atau)\b/i.test(s) && s.includes('?')) ??
    [...sentences].reverse().find((s) => /\b(?:or|atau)\b/i.test(s));

  if (!candidateSentence) return { firstClause: null, secondClause: null };

  const match = candidateSentence.match(/^(?:.*?[—:-]\s*)?(.+?),?\s+\b(?:or|atau)\b\s+(.+?)\??$/i);
  if (!match) return { firstClause: null, secondClause: null };

  return {
    firstClause: match[1].trim(),
    secondClause: match[2].trim(),
  };
}

const RULE_FOLLOWUP_MAP: Record<
  string,
  { former: IntentType; latter: IntentType; elaborate: IntentType }
> = {
  RULE_INITIAL_TIME_GREETING: {
    former: 'origin_culture',
    latter: 'busur_acoustics',
    elaborate: 'origin_culture',
  },
  RULE_RETURNING_VISITOR_GREETING: {
    former: 'origin_culture',
    latter: 'craft_bamboo',
    elaborate: 'origin_culture',
  },
  RULE_NAME_REGISTRATION: {
    former: 'origin_culture',
    latter: 'craft_bamboo',
    elaborate: 'origin_culture',
  },
  RULE_GREETING_RESPONSE: {
    former: 'origin_culture',
    latter: 'craft_bamboo',
    elaborate: 'origin_culture',
  },
  RULE_IDENTITY_INTRODUCTION: {
    former: 'origin_culture',
    latter: 'craft_bamboo',
    elaborate: 'origin_culture',
  },
  RULE_SEMANTIC_NAME_SILHOUETTE: {
    former: 'wau_comparison',
    latter: 'craft_bamboo',
    elaborate: 'wau_comparison',
  },
  RULE_SEMANTIC_ORIGIN_CULTURE: {
    former: 'craft_bamboo',
    latter: 'busur_acoustics',
    elaborate: 'name_silhouette',
  },
  RULE_SEMANTIC_BAMBOO_CRAFT: {
    former: 'sobek_decoration',
    latter: 'anatomy_overview',
    elaborate: 'sobek_decoration',
  },
  RULE_SEMANTIC_SOBEK_ART: {
    former: 'sobek_decoration',
    latter: 'craft_bamboo',
    elaborate: 'busur_acoustics',
  },
  RULE_SEMANTIC_BUSUR_ACOUSTICS: {
    former: 'flight_diagnosis',
    latter: 'anatomy_overview',
    elaborate: 'anatomy_overview',
  },
  RULE_SEMANTIC_REGIONAL_COMPARISON: {
    former: 'wau_comparison',
    latter: 'name_silhouette',
    elaborate: 'origin_culture',
  },
  RULE_SEMANTIC_ANATOMY_BLUEPRINT: {
    former: 'anatomy_overview',
    latter: 'craft_bamboo',
    elaborate: 'craft_bamboo',
  },
};

function resolveFollowUpIntent(
  followUpRef: FollowUpReference,
  lastBotContext?: LastBotContext,
  language: ChatLanguage = 'en',
): { resolvedIntent: IntentType; combinedIntroChoice?: 'former' | 'latter' | 'both' } {
  const rule = lastBotContext?.ruleFired ?? '';
  if (rule === 'RULE_NAME_REGISTRATION') {
    if (followUpRef === 'former') {
      return { resolvedIntent: 'origin_culture', combinedIntroChoice: 'former' };
    }
    if (followUpRef === 'latter') {
      return { resolvedIntent: 'craft_bamboo', combinedIntroChoice: 'latter' };
    }
    if (followUpRef === 'both') {
      return { resolvedIntent: 'origin_culture', combinedIntroChoice: 'both' };
    }
  }

  const { firstClause, secondClause } = extractChoiceClauses(lastBotContext?.text);
  const chosenClause =
    followUpRef === 'former'
      ? firstClause
      : followUpRef === 'latter'
        ? secondClause
        : followUpRef === 'both'
          ? [firstClause, secondClause].filter(Boolean).join(' ')
          : null;

  if (chosenClause) {
    const clauseAnalysis = processQuery(chosenClause, false, language);
    if (clauseAnalysis.detectedIntent !== 'off_topic') {
      return { resolvedIntent: clauseAnalysis.detectedIntent };
    }
  }

  const mapped = RULE_FOLLOWUP_MAP[rule];
  if (mapped) {
    if (followUpRef === 'former') return { resolvedIntent: mapped.former };
    if (followUpRef === 'latter') return { resolvedIntent: mapped.latter };
    return { resolvedIntent: mapped.elaborate };
  }

  // Safe Kedah Wau Kangkang default if follow-up reference arrives without stored context
  return {
    resolvedIntent: followUpRef === 'latter' ? 'craft_bamboo' : 'origin_culture',
  };
}

export function runExpertInference(
  rawInput: string,
  currentUserName: string | null,
  awaitingName: boolean,
  now: Date = new Date(),
  lastBotContext?: LastBotContext,
  preferredLanguage: ChatLanguage = 'en',
): InferenceResult {
  const analysis = processQuery(rawInput, awaitingName, preferredLanguage);
  const lang: ChatLanguage = analysis.detectedLanguage;
  const isMs = lang === 'ms';
  const resolvedName = analysis.extractedName ?? currentUserName;
  const namePrefix = resolvedName ? `${resolvedName}, ` : '';
  const politeName = resolvedName ?? (isMs ? 'sahabat' : 'my friend');

  // Handle validation errors gracefully
  if (!analysis.isValid) {
    return {
      replyText: isMs
        ? `${analysis.validationError} ${currentUserName ? `Apabila anda sudah bersedia, ${currentUserName}, silakan bertanya tentang seni atau budaya Wau Kangkang Kedah.` : 'Anda juga boleh berkongsi nama anda atau bertanya tentang Wau Kangkang dari Kedah.'}`
        : `${analysis.validationError} ${currentUserName ? `Whenever you are ready, ${currentUserName}, feel free to ask about Kedah’s Wau Kangkang craft or culture.` : 'You can also share your name or ask about Wau Kangkang from Kedah.'}`,
      activeNodeIds: ['wau_kangkang'],
      activeEdgeIds: [],
      ruleFired: 'EXCEPTION_INVALID_INPUT',
      matchedDiagnosis: null,
      analysis,
      updatedUserName: resolvedName,
      stillAwaitingName: awaitingName && !resolvedName,
      language: lang,
    };
  }

  // Resolve contextual anaphora ("the former", "the first one", "the latter", "both", "tell me more")
  let effectiveIntent: IntentType = analysis.detectedIntent;
  let combinedIntroChoice: 'former' | 'latter' | 'both' | undefined;

  if (effectiveIntent === 'off_topic' && analysis.followUpRef) {
    const resolved = resolveFollowUpIntent(analysis.followUpRef, lastBotContext, lang);
    effectiveIntent = resolved.resolvedIntent;
    combinedIntroChoice = resolved.combinedIntroChoice;
    analysis.detectedIntent = effectiveIntent;
    analysis.confidence = Math.max(analysis.confidence, 0.86);
    analysis.matchedSynonyms.push({
      concept: `context:${analysis.followUpRef}`,
      matchedTerm: analysis.normalizedText,
    });
  }

  // Handle explicit name introduction
  if (effectiveIntent === 'name_intro' && analysis.extractedName) {
    const timeGreeting = getTimeGreeting(now, lang);
    return {
      replyText: isMs
        ? `${timeGreeting}, ${analysis.extractedName}! Berbesar hati saya menyambut kedatangan anda ke bengkel diraja saya di Kedah. Saya akan mengingati nama anda sepanjang perbualan kita. Ceritakanlah, apakah yang paling menarik minat anda dahulu—kisah budaya mengapa Wau Kangkang berbentuk kaki terkangkang di bendang padi, atau rahsia Tukang Wau merendam buluh serta menala busur yang berdengung?`
        : `${timeGreeting}, ${analysis.extractedName}! What a pleasure to welcome you into my Kedah atelier. I will remember your name throughout our conversation. Tell me, what draws your curiosity first—the cultural story of why Wau Kangkang is shaped with wide-splayed legs over the paddy fields, or the traditional Tukang Wau secrets of curing bamboo and tuning the singing busur bow?`,
      activeNodeIds: ['wau_kangkang', 'kedah_heritage', 'kangkang_stance'],
      activeEdgeIds: ['e1', 'e2'],
      ruleFired: 'RULE_NAME_REGISTRATION',
      matchedDiagnosis: null,
      analysis,
      updatedUserName: analysis.extractedName,
      stillAwaitingName: false,
      language: lang,
    };
  }

  const nameAckNote =
    analysis.extractedName && !currentUserName
      ? isMs
        ? `Gembira berkenalan dengan anda, ${analysis.extractedName}! `
        : `Pleasure to meet you, ${analysis.extractedName}! `
      : '';

  if (combinedIntroChoice === 'former') {
    const nodeIds = ['wau_kangkang', 'kedah_heritage', 'harvest_culture', 'kangkang_stance'];
    return {
      replyText: isMs
        ? `${nameAckNote}Dengan senang hati, ${politeName}! Mari kita mulakan dengan kisah budaya dan rupa ikonik **Wau Kangkang** dari Kedah.\n\nDi seluruh Kedah—*Jelapang Padi* negara—para petani meraikan tamatnya musim menuai apabila *Angin Timur* yang kering dan sekata bertiup melintasi bendang terbuka di Kota Setar, Kubang Pasu, dan Yan. Menaikkan wau secara bergotong-royong menjadi tanda kesyukuran selepas berbulan membanting tulang di sawah. Namanya berasal daripada perkataan **kangkang** atau *terkangkang*: di bawah sayap yang lebar dan pinggang yang ramping, rangkanya terbuka kepada dua kaki melengkung ke luar (*kaki terkangkang*) yang bertindak sebagai penstabil arah ketika ditiup angin sawah. Mahu saya ceritakan bagaimana orang kampung merendam *buluh duri* untuk kaki wau ini, atau bagaimana *busur* ditala supaya menyanyi di udara?`
        : `${nameAckNote}Gladly, ${politeName}! Let us begin with the cultural story and iconic shape of Kedah’s **Wau Kangkang**.\n\nAcross Kedah—Malaysia’s historic *Jelapang Padi* (Rice Bowl)—farmers celebrate the close of the rice harvest (*musim menuai*) when steady, dry *Angin Timur* east monsoon winds glide over the open *bendang* fields of Kota Setar, Kubang Pasu, and Yan. Launching kites together in *gotong-royong* spirit marks thanksgiving after months in the fields. Its name comes from **kangkang** ("straddling" or "wide-legged"): below its broad wings and pinched waist, the frame opens into two outward-sweeping legs (*kaki terkangkang*) that act like twin vertical stabilizers in shifting paddy breezes while giving the kite a proud, grounded folk stance. Would you like to hear how villagers cure *buluh duri* bamboo for those legs, or how the *busur* bow is tuned to sing aloft?`,
      activeNodeIds: nodeIds,
      activeEdgeIds: getEdgesBetween(nodeIds),
      ruleFired: 'RULE_SEMANTIC_ORIGIN_AND_SILHOUETTE',
      matchedDiagnosis: null,
      analysis,
      updatedUserName: resolvedName,
      stillAwaitingName: false,
      language: lang,
    };
  }

  if (combinedIntroChoice === 'latter') {
    const nodeIds = ['wau_kangkang', 'buluh_duri', 'sayap_frame', 'busur_bow'];
    return {
      replyText: isMs
        ? `${nameAckNote}Silakan, ${politeName}! Mari kita selami rahsia pertukangan *Tukang Wau* dalam merawat buluh dan memasang **busur** yang berdengung.\n\nPertama sekali, tukang memilih **Buluh Duri** yang matang untuk tulang belakang yang kukuh serta **Buluh Betong** yang lebih lentur bagi sayap dan kaki terkangkang, lalu merendamkannya (*merendam*) di dalam kolam berlumpur selama 1 hingga 2 minggu untuk melarutkan kanji supaya kumbang *bubuk* tidak merosakkan rangka. Selepas diraut dengan *pisau raut* sehingga seimbang di atas hujung jari, sebilah busur buluh ramping berjalur **daun ibus** dipasang di belakang leher wau—bergetar lembut dalam tiupan *Angin Timur* untuk mengalunkan dengungan merdu. Ingin tahu cara ukiran kertas *sobek* dihasilkan seterusnya, atau bagaimana ikatan *teraju* mengawal pendakian wau?`
        : `${nameAckNote}With pleasure, ${politeName}! Let us step straight into the *Tukang Wau* craft secrets of bamboo curing and the singing **busur** bow.\n\nFirst, artisans harvest mature **Buluh Duri** for the rigid central spine and suppler **Buluh Betong** for the arched wings and splayed legs, then submerge the bamboo in muddy pond water (*merendam*) for 1 to 2 weeks to leach out natural sugars so boring beetles (*bubuk*) cannot weaken the frame. Once shaved with a *pisau raut* to fingertip balance, a slender bamboo bow carrying a scraped strip of cured **daun ibus** palm frond is lashed behind the neck—vibrating smoothly in the *Angin Timur* breeze to produce Wau Kangkang’s resonant drone (*dengung*). Curious how *sobek* floral paper is carved onto the frame next, or how the *teraju* bridle tunes its climb?`,
      activeNodeIds: nodeIds,
      activeEdgeIds: getEdgesBetween(nodeIds),
      ruleFired: 'RULE_SEMANTIC_BAMBOO_AND_BUSUR',
      matchedDiagnosis: null,
      analysis,
      updatedUserName: resolvedName,
      stillAwaitingName: false,
      language: lang,
    };
  }

  if (combinedIntroChoice === 'both') {
    const nodeIds = ['wau_kangkang', 'kedah_heritage', 'harvest_culture', 'kangkang_stance', 'buluh_duri', 'busur_bow'];
    return {
      replyText: isMs
        ? `${nameAckNote}Semangat yang mengagumkan, ${politeName}! Mari kita gandingkan kisah budaya dan rahsia pertukangan bengkel bersama-sama.\n\nDi dataran *Jelapang Padi* Kedah, **Wau Kangkang** diterbangkan selepas musim menuai di bawah hembusan *Angin Timur* sebagai tanda kesyukuran dan kemesraan *gotong-royong*, mendapat namanya daripada dua kaki terbuka (*terkangkang*) di bahagian bawah yang menstabilkan haluan wau. Bagi memastikan rangka tahan lasak, para *Tukang Wau* merendam **Buluh Duri** dan **Buluh Betong** di dalam lumpur kolam sehingga dua minggu bagi mengelak serangan bubuk, menimbang rangka tepat pada hujung jari, serta memasang jalur **daun ibus** pada **busur** supaya wau bernyanyi di angkasa. Bahagian pertukangan mana yang mahu kita teliti selepas ini—ukiran bunga *sobek* atau cara mengikat *teraju*?`
        : `${nameAckNote}Wonderful enthusiasm, ${politeName}! Let us weave both the cultural story and the workshop craft together.\n\nIn Kedah’s *Jelapang Padi* plains, **Wau Kangkang** rises after the rice harvest (*musim menuai*) on steady *Angin Timur* breezes as a joyful *gotong-royong* thanksgiving, taking its name from its two wide-splayed (*terkangkang*) lower legs that stabilize yaw over open paddy fields. To endure those winds, *Tukang Wau* artisans soak mature **Buluh Duri** and **Buluh Betong** in muddy pond water for up to two weeks to prevent beetle rot, balance the frame on a single fingertip, and mount a tuned **daun ibus** ribbon on the **busur** bow so the kite sings overhead. Which craft detail shall we zoom in on next—carving *sobek* floral motifs or tying the *teraju* bridle?`,
      activeNodeIds: nodeIds,
      activeEdgeIds: getEdgesBetween(nodeIds),
      ruleFired: 'RULE_SEMANTIC_COMPLETE_OVERVIEW',
      matchedDiagnosis: null,
      analysis,
      updatedUserName: resolvedName,
      stillAwaitingName: false,
      language: lang,
    };
  }

  // Route by semantic intent
  switch (effectiveIntent) {
    case 'greeting': {
      const timeGreeting = getTimeGreeting(now, lang);
      const reply = isMs
        ? resolvedName
          ? `${timeGreeting}, ${resolvedName}! Rangka buluh sudah tersusun rapi dan bengkel ini harum dengan bau buluh duri yang siap dirawat. Bahagian mana tentang Wau Kangkang Kedah yang ingin kita teliti bersama hari ini?`
          : `${timeGreeting}! Selamat datang ke bengkel wau saya di Kedah. Anda boleh berkongsi nama anda, ataupun terus bertanya tentang sejarah, makna budaya, atau cara pembuatan Wau Kangkang.`
        : resolvedName
          ? `${timeGreeting}, ${resolvedName}! The bamboo frames are laid out and the workshop smells of seasoned buluh duri. What facet of Kedah’s Wau Kangkang would you like us to inspect together?`
          : `${timeGreeting}! Welcome again to my Kedah kite workshop. Feel free to tell me your name, or ask straightaway about Wau Kangkang’s heritage, cultural meaning, or crafting methods.`;
      return {
        replyText: reply,
        activeNodeIds: ['wau_kangkang', 'kedah_heritage'],
        activeEdgeIds: ['e1'],
        ruleFired: 'RULE_GREETING_RESPONSE',
        matchedDiagnosis: null,
        analysis,
        updatedUserName: resolvedName,
        stillAwaitingName: awaitingName && !resolvedName,
        language: lang,
      };
    }

    case 'identity': {
      return {
        replyText: isMs
          ? `${nameAckNote}Saya ialah King KangKang, tukang wau diraja (*Tukang Wau*) yang memelihara khazanah Wau Kangkang dari Kedah. Saya menghimpunkan ilmu tentang peranannya selepas musim menuai di Jelapang Padi, pemilihan buluh *buluh duri*, ukiran kertas *sobek*, hinggalah kepada cara membaiki wau yang bermasalah ketika terbang. Bahagian seni mana yang ingin anda terokai, ${politeName}?`
          : `${nameAckNote}I am King KangKang, the royal master kite-maker (*Tukang Wau*) dedicated to preserving Kedah’s Wau Kangkang. I carry knowledge of its post-harvest significance in the Jelapang Padi plains, its *buluh duri* bamboo selection, *sobek* floral carving, and even flight troubleshooting when a kite misbehaves in the wind. Which part of the craft would you like to explore, ${politeName}?`,
        activeNodeIds: ['wau_kangkang', 'kedah_heritage', 'buluh_duri'],
        activeEdgeIds: ['e1', 'e4'],
        ruleFired: 'RULE_IDENTITY_INTRODUCTION',
        matchedDiagnosis: null,
        analysis,
        updatedUserName: resolvedName,
        stillAwaitingName: false,
        language: lang,
      };
    }

    case 'name_silhouette': {
      const nodeIds = ['wau_kangkang', 'kangkang_stance', 'sayap_frame'];
      return {
        replyText: isMs
          ? `${nameAckNote}${namePrefix}nama **Wau Kangkang** diambil terus daripada perkataan Melayu *kangkang* atau *terkangkang*, iaitu kedudukan kaki yang terbuka luas. Jika dilihat pada rupa bentuknya, di bawah sayap atas yang melengkung lebar (*sayap*) dan bahagian pinggang yang ramping (*pinggang*), rangkanya terbelah menjadi dua kaki bawah yang melentur ke luar dan bukannya bulan sabit tertutup. Di bendang Kedah yang berangin, sepasang kaki terkangkang ini bertindak seperti sirip penstabil semula jadi sambil menyerlahkan watak rakyat jelata yang ceria dan teguh. Ingin tahu perbezaannya dengan Wau Bulan, atau bagaimana tukang melenturkan kedua-dua kaki buluh itu agar simetri?`
          : `${nameAckNote}${namePrefix}the name **Wau Kangkang** comes straight from the Malay word *kangkang* (or *terkangkang*), meaning "straddling" or "wide-legged." Looking at the kite’s silhouette, beneath its broad arched upper wings (*sayap*) and pinched waist (*pinggang*), the lower frame splits into two sweeping, outward-flaring legs rather than a closed crescent moon. In Kedah’s breezy paddy fields, those twin splayed legs work like natural vertical fins that stabilize yaw while giving the kite a lively, grounded village character. Curious how its silhouette compares to Wau Bulan, or how artisans bend those lower bamboo legs symmetrically?`,
        activeNodeIds: nodeIds,
        activeEdgeIds: getEdgesBetween(nodeIds),
        ruleFired: 'RULE_SEMANTIC_NAME_SILHOUETTE',
        matchedDiagnosis: null,
        analysis,
        updatedUserName: resolvedName,
        stillAwaitingName: false,
        language: lang,
      };
    }

    case 'origin_culture': {
      const nodeIds = ['wau_kangkang', 'kedah_heritage', 'harvest_culture', 'kangkang_stance'];
      return {
        replyText: isMs
          ? `${nameAckNote}${namePrefix}**Wau Kangkang** memegang tempat yang sangat istimewa dalam sejarah budaya negeri **Kedah**, *Jelapang Padi* Malaysia. Sebaik sahaja selesai *musim menuai* padi, angin monsun timur yang kering dan sekata dikenali sebagai *Angin Timur* bertiup luas merentasi bendang di Kota Setar, Kubang Pasu, dan Yan. Penduduk kampung berhimpun dengan semangat *gotong-royong* untuk menaikkan wau buatan tangan—sebagai tanda kesyukuran atas hasil tuaian di samping pertandingan mesra yang menilai ketinggian, ketenangan di udara, kehalusan ukiran, serta kemerduan dengungnya. Postur *terkangkang*nya melambangkan keteguhan dan keceriaan masyarakat desa. Adakah anda ingin mengetahui cara buluhnya dirawat atau rahsia bagaimana *busur* mengalunkan bunyi di langit?`
          : `${nameAckNote}${namePrefix}**Wau Kangkang** holds a cherished place in the cultural memory of **Kedah**, Malaysia’s historic *Jelapang Padi* (Rice Bowl). After the rice harvest (*musim menuai*), dry, steady east monsoon breezes known as *Angin Timur* sweep unimpeded across the flat *bendang* paddy fields of Kota Setar, Kubang Pasu, and Yan. Villagers gather in the spirit of *gotong-royong* to launch their hand-built wau—both as thanksgiving for an abundant harvest and as friendly artistry judged on altitude, grace, and the clarity of the kite’s hum. Its wide *terkangkang* posture symbolizes steadfastness and folk vitality, while its hand-carved floral motifs reflect harmony between human craft and nature. Would you like to hear how villagers craft its bamboo frame, or what makes the *busur* sing above the fields?`,
        activeNodeIds: nodeIds,
        activeEdgeIds: getEdgesBetween(nodeIds),
        ruleFired: 'RULE_SEMANTIC_ORIGIN_CULTURE',
        matchedDiagnosis: null,
        analysis,
        updatedUserName: resolvedName,
        stillAwaitingName: false,
        language: lang,
      };
    }

    case 'craft_bamboo': {
      const nodeIds = ['wau_kangkang', 'buluh_duri', 'sayap_frame', 'teraju_bridle'];
      return {
        replyText: isMs
          ? `${nameAckNote}Membina Wau Kangkang Kedah yang sejati menuntut kesabaran serta ketelitian imbangan, ${politeName}. Pertama, *Tukang Wau* memilih **Buluh Duri** yang matang bagi tulang belakang utama yang tegar, serta **Buluh Betong** atau **Buluh Minyak** yang lebih anjal untuk lengkungan sayap dan kaki terkangkang. Buluh tersebut direndam (*merendam*) di dalam kolam berlumpur atau sungai selama 1 hingga 2 minggu untuk menyingkirkan kanji supaya tidak diserang kumbang *bubuk*. Selepas itu, bilah diraut halus menggunakan *pisau raut* sehingga kiri dan kanan seimbang tepat di hujung jari sebelum setiap sambungan diikat kemas dengan *benang* berlilin—tanpa sebatang paku pun. Mahu kita lihat seni ukiran kertas *sobek* seterusnya, atau cara tali *teraju* mengawal sudut penerbangan?`
          : `${nameAckNote}Crafting a true Kedah Wau Kangkang is an exercise in patience and symmetry, ${politeName}. First, a *Tukang Wau* selects mature **Buluh Duri** for the rigid central spine (*tulang belakang*) and suppler **Buluh Betong** or **Buluh Minyak** for the curved wings (*sayap*) and splayed legs. The bamboo is submerged (*direndam*) in muddy pond water for 1 to 2 weeks to leach out natural sugars that would otherwise invite boring beetles (*bubuk*). Next, using a curved *pisau raut* knife, we whittle both wing ribs millimeter by millimeter until the entire skeleton balances level on a single fingertip, lashing every joint strictly with waxed cotton thread (*benang*)—never nails. Shall we look closer at the *sobek* paper-cutting artistry next, or how the *teraju* bridle strings control flight pitch?`,
        activeNodeIds: nodeIds,
        activeEdgeIds: getEdgesBetween(nodeIds),
        ruleFired: 'RULE_SEMANTIC_BAMBOO_CRAFT',
        matchedDiagnosis: null,
        analysis,
        updatedUserName: resolvedName,
        stillAwaitingName: false,
        language: lang,
      };
    }

    case 'sobek_decoration': {
      const nodeIds = ['wau_kangkang', 'sobek_motifs', 'sayap_frame'];
      return {
        replyText: isMs
          ? `${nameAckNote}Ah, **seni sobek** ialah saat wau menerima persalinan diraja Kedahnya, ${politeName}! Tukang terlebih dahulu menampal kertas asas pada rangka buluh menggunakan gam kanji tepung ubi kayu yang dimasak hangat (*gam tepung ubi*), yang akan menegang licin apabila kering. Kemudian, lapisan *kertas wau* berwarna terang—seperti kuning emas diraja, hijau padi, merah saga, dan nila—dilipat secara simetri lalu diukir bebas dengan *pisau ukir* yang tajam. Motif klasik Kedah merangkumi **Awan Larat**, **Bunga Ketumbit**, dan **Pucuk Rebung**, ditindih halus bagaikan renda supaya cahaya matahari pagi menembusi sayapnya di udara. Motif atau teknik tampalan mana yang ingin anda ketahui lebih lanjut?`
          : `${nameAckNote}Ah, **seni sobek** is where the kite receives its royal Kedah dress, ${politeName}! Artisans first cover the bamboo skeleton with translucent base tissue using warm, hand-cooked tapioca starch paste (*gam tepung ubi*), which tightens cleanly as it dries. Then, brightly colored glazed *kertas wau* papers—often royal ochre gold, paddy emerald, crimson, and deep indigo—are folded symmetrically and carved freehand with a razor-sharp *pisau ukir*. Classic motifs include flowing **Awan Larat** (rolling clouds), **Bunga Ketumbit**, and **Pucuk Rebung** (bamboo shoots), layered like lace so morning light glows straight through the wings aloft. Which motif or pasting technique would you like me to break down further?`,
        activeNodeIds: nodeIds,
        activeEdgeIds: getEdgesBetween(nodeIds),
        ruleFired: 'RULE_SEMANTIC_SOBEK_ART',
        matchedDiagnosis: null,
        analysis,
        updatedUserName: resolvedName,
        stillAwaitingName: false,
        language: lang,
      };
    }

    case 'busur_acoustics': {
      const nodeIds = ['wau_kangkang', 'busur_bow', 'harvest_culture'];
      return {
        replyText: isMs
          ? `${nameAckNote}Pasang telinga ke langit Kedah, ${politeName}—dengungan merdu yang mengasyikkan itu datang daripada **busur** yang terpasang tepat di belakang leher wau (*leher*). Sebilah busur buluh yang ramping merentangkan jalur nipis **daun ibus** yang telah dirawat dan tegang. Apabila hembusan *Angin Timur* melintasi jalur rata itu, getaran pantas menghasilkan bunyi *dengung* yang kedengaran hingga ke kampung sebelah. Tukang wau yang mahir mengikis bahagian tengah *daun ibus* agar lebih nipis untuk melaras nadanya—jika terlalu kendur ia senyap, jika tepat tegangannya ia menyanyi berjam-jam di awan. Ingin tahu cara membaiki busur yang senyap, atau bagaimana bahagian lain rangka menyambut angin?`
          : `${nameAckNote}Listen closely to the sky over Kedah, ${politeName}—that haunting, resonant hum (*dengung*) comes from the **busur** mounted just behind the kite’s neck (*leher*). A slender, curved bamboo bow holds a taut, paper-thin strip of cured **daun ibus** (palm frond). When steady *Angin Timur* air rushes across the flat ribbon, aeroelastic flutter makes it vibrate rapidly, projecting a deep, melodic drone audible across neighbouring kampung fields. A master craftsman scrapes the middle of the *daun ibus* slightly thinner to tune its pitch—too slack and it stays silent; balanced right, it sings for hours aloft. Want to know how to troubleshoot a silent busur, or how the wind catches the rest of the frame?`,
        activeNodeIds: nodeIds,
        activeEdgeIds: getEdgesBetween(nodeIds),
        ruleFired: 'RULE_SEMANTIC_BUSUR_ACOUSTICS',
        matchedDiagnosis: null,
        analysis,
        updatedUserName: resolvedName,
        stillAwaitingName: false,
        language: lang,
      };
    }

    case 'wau_comparison': {
      const nodeIds = ['wau_kangkang', 'wau_comparison', 'kangkang_stance', 'kedah_heritage'];
      return {
        replyText: isMs
          ? `${nameAckNote}Perbandingan yang amat tajam, ${politeName}. Jika **Wau Bulan** dari Kelantan terkenal dengan ekor sabit penuh di bahagian bawah pinggangnya, **Wau Kangkang** dari Kedah menggantikan sabit tunggal itu dengan **dua kaki terbuka yang mengangkang ke luar** (*kaki terkangkang*). Dalam keluarga wau Kedah sendiri pula, **Wau Seri Bulan** tampil dengan hujung sabit yang lebih tirus manakala **Wau Jala Budi** berbentuk seakan jala atau daun budi yang melebar, sementara Wau Kangkang mudah dikenali melalui gaya kangkangnya yang tangkas mengemudi angin bendang yang berubah-ubah. Ciri wau serantau manakah yang paling memikat perhatian anda?`
          : `${nameAckNote}That is an insightful comparison to draw, ${politeName}. While Kelantan’s famous **Wau Bulan** carries a wide, rounded crescent moon below its waist, Kedah’s **Wau Kangkang** replaces that single crescent with **two open, outward-splaying legs** (*kaki terkangkang*). Within Kedah’s own heritage family, **Wau Seri Bulan** displays sleeker, sharper crescent tips and **Wau Jala Budi** resembles a broad casting net or bodhi leaf, whereas Wau Kangkang is unmistakably proud and wide-stanced—offering agile yaw tracking in shifting paddy-field breezes. Which characteristic of Kedah’s regional kites fascinates you most?`,
        activeNodeIds: nodeIds,
        activeEdgeIds: getEdgesBetween(nodeIds),
        ruleFired: 'RULE_SEMANTIC_REGIONAL_COMPARISON',
        matchedDiagnosis: null,
        analysis,
        updatedUserName: resolvedName,
        stillAwaitingName: false,
        language: lang,
      };
    }

    case 'anatomy_overview': {
      const nodeIds = ['wau_kangkang', 'sayap_frame', 'kangkang_stance', 'busur_bow', 'teraju_bridle', 'sobek_motifs'];
      return {
        replyText: isMs
          ? `${nameAckNote}Setiap Wau Kangkang terbina daripada enam bahagian yang saling harmoni, ${politeName}: **Kepala** (bahagian atas yang membelah angin), **Busur** (alat dengung di leher), sepasang **Sayap** (lengkung atas penjana daya angkat), **Tulang Belakang & Pinggang** (batang *buluh duri* utama serta pinggang ramping), sepasang **Kaki Terkangkang** (ekor berkaki dua yang menstabilkan arah), dan **Teraju** (ikatan tali pelaras sudut penerbangan mengikut kekuatan angin). Anda juga boleh klik mana-mana bahagian pada pelan **Wau Anatomy** di sebelah untuk meneliti bahan buluh dan rahsia talaannya! Bahagian mana yang ingin kita periksa dahulu?`
          : `${nameAckNote}Every Wau Kangkang is built from six harmonized parts, ${politeName}: the **Kepala** (upper head prow), the **Busur** (humming bow at the neck), twin **Sayap** (arched upper wings for lift), the **Tulang Belakang & Pinggang** (central *buluh duri* spine and pinched waist), the twin **Kaki Terkangkang** (the signature wide-splayed stabilizing legs), and the **Teraju** (the multi-point bridle controlling pitch against wind strength). You can also click any section on the **Wau Anatomy** blueprint beside our chat to inspect its bamboo material and tuning secret! Which part would you like to examine in detail?`,
        activeNodeIds: nodeIds,
        activeEdgeIds: getEdgesBetween(nodeIds),
        ruleFired: 'RULE_SEMANTIC_ANATOMY_BLUEPRINT',
        matchedDiagnosis: null,
        analysis,
        updatedUserName: resolvedName,
        stillAwaitingName: false,
        language: lang,
      };
    }

    case 'flight_diagnosis': {
      const rule = diagnoseFromText(analysis.normalizedText);
      const nodeIds = Array.from(new Set(['wau_kangkang', ...rule.relatedNodeIds]));
      const title = isMs ? (rule.malayTitle ?? rule.title) : rule.title;
      const rootCause = isMs ? (rule.malayRootCause ?? rule.rootCause) : rule.rootCause;
      const steps = isMs ? (rule.malayRemedySteps ?? rule.remedySteps) : rule.remedySteps;
      const fallbackStep = isMs
        ? 'Uji terbangkan dahulu dengan tali pendek dalam angin yang sekata sebelum melepaskan tali panjang.'
        : 'Test-fly gently on a short line in steady wind before releasing full spool.';

      return {
        replyText: isMs
          ? `${nameAckNote}Mari kita periksa dengan mata seorang *Tukang Wau*, ${politeName}. Berdasarkan gambaran anda (**${title}**), punca utamanya berkemungkinan: ${rootCause}\n\nBerikut ialah langkah pembaikan dari bengkel saya:\n1. ${steps[0]}\n2. ${steps[1]}\n3. ${steps[2] ?? fallbackStep}\n\nCeritakan bagaimana gerak wau itu selepas dilaras nanti—atau buka tab **Flight Doctor** di sebelah untuk semakan simptom penuh!`
          : `${nameAckNote}Let us put on our *Tukang Wau* diagnostic eye, ${politeName}. Based on your description (**${title}**), the likely root cause is: ${rootCause}\n\nHere is my workshop prescription:\n1. ${steps[0]}\n2. ${steps[1]}\n3. ${steps[2] ?? fallbackStep}\n\nFeel free to describe what the kite does next—or open the **Flight Doctor** tab beside us to run a full symptom check!`,
        activeNodeIds: nodeIds,
        activeEdgeIds: getEdgesBetween(nodeIds),
        ruleFired: rule.id,
        matchedDiagnosis: rule,
        analysis,
        updatedUserName: resolvedName,
        stillAwaitingName: false,
        language: lang,
      };
    }

    case 'farewell': {
      return {
        replyText: isMs
          ? `Terima kasih dan semoga angin sentiasa menyebelahi anda, ${politeName}! Semoga rasa ingin tahu anda terus melayang tinggi dan tenang bagaikan Wau Kangkang di atas bendang padi Kedah. Bila-bila masa anda ingin mengulang kaji cara merendam buluh, ukiran *sobek*, atau talaan terbang, pintu bengkel saya sentiasa terbuka.`
          : `Terima kasih and safe winds to you, ${politeName}! May your curiosity soar as high and steadily as a Wau Kangkang above Kedah’s golden paddy fields. Whenever you wish to revisit bamboo curing, *sobek* carving, or flight tuning, my atelier door stays open.`,
        activeNodeIds: ['wau_kangkang', 'harvest_culture'],
        activeEdgeIds: ['e3'],
        ruleFired: 'RULE_FAREWELL',
        matchedDiagnosis: null,
        analysis,
        updatedUserName: resolvedName,
        stillAwaitingName: false,
        language: lang,
      };
    }

    case 'off_topic':
    default: {
      const mentionsKite = /\b(wau|kangkang|kite|kedah|layang)\b/i.test(analysis.normalizedText);
      const replyText = isMs
        ? mentionsKite
          ? `${nameAckNote}${namePrefix}saya tidak mempunyai jawapan bagi perkara khusus tersebut—seperti harga **Wau Kangkang**, tempat membelinya, atau ukuran berat yang tidak tercatat—di dalam rekod bengkel saya. Namun, saya boleh kongsikan warisan Wau Kangkang Kedah selepas musim menuai, cara merendam *buluh duri* di dalam lumpur kolam, teknik ukiran bunga *sobek*, bunyi *busur*, atau cara membaiki wau yang berpusing dan enggan naik!`
          : `${nameAckNote}${namePrefix}saya tidak mempunyai jawapan bagi topik tersebut—ilmu saya tertumpu sepenuhnya kepada warisan **Wau Kangkang dari Kedah**, jadi perkara itu berada di luar bidang bengkel wau diraja saya. Tanyalah saya tentang makna budaya Wau Kangkang ketika musim menuai di Kedah, cara merawat *buluh duri* dalam lumpur, ukiran motif *sobek*, atau cara membaiki wau yang berpusing dan senyap!`
        : mentionsKite
          ? `${nameAckNote}${namePrefix}I do not have an answer for that specific question—such as **Wau Kangkang** pricing, purchasing, or undocumented measurements—in my workshop records. I can, however, share Kedah’s post-harvest Wau Kangkang heritage, how *buluh duri* bamboo is cured in pond mud, how *sobek* floral patterns are carved, how the *busur* bow hums, or how to fix a kite that spins or refuses to climb!`
          : `${nameAckNote}${namePrefix}I do not have an answer for that topic—while my training belongs strictly to **Kedah’s Wau Kangkang**, that subject lies outside my royal kite-making atelier. Ask me instead about the cultural meaning of Wau Kangkang during Kedah’s rice harvest, how *buluh duri* bamboo is cured in pond mud, how *sobek* floral patterns are carved, or how to fix a kite that spins or refuses to hum!`;

      return {
        replyText,
        activeNodeIds: ['wau_kangkang'],
        activeEdgeIds: [],
        ruleFired: 'EXCEPTION_OUT_OF_DOMAIN_GUARD',
        matchedDiagnosis: null,
        analysis,
        updatedUserName: resolvedName,
        stillAwaitingName: awaitingName && !resolvedName,
        language: lang,
      };
    }
  }
}

export function describeSemanticNode(nodeId: string): {
  title: string;
  facts: string[];
  relations: string[];
} | null {
  const node = SEMANTIC_NODES.find((n) => n.id === nodeId);
  if (!node) return null;

  const relations = SEMANTIC_EDGES.filter((e) => e.from === nodeId || e.to === nodeId).map((e) => {
    const fromLabel = SEMANTIC_NODES.find((n) => n.id === e.from)?.label ?? e.from;
    const toLabel = SEMANTIC_NODES.find((n) => n.id === e.to)?.label ?? e.to;
    return `${fromLabel} —[${e.relation}]→ ${toLabel}`;
  });

  return {
    title: node.label,
    facts: node.facts,
    relations,
  };
}
