// Rutt, Zhouyi: A Bronze Age Document — words, taken from the pages the user sent.
export const SOURCE = 'Richard Rutt, The Book of Changes (Zhouyi): A Bronze Age Document';

// p.223 "List of hexagram tags" (received order number -> tag, English)
export const TAGS = [null,
 ['QIAN','active'],['KUN','earth'],['ZHUN','massed'],['MENG','dodder'],['XU','waiting'],['SONG','dispute'],
 ['SHI','troops'],['BI','joining'],['XIAOCHU','farming: minor'],['LÜ','stepping'],['TAI','great'],['PI','bad'],
 ['TONGREN','mustering'],['DAYOU','large, there'],['QIAN','rat'],['YU','elephant'],['SUI','pursuit'],['GU','mildew'],
 ['LIN','keening'],['GUAN','observing'],['SHIKE','biting'],['BI','bedight'],['BO','flaying'],['FU','returning'],
 ['WUWANG','unexpected'],['DACHU','farming: major'],['YI','molars'],['DAGUO','passing: major'],['KAN','pit'],['LI','oriole'],
 ['XIAN','chopping'],['HENG','fixing'],['DUN','pig'],['DAZHUANG','big injury'],['JIN','advancing'],['MINGYI','crying pheasant'],
 ['JIAREN','household'],['KUI','espy'],['JIAN','stumbling'],['JIE','unloosing'],['SUN','diminishing'],['YI','enriching'],
 ['JUE','skipping'],['GOU','locking'],['CUI','together'],['SHENG','going up'],['KUN','beset'],['JING','well'],
 ['GE','leather'],['DING','tripod bowl'],['ZHEN','thunder'],['GEN','cleaving'],['JIAN','settling'],['GUIMEI','marriage'],
 ['FENG','thick'],['LÜ','sojourner'],['XUN','food offerings'],['YUE','satisfaction'],['HUAN','gushing'],['JIE','juncture'],
 ['ZHONGFU','trying captives'],['XIAOGUO','passing: minor'],['JIJI','already across'],['WEIJI','not yet across'],
];

// p.222 Table 14: the four slots of every line statement (any may be missing)
export const LINE_SLOTS = ['Oracle', 'Indication', 'PROGNOSTIC', 'Observation'];

// p.133 the four standard prognostics
export const PROGNOSTICS = { ji:'auspicious', li:'dangerous', jiu:'misfortune', xiong:'disastrous' };

// p.207 word chains: Bronze Age sense > ... > Yijing sense (Han onward); count = occurrences in Zhouyi
export const WORD_CHAINS = {
  JIU:  { chain:['HARM','illness','fault','BLAME'], count:100 },
  LI:   { chain:['incisive','FAVOURABLE','profitable','FURTHERING'], count:119 },
  LIN:  { chain:['DISTRESS','regret','shame','HUMILIATION'], count:20 },
  ZHEN: { chain:['determine by AUGURY','resolution','PERSEVERANCE'], count:111 },
  HUI:  { chain:['TROUBLE','misfortune','regret','REMORSE'], count:34 },
  FU:   { chain:['CAPTIVE/booty','submissive','reliable','SINCERE'], count:42 },
  YUAN: { chain:['SUPREME','original','great','very','SUBLIME'], count:27 },
  HENG: { chain:['sacrifice','OFFERING','make offering','get offering received','penetration','SUCCESS'], count:47 },
};
// A word keeps its history; its reading depends on where in the chain the reader stands.
export function readWord(key, stage) { const c = WORD_CHAINS[key].chain; return c[Math.min(Math.max(stage,0), c.length - 1)]; }

// p.405 Great Treatise: two parts, twelve sections each, in rough symmetry
export const GREAT_TREATISE = {
  I:  ['Cosmic analogy','Omens','The statements','Yi and dao','Dao and yin/yang','Yi embraces heaven and earth','Yi is supreme','Line commentaries 1','Wand-counting symbolism','The fourfold dao of Yi','The sages and spirits','Miscellany: Part I topics'],
  II: ['Cosmic analogy',"The sages' inventions",'The figures and statements','The trigrams','Line commentaries 2','The statements','Uses of nine hexagrams','Alternation','Line positions','Yi contains all dao','Caution','Miscellany: Part II topics'],
};

// Rutt, Appendix: The Ten Wings — Wing 9 Xugua (pp.449-453).
// Each entry: what the hexagram IS in the Xugua; the text links each to the next with
// "...is bound to... / cannot go on for ever: therefore NEXT comes next" — a transition rule.
// 1 and 2 are treated unnamed (heaven, earth); 31 (Xian) lost, its meaning in the Part II introduction.
export const XUGUA = [null,
 'heaven','earth','filling up','immaturity','eating and drinking','dispute','the masses','alliance','minor control','stepping carefully',
 'free-flowing','obstruction','gathering men','great possessions','modesty','leisure','follow','rendering service','greatness','seeing',
 'coming together','adornment','decay','return','no loss','major control','nurturing','major surpassing','a pit','attached',
 'husband and wife','perpetual','withdrawal','great strength','moving forward','wounding','family','cunning','trouble','loosing',
 'diminution','enrichment','dispersal','meeting','grouping','rising','suppression','a well','emptying','tripod-bowl',
 'movement','stopping','progress','marriage','greatness','wandering','entering','pleasing','dispersal','trustworthiness',
 'complete loyalty','minor surpassing','already across','not yet across',
];
// The Xugua step: from hexagram n the received order moves to n+1 because n "cannot go on for ever".
export function xuguaStep(n) { return n >= 64 ? null : { from: n, to: n + 1, because: `${XUGUA[n]} cannot go on for ever`, becomes: XUGUA[n + 1] }; }

// Wing 10 Zagua (pp.453-456): 28 pairs + 8 jumbled tags at the end. Order as written.
export const ZAGUA = [
 [1,'is firm'],[2,'can be displaced'],[8,'is happy'],[7,'is long-faced'],[19,'give'],[20,'trace'],[3,'comes into view, without losing its place'],[4,'is muddled, but grows in grace'],
 [51,'is to rise'],[52,'to restrain'],[41,'start to wax and wane'],[42,'start to wax and wane'],[26,'is timely'],[25,'threatens doom'],[45,'makes groupings'],[46,'does not come'],
 [15,'takes itself lightly'],[16,'lazes at home'],[21,'will chew'],[22,'has no hue'],[58,'can be seen'],[57,'stays out of view'],[17,'has no causes'],[18,'tells what to do'],
 [23,'implies decay'],[24,'the homeward way'],[35,'is the daylight'],[36,'suffers bale'],[48,'keeps on going'],[47,'will meet and hail'],[31,'is gone quickly'],[32,'will never fail'],
 [59,'will disperse'],[60,'will reverse'],[40,'uncoils'],[39,'embroils'],[38,'looks outward'],[37,'stays indoors'],[12,'follow opposite laws'],[11,'follow opposite laws'],
 [34,'halts'],[33,'withdraws'],[14,'is the masses'],[13,"one's own few"],[49,'leaves the past'],[50,'takes to the new'],[62,'passes on'],[61,'remains true'],
 [55,'is much hindered'],[56,'wants for kindred'],[30,'goes up'],[29,'goes down'],[9,'has no backing'],[10,'no place of its own'],[5,'cannot progress'],[6,'receives no caress'],
 [28,'runs to excess'],[44,'is encounter — when soft meets firm'],[53,'is a bride who waits for her groom'],[27,'nurtures the right'],[63,'will sit tight'],[54,'is the way that a woman life flowers'],[64,'is the draining of masculine powers'],[43,'involves displacement — soft by firm displaced'],
];
export const ZAGUA_ORDER = ZAGUA.map(z => z[0]);
