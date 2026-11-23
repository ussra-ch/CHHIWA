// Portable decision layer. Keep the browser demo copy identical (scripts/sync-assistant.mjs).
export type Meal = {
  id: string;
  name: string;
  slug?: string;
  description?: string | null;
  price: string | number;
  currency: string;
  isAvailable?: boolean;
  dietaryTags: string[];
  category?: { slug?: string; name?: string; isActive?: boolean };
  ingredients: { ingredient: { name: string; isAllergen: boolean } }[];
};
export type Fact = {
  id: string;
  question: string;
  answer: string;
  locale?: string;
};
export type Memory = {
  allergies: string[];
  pendingAllergy?: boolean;
  avoid: string[];
  diet: string;
  budget?: number;
  lastIds: string[];
  taste?: 'sweet-savory';
};
export const normalize = (s: string) =>
  s
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[’']/g, ' ');
const groups: Record<string, RegExp> = {
  cannelle:
    /\b(cannelle|canelle|cinnamon|l?9erfa|l?9arfa|l?qarfa|kerfa)\b|قرفة|القرفة/,

  gluten: /\b(gluten|ble|wheat|semoule|brick|barley|rye)\b|غلوتين|قمح/,
  lait: /\b(lait|milk|dairy|lactose|beurre|butter|cream|creme|fromage|cheese)\b|حليب/,
  œuf: /\b(œuf|oeuf|oeufs|œufs|egg|eggs)\b|بيض/,
  amandes:
    /\b(amande|amandes|almond|almonds|tree nuts|fruits a coque|noix|nuts|noisette|noisettes|hazelnut|hazelnuts|cajou|cashew|cashews|pistache|pistaches|pistachio|walnut|walnuts|pecan)\b|لوز|مكسرات/,
  arachides:
    /\b(arachide|arachides|cacahuete|cacahuetes|peanut|peanuts)\b|فول سوداني/,
  sésame: /\b(sesame|tahini)\b|سمسم/,
  poisson: /\b(poisson|fish)\b|سمك/,
  crustacés:
    /\b(crustace|crustaces|crevette|crevettes|shellfish|shrimp)\b|قشريات|روبيان/,
  soja: /\b(soja|soy)\b/,
};
const messages = {
  dar: {
    greeting:
      'Salam! Ana Chhiwa, hna bach n3awnek tkhtar makla zwina. Chno chahiti lyoum? W ch7al l-budget dyalek?',
    thanks: 'Bessaha w raha! ♡ Ila bghiti chi haja khra, ana hna n3awnek.',
    unknown:
      'N9der n3awnek f l-makla, l-menu w ma3loumat resto. 3tini chwiya dyal tafasil bach nfhem chno bghiti; ila ma 3ndich ma3louma m2ekkda, ngoulha lik bla ma nkherbe9.',
    safety:
      'Ghadi nb9a 3a9el 3la l-allergie dyalek f had l-conversation. Ma n9derch ndmen belli ma kaynach traces: confirmez m3a l-equipe l-mokawinat w tari9at t7dir 9bel ma tcommandi.',
    which:
      'Chno smit l-mokawwin li 3ndek menno l-allergie? Goul lia smiyto bach nb9a 3a9el 3lih w n3awnek bla ma n9ter7 3lik chi haja fiha risk.',
    unknownAllergy: 'Fhemtk, 3ndek allergie l:',
    choice: 'Hado chi ikhtiyarat men l-menu li n9der n9ter7 3lik',
    options: 'Hado ikhtiyarat t2ekked 3lihom m3a l-equipe',
    none: 'Ma l9itch chi plat kaynasbek m3a ga3 l-9oyoud w l-budget dyalek. N9dro n9elbo 3la ikhtiyar akhor m3a l-equipe, bla ma nkhatrro b l-allergie.',
    ask: 'Chno 3jbek men hadchi? W wach kayn chi mokawwin khassek tbe3ed 3lih?',
    extra: 'Ila b9at fik chi blassa, hadi ziyada ikhtiyariya',
    blocked: 'Hadchi khassek tbe3ed 3lih m3a l-allergie dyalek',
    ingredients: 'L-mokawinat li mktoubin f l-fiche',
    action:
      'N9der n3awnek tkhtar, walakin ma n9derch nbeddel panier wla nconfirmi commande. 7ell fiche dyal plat, zidou l-panier w confirmi nta. Ila 3ndek commande, chof lien prive dyal suivi.',
    unhappy:
      'Sme7 lia ila had l-ikhtiyar ma 3jbekch. Chno nbeddlo: l-mokawinat, taman wla no3 dyal plat? Ila kayn mochkil f commande, tواصل m3a l-equipe b reference dyalek.',
  },
  ary: {
    greeting:
      'سلام! أنا شهيوا، هنا باش نعاونك تختار ماكلة زوينة. شنو شهيتي اليوم؟ وشحال البودجي ديالك؟',
    thanks: 'بالصحة والراحة! ♡ إلا بغيتي شي حاجة خرا أنا هنا.',
    unknown:
      'نقدر نعاونك فالماكلة والمينيو ومعلومات الريسطو. عطيني شوية ديال التفاصيل باش نفهمك، وإلا ما عنديش معلومة مؤكدة نقولها ليك.',
    safety:
      'غادي نبقى عاقل على الحساسية ديالك فهاد المحادثة. ما نقدرش نضمن بلي ما كايناش آثار ديال مسببات الحساسية: تأكد مع الفريق من المكونات والتحضير قبل ما تكوموندي.',
    which:
      'شنو سميت المكون اللي عندك منو الحساسية؟ قول ليا سميتو باش نبقى عاقل عليه.',
    unknownAllergy: 'فهمتك، عندك حساسية من:',
    choice: 'هادو شي اختيارات من المينيو',
    options: 'هادو اختيارات خاصك تأكد عليهم مع الفريق',
    none: 'ما لقيتش شي طبق كيناسب جميع الشروط والبودجي ديالك. نقدروا نشوفوا اختيار آخر مع الفريق بلا ما نخاطروا بالحساسية.',
    ask: 'شنو عجبك من هادشي؟ واش كاين شي مكون خاصك تبعد عليه؟',
    extra: 'إلا بقات فيك شي بلاصة، هادي زيادة اختيارية',
    blocked: 'هادشي خاصك تبعد عليه مع الحساسية ديالك',
    ingredients: 'المكونات اللي مكتوبين فالفيشة',
    action:
      'نقدر نعاونك تختار، ولكن ما نقدرش نبدل السلة ولا نأكد الطلب. حل صفحة الطبق وزيدو للسلة وأكد نتا. للطلب اللي عندك، شوف رابط التتبع الخاص.',
    unhappy:
      'سمح ليا إلا هاد الاختيار ما عجبكش. شنو نبدلوا: المكونات ولا الثمن ولا نوع الطبق؟ لمشكل فالطلب تواصل مع الفريق بالمرجع ديالك.',
  },
  fr: {
    greeting:
      'Bessaha ! Je suis Chhiwa, votre complice gourmand. Plutôt tajine, couscous ou quelque chose de léger ? Dites-moi aussi votre budget et les ingrédients à éviter.',
    thanks:
      'Avec plaisir ! Bessaha ♡ Je reste là si vous voulez comparer des plats ou choisir une petite douceur.',
    unknown:
      'Je n’ai pas d’information confirmée sur ce point. Je peux vous aider avec la carte, les ingrédients et les informations du restaurant ; pour le reste, contactez l’équipe.',
    safety:
      'Je garde vos restrictions en tête pour cette conversation. Je ne peux pas garantir l’absence d’allergènes ou de traces : confirmez les ingrédients et la préparation avec l’équipe avant de commander.',
    which:
      'Quel ingrédient ou allergène devez-vous éviter ? Je pourrai écarter les recettes qui le mentionnent, mais l’équipe doit confirmer les traces et la préparation.',
    unknownAllergy:
      'Je n’ai pas assez d’informations pour vérifier cet allergène. Je préfère vous orienter vers l’équipe avant de proposer un plat.',
    choice: 'Voici quelques idées de la carte',
    options: 'Options à discuter avec l’équipe',
    none: 'Je ne trouve pas de plat correspondant à toutes vos restrictions et à votre budget dans la carte disponible. Souhaitez-vous modifier votre budget ou en parler à l’équipe ?',
    ask: 'Vous préférez quel ingrédient principal ? Avez-vous une allergie ou un aliment à éviter ?',
    extra: 'Pour compléter, si vous en avez envie',
    blocked: 'À éviter avec vos restrictions',
    ingredients: 'Ingrédients déclarés',
    action:
      'Je peux vous guider, mais je ne modifie pas le panier et ne passe pas de commande. Ouvrez la fiche du plat pour choisir vos options, puis confirmez dans le panier. Pour une commande existante, utilisez votre lien privé de suivi.',
    unhappy:
      'Je suis désolé que ce choix ne vous convienne pas. Dites-moi ce que vous aimeriez changer : ingrédient, budget ou type de plat ? Pour un problème de commande, contactez l’équipe avec votre référence sur la page de suivi.',
  },
  en: {
    greeting:
      'Bessaha! I’m Chhiwa, your friendly food companion. Tagine, couscous or something lighter? Tell me your budget and any ingredients to avoid.',
    thanks:
      'My pleasure! Bessaha ♡ I’m here to help compare dishes or choose a little dessert.',
    unknown:
      'I do not have confirmed information on this. I can help with the menu, ingredients and restaurant information; please ask the team about anything else.',
    safety:
      'I remember your restrictions in this conversation. I cannot guarantee the absence of allergens or traces: confirm ingredients and preparation with the team before ordering.',
    which:
      'Which ingredient or allergen must you avoid? I can exclude recipes that list it, but the team must confirm traces and preparation.',
    unknownAllergy:
      'I do not have enough information to check this allergen. Please speak with the team before choosing a dish.',
    choice: 'Here are a few menu ideas',
    options: 'Options to discuss with the team',
    none: 'I cannot find a dish meeting all your restrictions and budget on the available menu. Would you like to change your budget or speak with the team?',
    ask: 'Which main ingredient do you prefer? Any allergies or ingredients to avoid?',
    extra: 'An optional extra, if you fancy it',
    blocked: 'Avoid with your restrictions',
    ingredients: 'Listed ingredients',
    action:
      'I can guide you, but I cannot change your basket or place an order. Open a dish to choose options, then confirm in your basket. For an existing order, use your private tracking link.',
    unhappy:
      'I’m sorry that choice did not suit you. What would you like to change: ingredient, budget or type of dish? For an order issue, contact the team with your reference from the tracking page.',
  },
  ar: {
    greeting:
      'بالصحة! أنا شهيوا، رفيقك لاختيار وجبتك. هل تفضل طاجيناً أو كسكساً أو شيئاً خفيفاً؟ أخبرني بالميزانية والمكونات التي يجب تجنبها.',
    thanks: 'بكل سرور! بالصحة ♡ أنا هنا لمساعدتك في اختيار طبق أو حلوى.',
    unknown:
      'ليست لدي معلومات مؤكدة حول هذا السؤال. أساعدك في القائمة والمكونات ومعلومات المطعم؛ يرجى التواصل مع الفريق للأسئلة الأخرى.',
    safety:
      'سأتذكر قيودك في هذه المحادثة. لا أضمن غياب مسببات الحساسية أو آثارها؛ أكد المكونات وطريقة التحضير مع الفريق قبل الطلب.',
    which:
      'ما المكون أو مسبب الحساسية الذي يجب تجنبه؟ يمكنني استبعاد الوصفات التي تذكره، لكن يجب تأكيد الآثار والتحضير مع الفريق.',
    unknownAllergy:
      'ليست لدي معلومات كافية للتحقق من مسبب الحساسية هذا. يرجى التحدث مع الفريق قبل اختيار طبق.',
    choice: 'هذه بعض الأفكار من القائمة',
    options: 'خيارات لمناقشتها مع الفريق',
    none: 'لم أجد طبقاً يطابق جميع القيود والميزانية في القائمة المتاحة. هل تريد تغيير الميزانية أو التحدث مع الفريق؟',
    ask: 'ما المكون الرئيسي الذي تفضله؟ هل لديك حساسية أو مكونات يجب تجنبها؟',
    extra: 'إضافة اختيارية إذا رغبت',
    blocked: 'يجب تجنبه وفقاً لقيودك',
    ingredients: 'المكونات المعلنة',
    action:
      'يمكنني إرشادك، لكن لا أغير السلة ولا أؤكد الطلب. افتح صفحة الطبق لاختيار الخيارات ثم أكد في السلة. للطلبات الحالية استخدم رابط التتبع الخاص.',
    unhappy:
      'آسف لأن الاختيار لم يناسبك. ما الذي ترغب في تغييره: المكونات أم الميزانية أم نوع الطبق؟ لمشكلة في طلب تواصل مع الفريق باستعمال مرجع التتبع.',
  },
};

export function respond(
  question: string,
  catalog: Meal[],
  faqs: Fact[],
  previous?: Partial<Memory>,
  language = 'fr',
) {
  const q = normalize(question)
    .replace(/\b(?:w?ma\s?y?kou?nch|w?maykounch|w?maykunch|makanbghich)\s*(?:fih|fiha|menno|menha)?\b/g, 'sans')
    .replace(/\bchicken\b/g, 'poulet')
    .replace(/\btagine\b/g, 'tajine')
    .replace(/\bbeef\b/g, 'boeuf')
    .replace(/\blamb\b/g, 'agneau')
    .replace(/\bvegetables\b/g, 'legumes')
    .replace(/\b(brit|bghit|bghite|bghiti| بغيت)\b/g, 'veux')
    .replace(/\b(nakol|nakoul|nkol|makla|makla)\b|ناكل|ماكلة/g, 'manger')
    .replace(/\b(w?hlwa|w?7lwa|7lowa|hلوة)\b|حلوة|حلو/g, 'sucre')
    .replace(/\b(malha|mal7a|male7|mel7a)\b|مالحة|مالح/g, 'sale')
    .replace(/\b(djaj|djej)\b|دجاج/g, 'poulet')
    .replace(/\b(l7em|lhem)\b|لحم/g, 'boeuf')
    .replace(/\b(l?7lib|l?hlib)\b|الحليب/g, 'lait')
    .replace(/\b(louz|llouz)\b/g, 'amandes')
    .replace(/\b(ch7al|chhal)\b|شحال/g, 'combien')
    .replace(/\b(3asir|3assir|jus)\b|عصير/g, 'boisson')
    .replace(/\b(bla)\b|بلا/g, 'sans')
    .replace(
      /\b(nse7ni|nsa7ni|nassi7a|3awenni|3awni)\b|نصحني|عاوني/g,
      'conseille',
    )
    .replace(
      /\b(kat7ello|kathello|kat7el|kat7ellou)\b|كتحلو|كتحل/g,
      'ouverture',
    )
    .replace(/\b(katseddo|katseddou|katsed|katsedd)\b|كتسدو|كتسد/g, 'fermeture')
    .replace(/\b(fin kayn|fin kaynin|fin jat)\b|فين كاين/g, 'adresse')
    .replace(/\b(chi haja khra|chi 7aja khra)\b|شي حاجة خرا/g, 'autre');
  const locale = /\p{Script=Arabic}/u.test(question)
    ? 'ary'
    : /(?:repond|parle|answer|reply).*(?:francais|french)/.test(q)
      ? 'fr'
      : /(?:repond|parle|answer|reply).*(?:anglais|english)/.test(q)
        ? 'en'
        : language === 'en'
          ? 'en'
          : 'dar';
  const t = messages[locale as keyof typeof messages];
  const memory: Memory = {
    allergies: [...(previous?.allergies ?? [])],
    pendingAllergy: previous?.pendingAllergy ?? false,
    avoid: [...(previous?.avoid ?? [])],
    diet: previous?.diet ?? '',
    budget: previous?.budget,
    lastIds: [...(previous?.lastIds ?? [])],
    taste: previous?.taste,
  };
  const allergyMention = /allerg|intoleran|7assasiya|hassasiya|حساس/.test(q);
  const restrictionMention =
    allergyMention ||
    memory.pendingAllergy ||
    /\b(sans|without|avoid|eviter|no gluten|no dairy)\b|بدون/.test(q);
  const negativeAllergy =
    /\b(pas allerg|not allerg|no allerg|aucune allerg|pas d allerg)/.test(q);
  if (restrictionMention && !negativeAllergy) {
    const detected = Object.entries(groups)
      .filter(([, pattern]) => pattern.test(q))
      .map(([name]) => name);
    memory.allergies = [...new Set([...memory.allergies, ...detected])];
    if (detected.length) memory.pendingAllergy = false;
    else if (allergyMention) memory.pendingAllergy = true;
    const declaration = q.match(
      /(?:allerg\S*|intoleran\S*|7assasiya|hassasiya)\s+(?:en vers|envers|a la|a l|aux|au|a|to|men|mn|l)\s+([^.!?;\n]+)/,
    );
    const labels =
      declaration?.[1]
        .split(/,|\bet\b|\band\b/)
        .map((v) => v.replace(/^(au|aux|la|le|l)\s+/, '').trim())
        .filter(
          (v) =>
            v &&
            !/\b(je|i|propose|recommend|suggest|budget|max|mad|dh)\b/.test(v),
        ) ?? [];
    for (const label of labels) {
      if (!Object.values(groups).some((pattern) => pattern.test(label)))
        memory.allergies = [
          ...new Set([...memory.allergies, label.slice(0, 80)]),
        ];
    }
    if (labels.length) memory.pendingAllergy = false;
    // Accept a short ingredient answer after asking for clarification, even for a rare allergen.
    if (
      previous?.pendingAllergy &&
      !detected.length &&
      !allergyMention &&
      q.trim().split(/\s+/).length <= 4 &&
      !/dessert|plat|manger|repas|bonjour|menu|sucre/.test(q)
    ) {
      memory.allergies = [
        ...new Set([
          ...memory.allergies.filter((a) => a !== 'non identifié'),
          q.replace(/^(la|le|l)\s+/, '').trim(),
        ]),
      ];
      memory.pendingAllergy = false;
    }
  }
  if (/\b(vegan|vegetalien|vegetalienne)\b|نباتي صرف/.test(q))
    memory.diet = 'VEGAN';
  else if (/vegetari|نباتي/.test(q)) memory.diet = 'VEGETARIAN';
  const budget =
    q.match(
      /(?:budget|max(?:imum)?|moins de|under|up to|pas plus de)\s*(?:de\s*)?(\d+(?:[.,]\d+)?)/,
    ) ?? q.match(/(\d+(?:[.,]\d+)?)\s*(?:mad|dh|dirham)/);
  if (budget) memory.budget = Number(budget[1].replace(',', '.'));
  const ingredients = [
    ...new Set(
      catalog.flatMap((m) =>
        m.ingredients.map((i) => normalize(i.ingredient.name)),
      ),
    ),
  ];
  for (const name of ingredients) {
    const words = name.split(' ');
    if (
      /\b(sans|without|avoid|eviter|aime pas|don t like|do not like|no)\b/.test(
        q,
      ) &&
      words.some((w) => w.length > 3 && q.includes(w))
    )
      memory.avoid = [...new Set([...memory.avoid, name])];
  }
  const meals = catalog.filter(
    (m) => m.isAvailable !== false && m.category?.isActive !== false,
  );
  const sources: {
    id: string;
    type: string;
    title: string;
    content: string;
    href: string;
  }[] = [];
  const recommendations: {
    id: string;
    name: string;
    price: string;
    currency: string;
    reason: string;
  }[] = [];
  let handoff = memory.allergies.length > 0 || Boolean(memory.pendingAllergy);
  const sourceMeal = (m: Meal) => {
    if (!sources.some((s) => s.id === m.id))
      sources.push({
        id: m.id,
        type: 'MENU_ITEM',
        title: m.name,
        content: `${m.name}: ${m.description ?? ''}\n${Number(m.price).toFixed(2)} ${m.currency}\n${t.ingredients}: ${m.ingredients.map((i) => i.ingredient.name + (i.ingredient.isAllergen ? ' (allergen)' : '')).join(', ')}\nDietary tags: ${m.dietaryTags.join(', ')}`,
        href: `/menu/items/${m.id}`,
      });
  };
  const conflicts = (m: Meal) =>
    memory.allergies.filter(
      (a) =>
        !groups[a] ||
        !m.ingredients.length ||
        (a === 'cannelle' &&
          m.ingredients.some((i) =>
            /epices|spice|melange|assaisonnement|توابل/.test(
              normalize(i.ingredient.name),
            ),
          )) ||
        m.ingredients.some((i) => groups[a].test(normalize(i.ingredient.name))),
    );
  const eligible = (m: Meal) =>
    !conflicts(m).length &&
    (!memory.diet ||
      m.dietaryTags.includes(memory.diet) ||
      (memory.diet === 'VEGETARIAN' && m.dietaryTags.includes('VEGAN'))) &&
    !m.ingredients.some((i) =>
      memory.avoid.includes(normalize(i.ingredient.name)),
    ) &&
    (memory.budget === undefined ||
      (m.currency === 'MAD' && Number(m.price) <= memory.budget));
  const category = (m: Meal) =>
    normalize(`${m.category?.slug ?? ''} ${m.category?.name ?? ''}`);
  const dessert = (m: Meal) => /dessert/.test(category(m));
  const drink = (m: Meal) => /boisson|drink/.test(category(m));
  const entry = (m: Meal) => /entree|starter/.test(category(m));
  const line = (m: Meal) =>
    `${m.name} — ${Number(m.price).toFixed(2)} ${m.currency}`;
  const offer = (m: Meal, reason: string) => {
    sourceMeal(m);
    recommendations.push({
      id: m.id,
      name: m.name,
      price: Number(m.price).toFixed(2),
      currency: m.currency,
      reason,
    });
    return line(m);
  };
  const finish = (answer: string, kind = 'GUIDED') => ({
    answer:
      ((allergyMention || previous?.pendingAllergy) &&
      !memory.pendingAllergy &&
      memory.allergies.length &&
      (locale === 'dar' || locale === 'ary')
        ? (locale === 'ary'
            ? 'فهمتك، غادي نبقى عاقل على الحساسية ديالك من: '
            : 'Fhemtk, ghadi nb9a 3a9el 3la l-allergie dyalek l: ') +
          memory.allergies.join(', ') +
          '.\n\n'
        : '') + answer,
    sources,
    recommendations,
    memory,
    handoff,
    locale,
    kind,
  });
  if (
    /\b(ajoute|ajouter|add|pay|payer|commander|annuler|cancel|suivi|tracking|order status)\b|اطلب|ادفع/.test(
      q,
    )
  ) {
    handoff = true;
    return finish(t.action);
  }
  if (
    /\b(decu|decevant|pas bon|insatisfait|unhappy|disappointed|complaint)\b|شكوى/.test(
      q,
    )
  ) {
    handoff = true;
    return finish(t.unhappy);
  }
  if (
    /^(bonjour|salut|hello|hi|hey|salam|bonsoir|labas|kidayr|kidayra|مرحبا|السلام عليكم)(?:[! .؟?]*|.*(?:labas|kidayr|comment|how are|لاباس).*)$/.test(
      q,
    )
  )
    return finish(t.greeting);
  if (
    /^(merci|chokran|choukran|chokran bzaf|thank you|thanks|شكرا)[! .]*$/.test(
      q,
    )
  )
    return finish(t.thanks);
  if (memory.pendingAllergy) {
    handoff = true;
    return finish(t.which);
  }

  const faqAnswer = (faq: Fact) => {
    if (locale !== 'dar' && locale !== 'ary') return faq.answer;
    const hours = normalize(faq.answer).match(
      /(\d{1,2})(?:h|:)(\d{2})?\s*(?:[–—-]|a)\s*(\d{1,2})(?:h|:)(\d{2})?/,
    );
    const demo = /ficti|demo/.test(normalize(faq.answer));
    if (/horair|ouvr|ferm/.test(normalize(faq.question)) && hours) {
      const from = hours[1] + 'h' + (hours[2] ?? '');
      const to = hours[3] + 'h' + (hours[4] ?? '');
      return locale === 'ary'
        ? `على حساب المعلومات اللي عندي، كنحلو من ${from} حتى ${to}.${demo ? ' هادي معلومات ديال الديمو، الريسطو خيالي.' : ''}`
        : `3la 7sab l-ma3loumat li 3ndi, kan7ello men ${from} 7ta ${to}.${demo ? ' Hadchi ma3loumat fictives dyal demo.' : ''}`;
    }
    return (
      (locale === 'ary'
        ? 'هادي المعلومة اللي مؤكدة فالمصدر ديال الريسطو: '
        : 'Hadi l-ma3louma li m2ekkda f source dyal resto: ') + faq.answer
    );
  };
  // FAQ intent aliases allow English/Arabic questions to retrieve French restaurant facts.
  const intents = [
    [
      /horair|ouvr|ouvert|ferm|\b(open|close|opening|closing|time)\b|وقت|تفتح|تغلق|مواعيد/,
      /horair|ouvr|ouvert|ferm|heure|opening|closing/,
    ],
    [/livrai|delivery|deliver|توصيل/, /livrai|delivery/],
    [
      /adresse|address|where|contact|telephone|phone|email|اين|أين|عنوان|هاتف/,
      /adresse|contact|telephone|retrouver|address/,
    ],
    [
      /paiement|payment|cash|carte bancaire|payez|دفع/,
      /paiement|payer|espece|payment/,
    ],
  ];
  const intent = intents.find(([pattern]) => pattern.test(q));
  if (intent) {
    const faq =
      faqs.find((f) => intent[1].test(normalize(f.question))) ??
      faqs.find((f) => intent[1].test(normalize(f.question + ' ' + f.answer)));
    if (faq) {
      sources.push({
        id: faq.id,
        type: 'FAQ',
        title: faq.question,
        content: faq.answer,
        href: `/faqs#${faq.id}`,
      });
      return finish(faqAnswer(faq), 'FAQ');
    }
    handoff = true;
    return finish(t.unknown, 'UNKNOWN');
  }
  const queryWords = q.match(/[\p{L}\p{N}]{3,}/gu) ?? [];
  const meaningful = queryWords.filter(
    (w) =>
      ![
        'plat',
        'plats',
        'quoi',
        'pour',
        'avec',
        'sans',
        'dans',
        'contient',
        'veux',
        'manger',
        'meal',
        'dish',
        'recommend',
        'please',
        'dessert',
        'vegetarien',
        'vegetarian',
      ].includes(w),
  );
  const scored = meals
    .map((m) => ({
      m,
      score: meaningful.reduce(
        (sum, w) =>
          sum +
          (normalize(m.name + ' ' + (m.slug ?? '')).includes(w)
            ? w.length > 7
              ? 4
              : 1
            : 0),
        0,
      ),
    }))
    .sort((a, b) => b.score - a.score);
  const named =
    scored[0]?.score > 0
      ? scored.filter((s) => s.score === scored[0].score).map((s) => s.m)
      : [];
  const unsafe = named.filter((m) => conflicts(m).length);
  let warning = unsafe.length
    ? `${t.blocked} : ${unsafe
        .map((m) => {
          sourceMeal(m);
          return `${m.name} (${conflicts(m).join(', ')})`;
        })
        .join(' ; ')}.\n\n`
    : '';
  if (memory.allergies.some((a) => !groups[a])) {
    handoff = true;
    return finish(
      t.unknownAllergy +
        ' ' +
        memory.allergies.filter((a) => !groups[a]).join(', ') +
        '. ' +
        (locale === 'ary'
          ? 'ما عنديش تفاصيل كافية باش نأكد واش كاين فالوصفات. تأكد مع الفريق.'
          : locale === 'dar'
            ? 'Ma 3ndich tafasil kafiya bach n2ekked wach kayn f les recettes. T2ekked m3a l-equipe.'
            : '') +
        '\n\n' +
        t.safety,
    );
  }
  if (
    /ingredient|contien|composition|what.*in|مكونات/.test(q) &&
    named.length
  ) {
    const details = named
      .slice(0, 3)
      .map((m) => {
        sourceMeal(m);
        return `${line(m)}\n${t.ingredients}: ${m.ingredients.map((i) => i.ingredient.name).join(', ') || '—'}`;
      })
      .join('\n\n');
    return finish(warning + details + (handoff ? '\n\n' + t.safety : ''));
  }
  const sweetSavory =
    /sale|savou?ry|مالح/.test(q) && /sucre|sweet|dessert/.test(q);
  if (sweetSavory) memory.taste = 'sweet-savory';
  const wantsDessert = !sweetSavory && /dessert|sucre|sweet|حلو/.test(q);
  const wantsDrink = /boisson|drink|boire|شرب|مشروب/.test(q);
  const foodIntent =
    restrictionMention ||
    budget ||
    /veget|vegan|plat|mang|repas|faim|conseill|sugge|chois|recomm|eat|meal|hungry|help.*decide|autre|another|instead|accompagn|dessert|sucre|sweet|boisson|drink|boire|tajine|tagine|couscous|طاجين|اكل|أكل|طبق|كسكس|حلو/.test(
      q,
    ) ||
    named.length;
  if (!foodIntent) {
    const faq = faqs
      .map((f) => ({
        f,
        score: meaningful.filter((w) =>
          normalize(f.question + ' ' + f.answer).includes(w),
        ).length,
      }))
      .sort((a, b) => b.score - a.score)[0];
    if (faq?.score >= 2) {
      sources.push({
        id: faq.f.id,
        type: 'FAQ',
        title: faq.f.question,
        content: faq.f.answer,
        href: `/faqs#${faq.f.id}`,
      });
      return finish(faqAnswer(faq.f), 'FAQ');
    }
    handoff = true;
    return finish(t.unknown, 'UNKNOWN');
  }
  let candidates = meals
    .filter(eligible)
    .filter((m) =>
      wantsDessert
        ? dessert(m)
        : wantsDrink
          ? drink(m)
          : !dessert(m) && !drink(m),
    );
  if (/autre|another|instead/.test(q))
    candidates = candidates.filter((m) => !memory.lastIds.includes(m.id));
  candidates.sort(
    (a, b) =>
      (scored.find((s) => s.m.id === b.id)?.score ?? 0) -
        (scored.find((s) => s.m.id === a.id)?.score ?? 0) ||
      Number(entry(a)) - Number(entry(b)),
  );
  if (memory.taste === 'sweet-savory' && !wantsDessert && !wantsDrink)
    candidates = candidates.filter((m) =>
      /pruneau|abricot|miel|raisin|date|datte|sweet|sucre/.test(
        normalize(
          m.name +
            ' ' +
            (m.description ?? '') +
            ' ' +
            m.ingredients.map((i) => i.ingredient.name).join(' '),
        ),
      ),
    );
  // The catalog does not specify serving sizes, so do not imply a plate feeds a group.
  if (/\b(?:[2-9]|[1-9]\d)\s*(?:personnes?|people|persons?|pers\.?|nass)\b/.test(q)) {
    const groupReply = locale === 'dar'
      ? 'L-menu ma kay7eddedch ch7al men personne kaykfi kol plat. Ma n9derch n2ekked lik commande l-jma3a f had budget. T2ekked men taille des portions 9bel ma tkhtar.'
      : locale === 'en'
        ? 'The menu does not specify portion sizes, so I cannot confirm a group order within this budget. Please check the serving sizes before choosing.'
        : locale === 'ary' || locale === 'ar'
          ? 'القائمة لا تحدد حجم الحصص، لذلك لا أستطيع تأكيد وجبة للمجموعة ضمن هذه الميزانية. يرجى التحقق من حجم الحصص قبل الاختيار.'
          : 'La carte ne précise pas la taille des portions. Je ne peux donc pas confirmer un repas pour le groupe dans ce budget. Vérifiez les portions avant de choisir.';
    return finish(warning + groupReply);
  }
  const chosen = candidates.slice(0, 3);
  if (!chosen.length)
    return finish(warning + t.none + (handoff ? '\n\n' + t.safety : ''));
  const reason = [
    memory.diet,
    memory.budget === undefined ? '' : `≤ ${memory.budget} MAD`,
  ]
    .filter(Boolean)
    .join(' · ');
  let answer = `${warning}${handoff ? t.options : t.choice}${reason ? ` (${reason})` : ''} :\n\n${chosen.map((m) => `• ${offer(m, reason)}`).join('\n')}`;
  // Offer only one extra, and keep the combined price within the stated budget.
  const extra =
    !wantsDessert &&
    !wantsDrink &&
    !/non merci|no thanks|pas de dessert|no dessert/.test(q)
      ? meals.find(
          (m) =>
            dessert(m) &&
            eligible(m) &&
            !chosen.some((c) => c.id === m.id) &&
            (memory.budget === undefined ||
              Number(chosen[0].price) + Number(m.price) <= memory.budget),
        )
      : undefined;
  if (extra) answer += `\n\n${t.extra} : ${offer(extra, t.extra)}.`;
  memory.lastIds = chosen.map((m) => m.id);
  answer += '\n\n' + (handoff ? t.safety : t.ask);
  return finish(answer);
}
