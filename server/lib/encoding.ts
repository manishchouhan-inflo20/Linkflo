import type { GlyphRecord } from "@shared/schema";

// Unicode range detection for script identification
const SCRIPT_RANGES: Record<string, [number, number][]> = {
  latin: [[0x0041, 0x007A], [0x00C0, 0x00FF], [0x0100, 0x017F]],
  han: [[0x4E00, 0x9FFF], [0x3400, 0x4DBF]], // CJK Unified Ideographs
  arabic: [[0x0600, 0x06FF], [0x0750, 0x077F]],
  devanagari: [[0x0900, 0x097F]],
  hebrew: [[0x0590, 0x05FF]],
  hiragana: [[0x3040, 0x309F]],
  katakana: [[0x30A0, 0x30FF]],
  hangul: [[0xAC00, 0xD7AF], [0x1100, 0x11FF]],
  cyrillic: [[0x0400, 0x04FF]],
  thai: [[0x0E00, 0x0E7F]],
  emoji: [[0x1F300, 0x1F9FF], [0x2600, 0x26FF]],
};

// Detect the script of a given text
export function detectScript(text: string): string {
  const charCounts: Record<string, number> = {};
  
  for (const char of text) {
    const codePoint = char.codePointAt(0) || 0;
    
    for (const [script, ranges] of Object.entries(SCRIPT_RANGES)) {
      for (const [start, end] of ranges) {
        if (codePoint >= start && codePoint <= end) {
          charCounts[script] = (charCounts[script] || 0) + 1;
          break;
        }
      }
    }
  }

  // Return the script with the most characters
  let maxScript = "latin";
  let maxCount = 0;
  
  for (const [script, count] of Object.entries(charCounts)) {
    if (count > maxCount) {
      maxCount = count;
      maxScript = script;
    }
  }
  
  return maxScript;
}

// Check if script is RTL
export function isRTL(script: string): boolean {
  return ["arabic", "hebrew"].includes(script);
}

// Generate a unique short code
export function generateShortCode(): string {
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghjkmnpqrstuvwxyz23456789";
  let code = "";
  for (let i = 0; i < 8; i++) {
    code += chars.charAt(Math.floor(Math.random() * chars.length));
  }
  return code;
}

// Encode URL to glyph sequence using provided symbols
export function encodeUrlToGlyphs(url: string, symbols: string[], glyphCount: number): string[] {
  // Hash the URL to create a deterministic sequence
  let hash = 0;
  for (let i = 0; i < url.length; i++) {
    const char = url.charCodeAt(i);
    hash = ((hash << 5) - hash) + char;
    hash = hash & hash; // Convert to 32bit integer
  }
  
  // Use the hash to select glyphs
  const glyphs: string[] = [];
  const symbolCount = symbols.length;
  
  for (let i = 0; i < glyphCount; i++) {
    // Create variation for each position
    const variation = (hash + i * 31) % symbolCount;
    const index = Math.abs(variation);
    glyphs.push(symbols[index]);
  }
  
  return glyphs;
}

// Calculate similarity between two glyph sequences
function calculateSimilarity(glyphs1: string[], glyphs2: string[]): number {
  if (glyphs1.length !== glyphs2.length) {
    return 0;
  }
  
  let matches = 0;
  for (let i = 0; i < glyphs1.length; i++) {
    if (glyphs1[i] === glyphs2[i]) {
      matches++;
    }
  }
  
  return matches / glyphs1.length;
}

// Find matching glyph record using fuzzy matching
export function findGlyphMatch(inputGlyphs: string[], records: GlyphRecord[]): GlyphRecord | null {
  let bestMatch: GlyphRecord | null = null;
  let bestScore = 0;
  
  for (const record of records) {
    const similarity = calculateSimilarity(inputGlyphs, record.glyphSequence);
    
    // Require at least 80% match for fuzzy matching
    if (similarity >= 0.8 && similarity > bestScore) {
      bestScore = similarity;
      bestMatch = record;
    }
  }
  
  return bestMatch;
}

// Get appropriate font family for script
export function getFontForScript(script: string): string {
  const fontMap: Record<string, string> = {
    latin: "Inter, sans-serif",
    han: "Noto Sans SC, sans-serif",
    arabic: "Noto Naskh Arabic, serif",
    devanagari: "Noto Sans Devanagari, sans-serif",
    hebrew: "Noto Sans Hebrew, sans-serif",
    hiragana: "Noto Sans JP, sans-serif",
    katakana: "Noto Sans JP, sans-serif",
    hangul: "Noto Sans KR, sans-serif",
    cyrillic: "Noto Sans, sans-serif",
    thai: "Noto Sans Thai, sans-serif",
    emoji: "Noto Color Emoji, sans-serif",
  };
  
  return fontMap[script] || "Inter, sans-serif";
}

// Default symbol sets for different scripts
export const DEFAULT_SYMBOL_SETS = {
  english: {
    name: "English Words",
    script: "latin",
    symbols: [
      "sun", "moon", "star", "sky", "rain", "snow", "wind", "cloud",
      "tree", "leaf", "rose", "lily", "bird", "fish", "bear", "wolf",
      "fire", "ice", "stone", "sand", "wave", "hill", "lake", "river",
      "love", "hope", "joy", "peace", "dream", "wish", "song", "dance",
      "red", "blue", "gold", "green", "white", "black", "pink", "gray",
      "one", "two", "three", "four", "five", "six", "seven", "eight",
      "day", "night", "dawn", "dusk", "noon", "hour", "time", "year",
      "heart", "mind", "soul", "life", "path", "door", "key", "light",
      "king", "queen", "knight", "sage", "hero", "angel", "spirit", "flame",
      "north", "south", "east", "west", "up", "down", "near", "far",
      "swift", "calm", "wild", "pure", "brave", "wise", "kind", "true",
      "spring", "summer", "autumn", "winter", "storm", "thunder", "rainbow", "frost",
      "apple", "grape", "peach", "plum", "orange", "lemon", "cherry", "melon",
      "hawk", "eagle", "owl", "swan", "crane", "dove", "raven", "phoenix",
      "ocean", "forest", "mountain", "valley", "island", "desert", "meadow", "garden",
      "silver", "bronze", "copper", "iron", "crystal", "pearl", "ruby", "jade"
    ],
  },
  chinese: {
    name: "Chinese Characters",
    script: "han",
    symbols: [
      "日", "月", "星", "天", "雨", "雪", "风", "云",
      "山", "水", "火", "土", "木", "金", "石", "玉",
      "龙", "凤", "虎", "鹤", "鱼", "鸟", "马", "牛",
      "花", "草", "竹", "松", "梅", "兰", "菊", "荷",
      "春", "夏", "秋", "冬", "晨", "暮", "明", "暗",
      "爱", "心", "梦", "福", "喜", "乐", "和", "平",
      "红", "蓝", "绿", "白", "黑", "金", "银", "紫",
      "一", "二", "三", "四", "五", "六", "七", "八",
      "东", "西", "南", "北", "上", "下", "左", "右",
      "大", "小", "高", "低", "长", "短", "深", "浅",
      "新", "古", "真", "善", "美", "圣", "神", "仙",
      "风", "雷", "电", "霜", "露", "霞", "虹", "雾",
      "江", "河", "湖", "海", "溪", "泉", "潭", "瀑",
      "光", "影", "声", "色", "香", "味", "触", "法",
      "诗", "书", "画", "琴", "棋", "茶", "酒", "剑",
      "静", "动", "刚", "柔", "智", "勇", "仁", "义"
    ],
  },
  arabic: {
    name: "Arabic Words",
    script: "arabic",
    symbols: [
      "شمس", "قمر", "نجم", "سماء", "مطر", "ثلج", "ريح", "سحاب",
      "جبل", "نهر", "بحر", "صحراء", "واحة", "نخلة", "زهرة", "وردة",
      "حب", "سلام", "أمل", "حلم", "فرح", "نور", "قلب", "روح",
      "ذهب", "فضة", "لؤلؤة", "ياقوت", "زمرد", "عنبر", "مسك", "عود",
      "أسد", "نسر", "حصان", "جمل", "غزال", "فهد", "صقر", "حمامة",
      "ربيع", "صيف", "خريف", "شتاء", "فجر", "غروب", "ليل", "نهار",
      "كتاب", "قلم", "حكمة", "علم", "فن", "شعر", "موسيقى", "رقص"
    ],
  },
  emoji: {
    name: "Emoji",
    script: "emoji",
    symbols: [
      "🌟", "🌙", "☀️", "🌈", "🌊", "🔥", "❄️", "⚡",
      "🌸", "🌺", "🌻", "🌹", "🌷", "🍀", "🌴", "🌲",
      "🦋", "🐦", "🦅", "🦉", "🐬", "🦁", "🐯", "🦊",
      "💎", "👑", "⭐", "🎭", "🎪", "🎨", "🎵", "🎶",
      "❤️", "💙", "💚", "💛", "💜", "🖤", "🤍", "💗",
      "🏔️", "🌋", "🏝️", "🏜️", "🌅", "🌄", "🌇", "🌃",
      "🚀", "✨", "💫", "🌀", "🎯", "🔮", "🗝️", "🎁",
      "🦄", "🐉", "🔱", "⚜️", "🏵️", "🎋", "🎍", "🎎",
      "🌍", "🌎", "🌏", "🪐", "🌌", "☄️", "🌠", "🌑",
      "🍎", "🍊", "🍋", "🍇", "🍓", "🍒", "🍑", "🥝",
      "🦚", "🦩", "🦢", "🐢", "🐙", "🦑", "🦞", "🦀",
      "🎪", "🎡", "🎢", "🎠", "⛲", "🏰", "🗼", "🗽",
      "🧿", "🪬", "🔔", "🎐", "🪷", "🪻", "🌾", "🍃",
      "⚔️", "🛡️", "🏹", "🗡️", "⚱️", "🏺", "📜", "🪶",
      "🧭", "🗺️", "⛵", "🚢", "⚓", "🎣", "🪸", "🐚",
      "🌺", "🌼", "💐", "🪻", "🌿", "🍂", "🍁", "🌰"
    ],
  },
  musicalNotes: {
    name: "Musical Notes",
    script: "symbols",
    symbols: [
      "♩", "♪", "♫", "♬", "𝄞", "𝄢", "𝄡", "𝅗𝅥",
      "𝅘𝅥", "𝅘𝅥𝅮", "𝅘𝅥𝅯", "𝅘𝅥𝅰", "𝄀", "𝄁", "𝄂", "𝄃",
      "𝄆", "𝄇", "𝄈", "𝄉", "𝄊", "𝄋", "𝄌", "𝄍",
      "♭", "♮", "♯", "𝄪", "𝄫", "𝄐", "𝄑", "𝄒",
      "🎵", "🎶", "🎼", "🎹", "🎸", "🎺", "🎷", "🎻",
      "🥁", "🪘", "🎤", "🎧", "🪗", "🪕", "🎚️", "🎛️"
    ],
  },
  playingCards: {
    name: "Playing Cards",
    script: "symbols",
    symbols: [
      "♠", "♥", "♦", "♣", "♤", "♡", "♢", "♧",
      "🂡", "🂢", "🂣", "🂤", "🂥", "🂦", "🂧", "🂨",
      "🂩", "🂪", "🂫", "🂭", "🂮", "🂱", "🂲", "🂳",
      "🂴", "🂵", "🂶", "🂷", "🂸", "🂹", "🂺", "🂻",
      "🂼", "🂽", "🂾", "🃁", "🃂", "🃃", "🃄", "🃅",
      "🃆", "🃇", "🃈", "🃉", "🃊", "🃋", "🃍", "🃎",
      "🃑", "🃒", "🃓", "🃔", "🃕", "🃖", "🃗", "🃘",
      "🃙", "🃚", "🃛", "🃝", "🃞", "🃏", "🎴", "🀄"
    ],
  },
  astrological: {
    name: "Astrological",
    script: "symbols",
    symbols: [
      "♈", "♉", "♊", "♋", "♌", "♍", "♎", "♏",
      "♐", "♑", "♒", "♓", "☉", "☽", "☿", "♀",
      "♂", "♃", "♄", "♅", "♆", "♇", "⚳", "⚴",
      "⚵", "⚶", "⚷", "⚸", "☊", "☋", "☌", "☍",
      "△", "□", "☆", "✶", "✡", "⛤", "⛧", "☽",
      "☾", "☿", "⊕", "⊗", "⊙", "⊛", "⊜", "⊝",
      "🌑", "🌒", "🌓", "🌔", "🌕", "🌖", "🌗", "🌘",
      "✧", "✦", "★", "☀", "🪐", "💫", "✨", "🌟"
    ],
  },
  shapes: {
    name: "Shapes",
    script: "symbols",
    symbols: [
      "●", "○", "◉", "◎", "◐", "◑", "◒", "◓",
      "■", "□", "▢", "▣", "▤", "▥", "▦", "▧",
      "▨", "▩", "▪", "▫", "▬", "▭", "▮", "▯",
      "▲", "△", "▴", "▵", "▶", "▷", "▸", "▹",
      "▼", "▽", "▾", "▿", "◀", "◁", "◂", "◃",
      "◆", "◇", "◈", "◊", "○", "◌", "◍", "◎",
      "◐", "◑", "◒", "◓", "◔", "◕", "◖", "◗",
      "◘", "◙", "◚", "◛", "◜", "◝", "◞", "◟"
    ],
  },
  arrows: {
    name: "Arrows",
    script: "symbols",
    symbols: [
      "→", "←", "↑", "↓", "↔", "↕", "↖", "↗",
      "↘", "↙", "↚", "↛", "↜", "↝", "↞", "↟",
      "↠", "↡", "↢", "↣", "↤", "↥", "↦", "↧",
      "↨", "↩", "↪", "↫", "↬", "↭", "↮", "↯",
      "↰", "↱", "↲", "↳", "↴", "↵", "↶", "↷",
      "⇒", "⇐", "⇑", "⇓", "⇔", "⇕", "⇖", "⇗",
      "⇘", "⇙", "⇚", "⇛", "⇜", "⇝", "⇞", "⇟",
      "➔", "➜", "➝", "➞", "➟", "➠", "➡", "➢"
    ],
  },
  xbox: {
    name: "Xbox Controller",
    script: "gaming",
    symbols: [
      "Ⓐ", "Ⓑ", "Ⓧ", "Ⓨ", "LB", "RB", "LT", "RT",
      "LS", "RS", "L3", "R3", "D↑", "D↓", "D←", "D→",
      "☰", "⧉", "⊕", "⌂", "A↑", "A↓", "A←", "A→",
      "B↑", "B↓", "B←", "B→", "X↑", "X↓", "X←", "X→",
      "Y↑", "Y↓", "Y←", "Y→", "LS↑", "LS↓", "LS←", "LS→",
      "RS↑", "RS↓", "RS←", "RS→", "LB+A", "LB+B", "LB+X", "LB+Y",
      "RB+A", "RB+B", "RB+X", "RB+Y", "LT+A", "LT+B", "LT+X", "LT+Y",
      "RT+A", "RT+B", "RT+X", "RT+Y", "A+B", "X+Y", "A+X", "B+Y"
    ],
  },
  playstation: {
    name: "PlayStation Controller",
    script: "gaming",
    symbols: [
      "✕", "○", "□", "△", "L1", "R1", "L2", "R2",
      "L3", "R3", "LS", "RS", "↑", "↓", "←", "→",
      "⌥", "☰", "◎", "⎵", "✕↑", "✕↓", "✕←", "✕→",
      "○↑", "○↓", "○←", "○→", "□↑", "□↓", "□←", "□→",
      "△↑", "△↓", "△←", "△→", "LS↑", "LS↓", "LS←", "LS→",
      "RS↑", "RS↓", "RS←", "RS→", "L1+✕", "L1+○", "L1+□", "L1+△",
      "R1+✕", "R1+○", "R1+□", "R1+△", "L2+✕", "L2+○", "L2+□", "L2+△",
      "R2+✕", "R2+○", "R2+□", "R2+△", "✕+○", "□+△", "✕+□", "○+△"
    ],
  },
};
