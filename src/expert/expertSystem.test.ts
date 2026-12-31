import test from 'node:test';
import assert from 'node:assert/strict';
import { getTimeGreeting, processQuery } from './nlpProcessor';
import { createInitialGreetingMessage, runExpertInference } from './inferenceEngine';
import { ANATOMY_PARTS, CRAFT_STAGES, DIAGNOSTIC_RULES } from './knowledgeBase';

test('getTimeGreeting respects computer local hour boundaries', () => {
  const morning = new Date('2026-11-15T09:15:00');
  const afternoon = new Date('2026-11-15T14:30:00');
  const evening = new Date('2026-11-15T20:05:00');

  assert.equal(getTimeGreeting(morning), 'Good morning');
  assert.equal(getTimeGreeting(afternoon), 'Good afternoon');
  assert.equal(getTimeGreeting(evening), 'Good evening');
});

test('createInitialGreetingMessage starts conversation first with time greeting', () => {
  const morning = new Date('2026-11-15T10:30:00');
  const msg = createInitialGreetingMessage(null, morning);

  assert.ok(msg.text.startsWith('Good morning!'));
  assert.ok(msg.text.includes('King KangKang'));
  assert.ok(msg.text.includes('Wau King'));
  assert.equal(msg.awaitingName, true);
  assert.ok(msg.activeNodeIds.includes('wau_kangkang'));
});

test('name extraction remembers user name, strips filler words like "now", and rejects non-name tokens', () => {
  const intro = runExpertInference('My name is Aiman', null, true, new Date('2026-11-15T10:30:00'));
  assert.equal(intro.updatedUserName, 'Aiman');
  assert.ok(intro.replyText.includes('Aiman'));
  assert.equal(intro.stillAwaitingName, false);

  const directReply = runExpertInference('Sarah', null, true);
  assert.equal(directReply.updatedUserName, 'Sarah');

  const rejectNonName = runExpertInference('yes', null, true);
  assert.equal(rejectNonName.updatedUserName, null);

  const trailingNow = runExpertInference('My name is Ali now', 'Aiman', false);
  assert.equal(trailingNow.updatedUserName, 'Ali');
  assert.equal(trailingNow.ruleFired, 'RULE_NAME_REGISTRATION');

  const multiWordNow = runExpertInference('Call me Siti Aminah now', 'Ali', false);
  assert.equal(multiWordNow.updatedUserName, 'Siti Aminah');

  const leadingNow = runExpertInference('I am now Farhan', 'Siti Aminah', false);
  assert.equal(leadingNow.updatedUserName, 'Farhan');

  const changeName = runExpertInference('Change my name to Daniel now', 'Farhan', false);
  assert.equal(changeName.updatedUserName, 'Daniel');
  assert.equal(changeName.ruleFired, 'RULE_NAME_REGISTRATION');
});

test('NLP handles spelling typos, grammar shorthands, and synonyms accurately', () => {
  const analysis = processQuery('hw to mak bmb00 fram and busor sound');
  assert.equal(analysis.isValid, true);
  assert.ok(analysis.tokens.includes('how'));
  assert.ok(analysis.tokens.includes('bamboo'));
  assert.ok(analysis.spellingCorrections.some((c) => c.original === 'busor' && c.corrected === 'busur'));
  assert.ok(analysis.matchedSynonyms.length >= 2);
});

test('validation rejects empty, numeric-only, and repeated-character gibberish', () => {
  const empty = runExpertInference('   ', 'Aiman', false);
  assert.equal(empty.analysis.isValid, false);
  assert.equal(empty.ruleFired, 'EXCEPTION_INVALID_INPUT');

  const mash = runExpertInference('zzzzzzzz', 'Aiman', false);
  assert.equal(mash.analysis.isValid, false);
  assert.equal(mash.ruleFired, 'EXCEPTION_INVALID_INPUT');
});

test('out-of-domain queries trigger polite domain guardrail while preserving user name', () => {
  const res = runExpertInference('What is the price of bitcoin today?', 'Aiman', false);
  assert.equal(res.analysis.detectedIntent, 'off_topic');
  assert.equal(res.ruleFired, 'EXCEPTION_OUT_OF_DOMAIN_GUARD');
  assert.ok(res.replyText.includes('Aiman'));
  assert.ok(res.replyText.includes('Wau Kangkang'));
});

test('diagnostic rule fires for kite flight issues and remembers user name', () => {
  const res = runExpertInference('My kite keeps spinning to the left when flying', 'Aiman', false);
  assert.equal(res.analysis.detectedIntent, 'flight_diagnosis');
  assert.equal(res.ruleFired, 'RULE_SPIN_ASYMMETRY');
  assert.ok(res.matchedDiagnosis !== null);
  assert.ok(res.replyText.includes('Aiman'));
  assert.ok(res.activeNodeIds.includes('sayap_frame'));
});

test('contextual follow-ups like "the former" and "the first one" resolve to the offered Wau Kangkang topic', () => {
  const intro = runExpertInference('Aiman', null, true, new Date('2026-11-15T10:30:00'));
  const formerRes = runExpertInference(
    'the former',
    'Aiman',
    false,
    new Date('2026-11-15T10:31:00'),
    { ruleFired: intro.ruleFired, text: intro.replyText },
  );
  assert.notEqual(formerRes.analysis.detectedIntent, 'off_topic');
  assert.equal(formerRes.ruleFired, 'RULE_SEMANTIC_ORIGIN_AND_SILHOUETTE');
  assert.ok(formerRes.replyText.includes('kangkang'));
  assert.ok(formerRes.replyText.includes('Jelapang Padi'));

  const firstOneRes = runExpertInference(
    'tell me about the first one you mentioned',
    'Aiman',
    false,
    new Date('2026-11-15T10:31:00'),
    { ruleFired: intro.ruleFired, text: intro.replyText },
  );
  assert.notEqual(firstOneRes.analysis.detectedIntent, 'off_topic');
  assert.equal(firstOneRes.ruleFired, 'RULE_SEMANTIC_ORIGIN_AND_SILHOUETTE');

  const latterRes = runExpertInference(
    'the latter',
    'Aiman',
    false,
    new Date('2026-11-15T10:31:00'),
    { ruleFired: intro.ruleFired, text: intro.replyText },
  );
  assert.equal(latterRes.analysis.detectedIntent, 'craft_bamboo');
  assert.equal(latterRes.ruleFired, 'RULE_SEMANTIC_BAMBOO_AND_BUSUR');

  // Dynamic Gemini-style dual-option question resolution
  const dynamicFormer = runExpertInference(
    'the former',
    'Aiman',
    false,
    new Date('2026-11-15T10:32:00'),
    {
      ruleFired: 'RULE_SEMANTIC_BUSUR_ACOUSTICS',
      text: 'Would you like to examine how sobek floral motifs are carved, or how to fix a kite that spins in the wind?',
    },
  );
  assert.equal(dynamicFormer.analysis.detectedIntent, 'sobek_decoration');
});

test('unanswered questions about Wau Kangkang (like price, buying, or weight) fall back honestly instead of answering craftsmanship', () => {
  const priceQuery = runExpertInference('how much is one Wau Kangkang', 'Aiman', false);
  assert.equal(priceQuery.analysis.detectedIntent, 'off_topic');
  assert.equal(priceQuery.ruleFired, 'EXCEPTION_OUT_OF_DOMAIN_GUARD');
  assert.ok(priceQuery.replyText.includes('do not have an answer'));

  const buyQuery = runExpertInference('Where can I buy a bamboo Wau Kangkang?', 'Aiman', false);
  assert.equal(buyQuery.analysis.detectedIntent, 'off_topic');
  assert.equal(buyQuery.ruleFired, 'EXCEPTION_OUT_OF_DOMAIN_GUARD');

  const weightQuery = runExpertInference('How heavy is a Wau Kangkang?', 'Aiman', false);
  assert.equal(weightQuery.analysis.detectedIntent, 'off_topic');
  assert.equal(weightQuery.ruleFired, 'EXCEPTION_OUT_OF_DOMAIN_GUARD');

  const weatherQuery = runExpertInference('What is the weather in Alor Setar today?', 'Aiman', false);
  assert.equal(weatherQuery.analysis.detectedIntent, 'off_topic');
  assert.equal(weatherQuery.ruleFired, 'EXCEPTION_OUT_OF_DOMAIN_GUARD');

  // Supported questions still resolve to their proper intents
  const overviewQuery = runExpertInference('What is Wau Kangkang?', 'Aiman', false);
  assert.equal(overviewQuery.analysis.detectedIntent, 'origin_culture');

  const craftQuery = runExpertInference('How do you make a Wau Kangkang?', 'Aiman', false);
  assert.equal(craftQuery.analysis.detectedIntent, 'craft_bamboo');
});

test('Bahasa Melayu greetings, name handling, intents, follow-ups, and honest fallback work seamlessly', () => {
  const pagi = new Date('2026-11-15T09:15:00');
  const tengahHari = new Date('2026-11-15T12:45:00');
  const petang = new Date('2026-11-15T16:30:00');
  const malam = new Date('2026-11-15T20:15:00');

  assert.equal(getTimeGreeting(pagi, 'ms'), 'Selamat pagi');
  assert.equal(getTimeGreeting(tengahHari, 'ms'), 'Selamat tengah hari');
  assert.equal(getTimeGreeting(petang, 'ms'), 'Selamat petang');
  assert.equal(getTimeGreeting(malam, 'ms'), 'Selamat malam');

  const openingMs = createInitialGreetingMessage(null, pagi, 'ms');
  assert.ok(openingMs.text.startsWith('Selamat pagi!'));
  assert.equal(openingMs.language, 'ms');

  // Name intro & name change in Malay while ignoring temporal fillers
  const malayIntro = runExpertInference('Nama saya Aiman sekarang', null, true, pagi, undefined, 'ms');
  assert.equal(malayIntro.updatedUserName, 'Aiman');
  assert.equal(malayIntro.language, 'ms');
  assert.equal(malayIntro.ruleFired, 'RULE_NAME_REGISTRATION');
  assert.ok(malayIntro.replyText.includes('bengkel diraja'));

  const malayRename = runExpertInference('Tukar nama saya kepada Daniel sekarang', 'Aiman', false, pagi, undefined, 'ms');
  assert.equal(malayRename.updatedUserName, 'Daniel');
  assert.equal(malayRename.language, 'ms');

  // Ensure "Saya nak tanya..." does NOT misidentify "Nak" as a name
  const notAName = runExpertInference('Saya nak tanya asal usul Wau Kangkang di Kedah', 'Aiman', false);
  assert.equal(notAName.updatedUserName, 'Aiman');
  assert.equal(notAName.language, 'ms');
  assert.equal(notAName.analysis.detectedIntent, 'origin_culture');
  assert.ok(notAName.replyText.includes('Jelapang Padi'));

  // Malay crafting & acoustics & flight troubleshooting
  const bambooMs = runExpertInference('Macam mana nak buat rangka buluh dan merendam buluh duri?', 'Aiman', false);
  assert.equal(bambooMs.language, 'ms');
  assert.equal(bambooMs.analysis.detectedIntent, 'craft_bamboo');
  assert.ok(bambooMs.replyText.includes('Buluh Duri'));

  const busurMs = runExpertInference('Kenapa busur wau saya senyap dan tak berbunyi?', 'Aiman', false);
  assert.equal(busurMs.updatedUserName, 'Aiman');
  assert.equal(busurMs.language, 'ms');
  assert.equal(busurMs.analysis.detectedIntent, 'flight_diagnosis');
  assert.equal(busurMs.ruleFired, 'RULE_SILENT_BUSUR');
  assert.ok(busurMs.replyText.includes('Busur Senyap'));

  // Malay contextual follow-up
  const formerMs = runExpertInference(
    'yang pertama',
    'Aiman',
    false,
    pagi,
    { ruleFired: malayIntro.ruleFired, text: malayIntro.replyText },
    'ms',
  );
  assert.equal(formerMs.language, 'ms');
  assert.equal(formerMs.ruleFired, 'RULE_SEMANTIC_ORIGIN_AND_SILHOUETTE');

  // Malay out-of-domain honest fallback
  const priceMs = runExpertInference('Berapa harga satu Wau Kangkang?', 'Aiman', false);
  assert.equal(priceMs.language, 'ms');
  assert.equal(priceMs.analysis.detectedIntent, 'off_topic');
  assert.equal(priceMs.ruleFired, 'EXCEPTION_OUT_OF_DOMAIN_GUARD');
  assert.ok(priceMs.replyText.includes('tidak mempunyai jawapan'));
});

test('Knowledge Studio datasets provide complete Bahasa Melayu translations', () => {
  for (const part of ANATOMY_PARTS) {
    assert.ok(part.malayName.trim().length > 0);
    assert.ok(part.malayRole.trim().length > 0);
    assert.ok(part.malayMaterial.trim().length > 0);
    assert.ok(part.malayCraftDetail.trim().length > 0);
  }
  for (const stage of CRAFT_STAGES) {
    assert.ok(stage.malayTitle.trim().length > 0);
    assert.ok(stage.malayDuration.trim().length > 0);
    assert.ok(stage.malaySummary.trim().length > 0);
  }
  for (const rule of DIAGNOSTIC_RULES) {
    assert.ok(rule.malayTitle && rule.malayTitle.trim().length > 0);
    assert.ok(rule.malayRootCause && rule.malayRootCause.trim().length > 0);
    assert.ok(rule.malayRemedySteps && rule.malayRemedySteps.length > 0);
  }
});

test('common Bahasa Melayu words are not falsely spell-corrected to domain terms', () => {
  const busurAnalysis = processQuery(
    'Terangkan bagaimana Busur / Dengung dibuat dan mengapa ia penting pada Wau Kangkang.',
    false,
    'ms',
  );
  assert.deepEqual(busurAnalysis.spellingCorrections, []);

  const doctorAnalysis = processQuery(
    'Wau Kangkang saya menghadapi masalah: Busur Senyap atau Kurang Berdengung dalam angin sekata.',
    false,
    'ms',
  );
  assert.deepEqual(doctorAnalysis.spellingCorrections, []);
});

test('all English and Bahasa Melayu bot replies avoid Yes/No and dual-option choice questions', () => {
  const now = new Date('2026-11-15T10:30:00');
  const bannedYesNoStart = /(?:^|[—:,]\s*)(may i|would you like|do you|did you|are you|is it|can i|shall we|want to|curious (?:how|if|whether|about)|boleh saya|adakah|mahu\b|ingin\b)\b/i;
  const checkReply = (label: string, text: string) => {
    const questions = text.split(/(?<=[.!?])\s+/).filter((s) => s.includes('?'));
    for (const q of questions) {
      assert.ok(!bannedYesNoStart.test(q.trim()), `[${label}] contains Yes/No question starter: ${q}`);
      assert.ok(
        !/\b(either|whether)\b.*\b(or|atau)\b/i.test(q),
        `[${label}] offers dual-option choice: ${q}`,
      );
      assert.ok(
        !/\bor\b[^?]{1,40}\?$/i.test(q) || /\bwhat\b|\bwhich\b|\bhow\b|\bapa\b|\bapakah\b|\bbahagian\b|\bperingkat\b|\bperincian\b/i.test(q),
        `[${label}] ends in binary choice question: ${q}`,
      );
    }
  };

  for (const lang of ['en', 'ms'] as const) {
    checkReply(`init-${lang}`, createInitialGreetingMessage(null, now, lang).text);
    checkReply(`returning-${lang}`, createInitialGreetingMessage('Aiman', now, lang).text);
    const queries = [
      lang === 'ms' ? 'Nama saya Aiman' : 'My name is Aiman',
      lang === 'ms' ? 'Apa itu Wau Kangkang?' : 'What is Wau Kangkang?',
      lang === 'ms' ? 'Kenapa dipanggil Wau Kangkang?' : 'Why is it called Wau Kangkang?',
      lang === 'ms' ? 'Bagaimana merendam buluh duri?' : 'How do you cure bamboo?',
      lang === 'ms' ? 'Cerita seni ukiran sobek' : 'Tell me about sobek carving',
      lang === 'ms' ? 'Bagaimana busur berbunyi?' : 'How does the busur hum?',
      lang === 'ms' ? 'Beza Wau Kangkang dan Wau Bulan' : 'Compare Wau Kangkang and Wau Bulan',
      lang === 'ms' ? 'Anatomi Wau Kangkang' : 'Wau Kangkang anatomy',
      lang === 'ms' ? 'Wau saya berpusing' : 'My kite keeps spinning',
      lang === 'ms' ? 'Siapa awak?' : 'Who are you?',
      lang === 'ms' ? 'Berapa harga wau?' : 'How much is one Wau Kangkang?',
    ];
    for (const q of queries) {
      checkReply(`${lang}:${q}`, runExpertInference(q, 'Aiman', false, now, undefined, lang).replyText);
    }
    const intro = runExpertInference(lang === 'ms' ? 'Nama saya Aiman' : 'My name is Aiman', null, true, now, undefined, lang);
    for (const ref of lang === 'ms' ? ['yang pertama', 'yang kedua', 'kedua-duanya'] : ['the former', 'the latter', 'both']) {
      checkReply(`${lang}:followup:${ref}`, runExpertInference(ref, 'Aiman', false, now, { ruleFired: intro.ruleFired, text: intro.replyText }, lang).replyText);
    }
  }
});

test('bot replies attach valid clickable quick-reply choices in both EN and BM', () => {
  const now = new Date('2026-11-15T10:30:00');
  for (const lang of ['en', 'ms'] as const) {
    const init = createInitialGreetingMessage(null, now, lang);
    assert.ok(init.choices.length >= 2);
    for (const ch of init.choices) {
      const follow = runExpertInference(ch.prompt, null, true, now, { ruleFired: init.ruleFired, text: init.text }, lang);
      assert.notEqual(follow.analysis.detectedIntent, 'off_topic', `Choice "${ch.label}" (${ch.prompt}) fell into off_topic`);
      assert.ok(follow.choices.length >= 2);
      assert.equal(follow.updatedUserName, null, `Choice "${ch.label}" should not accidentally register a visitor name`);
    }
  }
});
