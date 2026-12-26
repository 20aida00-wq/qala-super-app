/**
 * Automatic Russian -> Kazakh translator for QALA Super App.
 * Combines:
 * 1. Exact culinary, retail, category, modifier, and unit dictionary (instant, offline-safe).
 * 2. Live Google Translate (ru -> kk) with short timeout and in-memory LRU cache.
 * 3. Phrase/word dictionary fallback if offline or external API is unreachable.
 */

const EXACT_PHRASES: Record<string, string> = {
  // Sections
  'новинки': 'Жаңалықтар',
  'популярное': 'Танымал',
  'хиты': 'Хит тағамдар',
  'хиты продаж': 'Сатылым хиттері',
  'пицца': 'Пицца',
  'бургеры': 'Бургерлер',
  'донер': 'Дөнер',
  'шаурма': 'Шаурма',
  'суши': 'Суши',
  'роллы': 'Роллдар',
  'сеты': 'Сеттер',
  'закуски': 'Тіскебасарлар',
  'салаты': 'Салаттар',
  'супы': 'Сорпалар',
  'горячие блюда': 'Ыстық тағамдар',
  'вторые блюда': 'Екінші тағамдар',
  'гарниры': 'Гарнирлер',
  'выпечка': 'Пісірілген тағамдар',
  'десерты': 'Десерттер',
  'напитки': 'Сусындар',
  'холодные напитки': 'Салқын сусындар',
  'горячие напитки': 'Ыстық сусындар',
  'кофе': 'Кофе',
  'чай': 'Шай',
  'соусы': 'Тұздықтар',
  'комбо': 'Комбо',
  'завтраки': 'Таңғы ас',
  'детское меню': 'Балалар мәзірі',
  'цветы': 'Гүлдер',
  'букеты': 'Гүл шоқтары',
  'подарки': 'Сыйлықтар',
  'продукты': 'Азық-түлік',
  'молочные продукты': 'Сүт өнімдері',
  'хлеб и выпечка': 'Нан және тоқаштар',
  'овощи и фрукты': 'Көкөністер мен жемістер',
  'мясо и птица': 'Ет және құс еті',
  'лекарства': 'Дәрі-дәрмек',
  'витамины': 'Дәрумендер',
  'гигиена': 'Гигиена',
  'зоотовары': 'Зоотауарлар',
  // Common descriptions & defaults
  'новое блюдо': 'Жаңа тағам',
  'фирменный рецепт заведения': 'Мекеменің фирмалық рецепті',
  'свежие ингредиенты': 'Балғын ингредиенттер',
  'классический рецепт': 'Классикалық рецепт',
  'размер': 'Өлшемі',
  'тесто': 'Қамыры',
  'добавки': 'Қоспалар',
  'соус на выбор': 'Таңдау бойынша тұздық',
  'традиционное': 'Дәстүрлі',
  'тонкое': 'Жұқа',
  'маленькая': 'Кішкентай',
  'средняя': 'Орташа',
  'большая': 'Үлкен',
  'острый': 'Ащы',
  'нежный': 'Жұмсақ',
  'без лука': 'Пиязсыз',
  'дополнительный сыр': 'Қосымша ірімшік',
};

const WORD_DICTIONARY: Record<string, string> = {
  'пицца': 'пицца',
  'бургер': 'бургер',
  'чизбургер': 'чизбургер',
  'донер': 'дөнер',
  'шаурма': 'шаурма',
  'курица': 'тауық еті',
  'куриный': 'тауық',
  'куриная': 'тауық',
  'куриное': 'тауық',
  'говядина': 'сиыр еті',
  'говяжий': 'сиыр етінен',
  'говяжья': 'сиыр етінен',
  'баранина': 'қой еті',
  'индейка': 'күркетауық',
  'рыба': 'балық',
  'лосось': 'албырт',
  'креветки': 'асшаян',
  'сыр': 'ірімшік',
  'сырный': 'ірімшікті',
  'сырная': 'ірімшікті',
  'моцарелла': 'моцарелла',
  'чеддер': 'чеддер',
  'соус': 'тұздық',
  'чесночный': 'сарымсақты',
  'томатный': 'қызанақты',
  'острый': 'ащы',
  'острая': 'ащы',
  'овощи': 'көкөністер',
  'помидоры': 'қызанақ',
  'томаты': 'қызанақ',
  'огурцы': 'қияр',
  'лук': 'пияз',
  'грибы': 'саңырауқұлақ',
  'шампиньоны': 'қозықұйрық',
  'картофель': 'картоп',
  'фри': 'фри',
  'рис': 'күріш',
  'лапша': 'кеспе',
  'салат': 'салат',
  'суп': 'сорпа',
  'бульон': 'сорпа',
  'хлеб': 'нан',
  'булочка': 'тоқаш',
  'лаваш': 'лаваш',
  'лепешка': 'шелпек',
  'лепёшка': 'шелпек',
  'чай': 'шай',
  'кофе': 'кофе',
  'лимонад': 'лимонад',
  'сок': 'шырын',
  'вода': 'су',
  'молоко': 'сүт',
  'сливки': 'кілегей',
  'шоколад': 'шоколад',
  'клубника': 'құлпынай',
  'банан': 'банан',
  'яблоко': 'алма',
  'лимон': 'лимон',
  'мята': 'жалбыз',
  'мед': 'бал',
  'мёд': 'бал',
  'орехи': 'жаңғақ',
  'букет': 'гүл шоғы',
  'розы': 'раушан гүлдері',
  'роза': 'раушан',
  'тюльпаны': 'қызғалдақтар',
  'цветы': 'гүлдер',
  'свежий': 'балғын',
  'свежая': 'балғын',
  'свежие': 'балғын',
  'горячий': 'ыстық',
  'горячая': 'ыстық',
  'холодный': 'салқын',
  'холодная': 'салқын',
  'домашний': 'үй',
  'домашняя': 'үй',
  'фирменный': 'фирмалық',
  'фирменная': 'фирмалық',
  'классический': 'классикалық',
  'классическая': 'классикалық',
  'двойной': 'қос',
  'двойная': 'қос',
  'большой': 'үлкен',
  'большая': 'үлкен',
  'маленький': 'кішкентай',
  'маленькая': 'кішкентай',
  'средний': 'орташа',
  'средняя': 'орташа',
  'и': 'және',
  'с': 'пен',
  'со': 'пен',
  'без': 'онсыз',
  'в': 'ішінде',
  'на': 'үстінде',
  'от': 'бастап',
  'до': 'дейін',
  'шт': 'дана',
  'шт.': 'дана',
  'порция': 'порция',
  'набор': 'жиынтық',
  'комбо': 'комбо',
  'акция': 'науқан',
  'скидка': 'жеңілдік',
  'доставка': 'жеткізу',
  'самовывоз': 'өзі алып кету',
};

const translationCache = new Map<string, string>();

/** Kazakh-specific Cyrillic characters that indicate text is already in Kazakh */
const KAZAKH_SPECIFIC_RE = /[әғқңөұүһіӘҒҚҢӨҰҮҺІ]/;

export function hasKazakhLetters(text: string): boolean {
  return KAZAKH_SPECIFIC_RE.test(text);
}

/**
 * Synchronous, offline-safe Russian -> Kazakh dictionary + unit translator.
 */
export function translateRuToKzSync(raw: string): string {
  const text = String(raw || '').trim();
  if (!text) return '';
  if (hasKazakhLetters(text)) return text;

  const lower = text.toLowerCase();
  if (EXACT_PHRASES[lower]) {
    return EXACT_PHRASES[lower];
  }

  // Unit replacements (e.g., "5 шт" -> "5 дана")
  let result = text.replace(/(\d+)\s*шт\.?/gi, '$1 дана');

  // Word-by-word replacement preserving punctuation and capitalization of the first word
  result = result.replace(/[А-Яа-яЁё]+/g, (word, offset: number) => {
    const mapped = WORD_DICTIONARY[word.toLowerCase()];
    if (!mapped) return word;
    if (offset === 0 && word[0] === word[0].toUpperCase()) {
      return mapped.charAt(0).toUpperCase() + mapped.slice(1);
    }
    return mapped;
  });

  return result;
}

/**
 * Async Russian -> Kazakh auto-translator.
 * 1. Returns immediately if already Kazakh or in exact dictionary / cache.
 * 2. Calls Google Translate public endpoint (ru -> kk) with a 2.5s timeout.
 * 3. Falls back cleanly to dictionary/unit translation if offline.
 */
export async function translateRuToKz(raw: string): Promise<string> {
  const text = String(raw || '').trim();
  if (!text) return '';
  if (hasKazakhLetters(text)) return text;

  const lower = text.toLowerCase();
  if (EXACT_PHRASES[lower]) return EXACT_PHRASES[lower];

  const cached = translationCache.get(text);
  if (cached) return cached;

  // If text has no Cyrillic letters at all (e.g. "Coca-Cola 0.5 L" or "300 g"), apply unit rules and return
  if (!/[А-Яа-яЁё]/.test(text)) {
    return translateRuToKzSync(text);
  }

  try {
    const url = `https://translate.googleapis.com/translate_a/single?client=gtx&sl=ru&tl=kk&dt=t&q=${encodeURIComponent(text)}`;
    const res = await fetch(url, {
      method: 'GET',
      signal: AbortSignal.timeout(2500),
      headers: { 'Accept': 'application/json' },
    });
    if (res.ok) {
      const data = (await res.json()) as unknown;
      if (Array.isArray(data) && Array.isArray(data[0])) {
        const translated = (data[0] as Array<[string, ...unknown[]]>)
          .map((seg) => (Array.isArray(seg) && typeof seg[0] === 'string' ? seg[0] : ''))
          .join('')
          .trim();
        if (translated) {
          translationCache.set(text, translated);
          return translated;
        }
      }
    }
  } catch {
    // Fallback to offline dictionary translation below
  }

  const fallback = translateRuToKzSync(text);
  translationCache.set(text, fallback);
  return fallback;
}
