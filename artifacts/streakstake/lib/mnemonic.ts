import AsyncStorage from "@react-native-async-storage/async-storage";

const BACKUP_KEY_PREFIX = "@ss_phrase_";
const PHRASE_INDEX_PREFIX = "@ss_pid_";
const METADATA_PREFIX = "@ss_meta_";

const WORDS = [
  "able","about","above","absent","absorb","abstract","access","acid","action","actor",
  "actual","adapt","address","adjust","admit","adult","advance","agent","agree","ahead",
  "air","airport","aisle","alarm","album","alert","alien","align","almost","alone",
  "alpha","already","alter","ancient","anger","angle","angry","animal","apart","apple",
  "april","arena","argue","army","around","arrest","arrive","arrow","arson","art",
  "ask","atom","audit","august","author","avid","aware","awful","baby","badge",
  "balance","bamboo","banana","banner","barely","bargain","battle","beach","beauty","behave",
  "belong","benefit","best","beyond","black","blade","blame","blank","blast","blaze",
  "bleak","blend","bless","blind","blink","bloom","blue","blur","board","boat",
  "body","bonus","book","border","borrow","brave","bread","bridge","bright","bring",
  "broken","bronze","brown","brush","budget","build","burden","burst","calm","camera",
  "carbon","card","cargo","case","cash","catch","cause","cave","cement","chair",
  "chaos","charge","chase","cheap","check","choose","civil","claim","clap","clown",
  "cluster","code","coffee","coin","color","column","combine","common","connect","control",
  "coral","core","cotton","count","court","cover","craft","crash","create","crime",
  "crowd","crumble","crush","cry","culture","curve","cycle","damage","damp","danger",
  "dawn","deal","decay","define","delay","deliver","deny","depth","describe","desert",
  "design","detect","devote","diamond","differ","digital","dismiss","display","divide","dizzy",
  "domain","double","draft","dream","drift","drop","drown","drum","dry","dwarf",
  "echo","edge","eight","elder","emerge","empty","end","engage","engine","enhance",
  "enjoy","enroll","envy","era","estate","ethics","evil","evoke","evolve","exact",
  "example","excess","exile","expand","explain","extra","fable","faith","false","fame",
  "fancy","fantasy","fat","feeble","fence","fern","fetch","fiber","field","figure",
  "filter","find","fire","first","fit","flag","flat","flavor","flip","floor",
  "fly","foam","follow","forge","forward","found","fragile","frame","fresh","frost",
  "gallery","garden","gauge","gaze","ghost","gift","glass","glimpse","glow","good",
  "gorilla","grade","grain","grant","grass","gravity","great","green","grid","group",
  "grow","guard","guide","guitar","harsh","harvest","have","head","hero","hint",
  "hold","honey","hope","horror","human","humble","idle","ignore","image","immune",
  "inch","income","index","inform","input","insect","inside","iron","island","isolate",
  "jealous","jewel","judge","juice","jungle","junior","kick","kind","knee","knife",
  "knock","label","labor","lake","lamp","large","layer","leaf","left","length",
  "level","light","limit","link","liquid","list","load","logic","loyal","lunch",
  "lunch","luxury","magic","manage","maple","market","medal","merge","metal","method",
  "middle","mild","miracle","mimic","minor","mirror","miss","mix","model","moon",
  "moral","motor","move","muscle","mystery","nature","noodle","normal","north","note",
  "nothing","novel","nuclear","number","obscure","ocean","often","onion","open","oppose",
  "orange","order","orbit","organ","orient","other","outer","output","oval","owner",
  "palm","paper","party","patch","pause","pave","peace","people","perfect","permit",
  "phrase","piano","piece","pilot","pipe","pixel","pizza","plan","planet","plunge",
  "polar","pool","portal","potato","powder","prefer","prepare","present","preview","pride",
  "prize","process","produce","profit","promote","proof","protect","pulse","puzzle","quarter",
  "question","quick","race","radar","raise","range","rapid","rate","reach","receive",
  "repair","rescue","result","return","reveal","rice","rich","ridge","ring","riot",
  "rival","river","rocket","roof","rotate","rough","royal","rural","sadness","safe",
  "same","scan","scene","scheme","scout","search","second","sector","select","send",
  "sense","seven","shape","shift","shoot","sight","silent","silver","simple","skill",
  "sleep","slender","slow","smart","solar","solid","solve","source","span","spark",
  "speaker","spend","sphere","split","sponsor","stage","stand","start","state","steak",
  "steep","still","stock","stone","storm","stripe","strong","sugar","super","surface",
  "surge","switch","symbol","talent","target","taste","teach","term","timber","tissue",
  "token","topic","total","trade","trend","trim","trust","truth","tunnel","unfold",
  "unique","unlock","update","urban","useful","vacant","valid","value","vendor","verify",
  "version","video","view","violence","visit","vital","voice","warm","water","wealth",
  "weight","welcome","wheat","where","wild","winter","wisdom","worth","write","zone",
];

function hashAddress(address: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < address.length; i++) {
    h ^= address.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
    h = h >>> 0;
  }
  return h;
}

function lcg(seed: number) {
  let s = seed;
  return () => {
    s = Math.imul(1664525, s) + 1013904223;
    s = s >>> 0;
    return s;
  };
}

export function generatePhrase(address: string): string[] {
  const seed = hashAddress(address);
  const rand = lcg(seed);
  const words: string[] = [];
  const used = new Set<number>();
  while (words.length < 12) {
    const idx = rand() % WORDS.length;
    if (!used.has(idx)) {
      used.add(idx);
      words.push(WORDS[idx]);
    }
  }
  return words;
}

function phraseIndexKey(words: string[]): string {
  return PHRASE_INDEX_PREFIX + words.join("_");
}

function metadataKey(address: string): string {
  return METADATA_PREFIX + address;
}

export async function storeAddressForPhrase(words: string[], address: string): Promise<void> {
  try {
    await AsyncStorage.setItem(phraseIndexKey(words), address);
  } catch {}
}

export async function lookupAddressByPhrase(words: string[]): Promise<string | null> {
  try {
    return await AsyncStorage.getItem(phraseIndexKey(words));
  } catch {
    return null;
  }
}

export async function storeWalletMetadata(address: string, metadata: { username?: string }): Promise<void> {
  try {
    await AsyncStorage.setItem(metadataKey(address), JSON.stringify(metadata));
  } catch {}
}

export async function loadWalletMetadata(address: string): Promise<{ username?: string } | null> {
  try {
    const stored = await AsyncStorage.getItem(metadataKey(address));
    return stored ? (JSON.parse(stored) as { username?: string }) : null;
  } catch {
    return null;
  }
}

export async function getOrCreatePhrase(address: string): Promise<string[]> {
  const key = BACKUP_KEY_PREFIX + address;
  try {
    const stored = await AsyncStorage.getItem(key);
    if (stored) {
      const phrase = JSON.parse(stored) as string[];
      await storeAddressForPhrase(phrase, address);
      return phrase;
    }
  } catch {}
  const phrase = generatePhrase(address);
  try {
    await AsyncStorage.setItem(key, JSON.stringify(phrase));
    await storeAddressForPhrase(phrase, address);
  } catch {}
  return phrase;
}

export async function isPhraseBackedUp(address: string): Promise<boolean> {
  try {
    const val = await AsyncStorage.getItem(`${BACKUP_KEY_PREFIX}confirmed_${address}`);
    return val === "1";
  } catch {
    return false;
  }
}

export async function markPhraseConfirmed(address: string): Promise<void> {
  try {
    await AsyncStorage.setItem(`${BACKUP_KEY_PREFIX}confirmed_${address}`, "1");
  } catch {}
}
