'use strict';
/* D Password Generator — crypto-random passwords.
   Randomness comes ONLY from crypto.getRandomValues (never the
   insecure built-in random function),
   with rejection sampling so every character is equally likely.
   The byte source is injectable purely so tests can script it. */
(function (root, factory) {
  const api = factory();
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  root.DPassword = api;
})(typeof self !== 'undefined' ? self : globalThis, function () {
  const SETS = {
    lower: 'abcdefghijklmnopqrstuvwxyz',
    upper: 'ABCDEFGHIJKLMNOPQRSTUVWXYZ',
    digits: '0123456789',
    symbols: '!@#$%^&*()-_=+[]{}<>?'
  };
  function defaultBytes(count) {
    const c = (typeof crypto !== 'undefined' && crypto.getRandomValues) ? crypto
      : (typeof require === 'function' ? require('crypto').webcrypto : null);
    if (!c || !c.getRandomValues) throw new Error('No secure random source available in this browser.');
    const out = new Uint8Array(count);
    c.getRandomValues(out);
    return out;
  }
  function makeIndexSampler(nextByte) {
    // Returns a function giving unbiased indexes in [0, n).
    return function sample(n) {
      if (n < 1 || n > 256) throw new Error('Bad sample size.');
      const limit = 256 - (256 % n);
      let b;
      do { b = nextByte(); } while (b >= limit);
      return b % n;
    };
  }
  function effSet(k, opts) { return opts && opts.excludeAmbiguous ? SETS[k].replace(/[Il1Oo0]/g, '') : SETS[k]; }
  function generate(opts, byteSource) {
    opts = opts || {};
    const length = Math.floor(+opts.length || 0);
    if (length < 4 || length > 128) throw new Error('Length must be between 4 and 128.');
    const chosen = Object.keys(SETS).filter(k => opts[k]);
    if (!chosen.length) throw new Error('Pick at least one character type.');
    const minDigits = Math.max(0, Math.floor(+opts.minDigits || 0));
    const minSymbols = Math.max(0, Math.floor(+opts.minSymbols || 0));
    if (minDigits > 0 && !opts.digits) throw new Error('Minimum numbers needs Numbers turned on.');
    if (minSymbols > 0 && !opts.symbols) throw new Error('Minimum symbols needs Symbols turned on.');
    const effSets = {};
    chosen.forEach(k => { effSets[k] = effSet(k, opts); });
    const required = chosen.length + Math.max(0, minDigits - (opts.digits ? 1 : 0)) + Math.max(0, minSymbols - (opts.symbols ? 1 : 0));
    if (length < required) throw new Error('Length is too short for the minimums you picked.');
    let pos = 0;
    const src = byteSource || defaultBytes(4096);
    const nextByte = () => {
      if (pos >= src.length) throw new Error('Random source exhausted.');
      return src[pos++];
    };
    const sample = makeIndexSampler(nextByte);
    const pool = chosen.map(k => effSets[k]).join('');
    const chars = [];
    // Guarantee at least one character from each picked type.
    for (const k of chosen) chars.push(effSets[k][sample(effSets[k].length)]);
    // Top up to any minimum counts the user asked for (Bitwarden-style).
    for (let i = 1; i < minDigits; i++) chars.push(effSets.digits[sample(effSets.digits.length)]);
    for (let i = 1; i < minSymbols; i++) chars.push(effSets.symbols[sample(effSets.symbols.length)]);
    while (chars.length < length) chars.push(pool[sample(pool.length)]);
    // Fisher-Yates shuffle so the guaranteed characters aren't at the front.
    for (let i = chars.length - 1; i > 0; i--) {
      const j = sample(i + 1);
      const tmp = chars[i]; chars[i] = chars[j]; chars[j] = tmp;
    }
    return chars.join('');
  }
  const WORDS = ['Apollo','abode','actor','acute','admiral','advice','aero','affair','agent','agile','agree','alarm','album','alert','algae','alien','align','alike','alive','alley','allow','almond','almost','alpha','altar','alter','amber','amble','amend','ample','anchor','angel','angle','angry','animal','ankle','answer','antique','anvil','apex','apple','april','apron','aqua','arch','ardent','area','arena','argon','arise','armor','aroma','array','arrow','arson','artful','ascend','ash','ask','asleep','aspect','assault','asset','assign','assist','assume','assure','asthma','athlete','atlas','atom','attach','attack','attic','audio','audit','august','aunt','author','auto','autumn','avail','avert','avid','avoid','awake','award','aware','awful','axis','bacon','badge','bagel','bail','bait','baker','balance','bale','balk','ball','bamboo','banana','bandage','banjo','bank','banner','barber','bare','bargain','bark','barley','barn','barrel','base','basic','basil','basin','basis','basket','bass','bath','battle','bay','beach','beacon','bead','beak','beam','bean','bear','beard','beast','beat','beauty','beaver','become','bed','bee','beef','beer','beetle','before','beg','behave','behind','beige','being','bell','belly','belong','below','belt','bench','bend','benefit','bent','berry','beside','best','bet','better','beyond','bible','bid','big','bike','bill','billion','bind','birch','bird','birth','bit','bite','bitter','black','blade','blame','blank','blast','blaze','bleed','blend','bless','blind','blink','block','blood','bloom','blow','blue','bluff','blur','blush','board','boat','bob','body','boil','bold','bolt','bomb','bond','bone','bonus','book','boost','boot','border','bore','born','borrow','boss','both','bottle','bottom','bounce','bound','bowl','box','brain','branch','brand','brass','brave','bread','break','breath','breeze','brick','bride','bridge','brief','bright','bring','brisk','broad','broke','bronze','brook','broom','brother','brow','brown','brush','bubble','bucket','buddy','budget','buffalo','bug','build','bulb','bulk','bull','bullet','bump','bunch','burden','burn','burst','bus','bush','busy','butter','button','buy','buyer','buzz','cabin','cable','cactus','cage','cake','calm','camel','camp','canal','cancel','cancer','candle','candy','cane','canoe','canvas','canyon','cap','cape','capital','captain','car','card','care','career','careful','carpet','carry','cart','case','cash','cask','cast','castle','casual','cat','catch','cattle','cause','cave','cease','cedar','ceiling','cell','cent','central','century','cereal','certain','chain','chair','chalk','champ','chance','change','chant','chaos','chapter','charge','charm','chart','chase','cheap','check','cheek','cheer','cheese','chef','cherry','chest','chicken','chief','child','chill','chip','choice','choir','choose','chop','church','cider','circle','cite','city','civil','claim','class','claw','clay','clean','clear','clerk','clever','click','cliff','climb','clinic','clock','close','cloth','cloud','club','clue','coach','coal','coast','coat','code','coffee','coil','coin','cold','collar','collect','color','column','comb','come','comedy','comet','comfort','comic','command','comment','common','compact','company','compare','compete','complex','compose','compound','compute','computer','concern','concert','conclude','condition','conduct','cone','confess','confide','confirm','conflict','confuse','congress','connect','consent','consist','constant','contact','contain','content','contest','context','control','convert','cook','cool','cope','copper','copy','coral','cord','core','cork','corn','corner','correct','cost','cottage','cotton','couch','could','count','county','couple','course','court','cousin','cover','cow','coyote','crack','craft','cram','crane','crash','crate','crawl','crazy','cream','credit','creek','crew','crib','crime','crisp','critic','crop','cross','crowd','crucial','cruel','cruise','crumb','crush','cry','culture','cup','cure','curious','current','curtain','curve','cushion','custom','cute','cycle','dad','daily','dairy','damage','damp','dance','danger','dare','dark','data','date','dawn','day','dead','deal','dear','death','debate','debt','decade','decide','deck','declare','decline','decorate','decrease','deep','deer','defeat','defect','defend','define','degree','delay','deliver','demand','demo','denim','dense','dental','deny','depart','depend','deposit','depth','deputy','derive','describe','desert','design','desk','despite','detail','detect','develop','device','devil','diagram','dial','diamond','diary','dice','die','diet','differ','digest','digital','dime','dine','dinner','direct','dirt','dirty','disc','disco','discover','discuss','disease','dish','dismiss','display','distance','ditch','dive','divide','doctor','document','dog','doll','dolphin','domain','donate','done','donor','door','dose','dot','double','doubt','dove','down','dozen','draft','drag','dragon','drain','drama','draw','dream','dress','drift','drill','drink','drive','drop','drum','dry','duck','dude','due','dull','duly','dump','dune','dusk','dust','duty','dwarf','dwell','dynamic','each','eager','eagle','early','earn','earth','ease','east','easy','eat','echo','eclipse','ecology','economy','edge','edit','editor','educate','eel','effect','effort','egg','eight','either','elbow','elder','elect','elegant','element','elephant','elevate','elf','elite','elm','else','email','embark','ember','emerge','emotion','empire','employ','empty','enable','enact','end','endless','enemy','energy','engage','engine','english','enhance','enjoy','enough','ensure','enter','entire','entry','envelope','envy','epic','equal','equip','era','erase','error','erupt','escape','essay','essence','estate','ethics','even','event','every','exact','exam','example','exceed','excel','except','exchange','excite','excuse','execute','exercise','exhaust','exhibit','exist','exit','expand','expect','expense','expert','explain','explode','export','expose','express','extend','extra','eye','fabric','face','fact','factor','fail','fair','faith','falcon','fall','false','fame','family','famous','fan','fancy','far','farm','fashion','fast','fat','fate','father','fault','favor','fear','feather','feature','february','federal','fee','feed','feel','fellow','fence','fever','few','fiber','fiction','field','fierce','fifth','fight','figure','file','film','final','finance','find','fine','finger','finish','fire','firm','first','fiscal','fish','fit','fitness','fix','fjord','flag','flame','flash','flat','flavor','flee','fleet','flesh','flex','flight','flint','flip','float','flood','floor','flour','flow','fluent','fluid','flush','fly','foam','focus','fog','foil','fold','folk','follow','food','foot','force','foreign','forest','forget','fork','form','formal','format','former','forth','fortune','forum','forward','fossil','foster','found','fountain','fox','fraction','frame','free','freeze','frequent','fresh','friend','frog','from','front','frost','fruit','fuel','full','fun','fund','funny','fur','furniture','further','future','gain','galaxy','gallery','game','gap','garage','garden','garlic','garment','garnet','gas','gasp','gate','gather','gauge','gaze','gear','gem','gender','general','genius','gentle','genuine','gesture','get','ghost','giant','gift','giggle','ginger','girl','give','glacier','glad','glance','glare','glass','glide','glimpse','globe','gloom','glory','glove','glow','glue','goal','goat','god','gold','golf','good','goose','gorge','gossip','govern','governor','grab','grace','grade','grain','grand','granite','grant','grape','graph','grasp','grass','grave','gray','great','green','greet','grid','grief','grin','grip','grit','grocery','ground','group','grove','grow','growth','guard','guess','guest','guide','guilt','guitar','gun','guy','habit','hair','half','hall','halt','hammer','hand','handle','hang','happen','happy','harbor','hard','hardly','harm','harvest','hat','hate','have','hawk','hazard','hazel','head','heal','health','hear','heart','heat','heaven','heavy','heel','height','held','hell','hello','helmet','help','hen','hence','her','herb','here','hero','heron','herself','hesitate','hey','hidden','hide','high','highway','hill','hint','hip','hire','history','hit','hobby','hockey','hold','hole','holiday','hollow','holy','home','honest','honor','hook','hope','horn','horse','host','hotel','hour','house','hover','how','hub','huge','human','humor','hundred','hunt','hurry','hurt','husband','hut','hybrid','ice','icon','idea','ideal','identify','idle','idol','if','igloo','ignore','ill','image','imagine','immense','impact','imply','import','impose','improve','impulse','inch','include','income','indeed','index','indian','indoor','industry','infant','infect','infl','influence','inform','initial','injury','inkjet','inner','input','insect','inside','insight','insist','inspire','install','instance','instant','instead','insult','intact','intake','integer','intend','intense','interact','interest','internal','internet','interpret','interrupt','interval','interview','into','invent','invest','invite','involve','iris','iron','island','issue','item','itself','ivory','jacket','jade','jaguar','january','jasper','jazz','jeans','jelly','jerk','jet','jewel','job','join','joint','joke','jolt','journal','journey','joy','judge','juice','july','jump','jungle','junior','juniper','junk','just','keen','keep','kelp','kernel','kettle','key','kick','kid','kill','kind','king','kiss','kit','kitchen','kite','knee','kneel','knew','knife','knock','know','known','koala','lab','label','labor','lack','ladder','lady','lagoon','lake','lamp','land','lane','language','lantern','lap','large','laser','last','late','laugh','launch','laundry','law','lawn','lawsuit','layer','lazy','lead','leaf','league','lean','learn','leather','leave','lecture','left','leg','legal','legend','leisure','lemon','lend','length','lens','less','lesson','let','letter','level','levy','liberty','library','licence','license','life','lift','light','like','likely','limb','lime','limit','line','link','lion','lip','liquid','list','listen','lit','live','load','loan','lobby','local','locate','lock','log','logic','lonely','long','look','loose','lord','lose','loss','lot','lotus','loud','love','lover','low','lower','loyal','luck','luggage','lunar','lunch','lung','lure','lush','luxury','machine','mad','magic','magnet','mail','main','major','make','male','mall','manage','mango','manner','many','map','marble','march','margin','marine','mark','market','marriage','mask','mass','master','match','mate','math','matter','may','mayor','meadow','meal','mean','measure','meat','media','medical','meet','member','memory','mental','mention','menu','mercy','mere','merit','mess','metal','meteor','meter','method','middle','might','mild','mile','milk','mill','mind','mine','minimum','minor','mint','minute','miracle','mirror','miss','mission','mistake','mix','mode','model','modern','modest','modify','mom','moment','money','monitor','month','mood','moon','moral','more','morning','mosaic','mosquito','most','mother','motion','motor','mount','mouse','mouth','move','movie','much','mud','mug','mule','multiply','muscle','museum','music','must','mutual','myself','mystery','nail','name','narrow','nasty','nation','native','natural','nature','near','neat','neck','nectar','need','needle','negative','neglect','neighbor','neither','nerve','nest','net','network','neutral','never','new','next','nice','night','nine','no','noble','nobody','nod','noise','nomad','none','noon','nor','normal','north','nose','note','nothing','notice','notion','novel','now','nuclear','number','nurse','nut','nutmeg','oak','oat','object','oblig','obtain','obvious','occasion','occur','ocean','october','odd','of','off','offer','office','often','oil','old','olive','olympic','omit','once','one','onion','online','only','onto','onyx','opal','open','opera','opinion','opponent','oppose','optic','option','or','orange','orbit','order','organ','origin','other','ought','our','out','outcome','outer','outfit','outline','output','outside','oval','oven','over','own','owner','oxygen','pace','pack','pact','pad','page','paid','pain','pair','palace','pale','palm','pan','panel','panic','paper','parade','parent','park','part','party','pass','past','path','patience','patient','pattern','pause','pay','peace','peak','peanut','pearl','peasant','pebble','pen','penalty','pencil','people','pepper','per','perfect','perform','perhaps','period','permanent','permit','person','pest','pet','phase','phone','photo','phrase','physical','piano','pick','picture','piece','pig','pigeon','pile','pilot','pin','pine','pink','pioneer','pipe','pitch','place','plain','plan','plane','planet','plant','plastic','plate','platform','play','plea','please','pleasure','plenty','plot','plus','pocket','poem','poet','point','polar','pole','police','policy','polish','polite','poll','pond','pool','poor','pop','popular','pore','port','pose','position','possess','post','pot','potato','potential','pound','pour','powder','power','practical','praise','pray','precise','predict','prefer','premise','premium','prepare','present','press','pressure','pretend','pretty','prevent','price','pride','priest','primarily','primary','prime','prince','print','prior','prison','private','prize','probably','problem','proceed','process','produce','product','profession','profile','profit','program','progress','project','promise','prompt','proof','proper','property','prose','prospect','protect','proud','prove','provide','public','pudding','pull','pulse','pump','punch','pupil','purchase','pure','purple','purpose','pursue','push','put','puzzle','qualify','quality','quarter','quartz','queen','quest','question','quick','quiet','quilt','quit','quite','quiver','quota','quote','rabbit','race','rack','radar','radio','rail','rain','raise','rally','ramp','ranch','random','range','rank','rapid','rare','rate','rather','ratio','raven','raw','reach','react','read','ready','real','realm','rear','reason','rebel','recall','recent','recipe','record','recycle','red','reduce','refer','reflect','reform','refuse','regard','region','register','regular','reject','relax','release','relevant','relief','rely','remain','remark','remedy','remember','remind','remote','remove','render','rent','repair','repeat','replace','reply','report','represent','request','require','rescue','research','resemble','reserve','reset','resident','resist','resource','respect','respond','rest','result','resume','retain','retire','return','reveal','revenue','review','reward','rice','rich','ride','ridge','right','rigid','ring','riot','rise','risk','rival','river','road','roast','robot','rock','rocket','rod','rodeo','role','roll','roof','rookie','room','root','rope','rose','rough','round','route','row','royal','rub','rude','rug','rule','rumor','run','rural','rush','rust','ruthless','sacred','sad','saddle','safe','sail','saint','salad','salary','sale','salt','same','sample','sand','sandy','sapphire','sat','satisfy','sauce','save','say','scale','scan','scar','scene','scheme','scholar','school','science','scope','score','scout','scrap','screen','script','sea','seal','search','season','seat','second','secret','section','secure','see','seed','seek','seem','segment','select','self','sell','send','senior','sense','sentence','separate','sequence','series','serious','serve','session','set','settle','seven','several','severe','sew','sex','shade','shadow','shaft','shake','shall','shame','shape','share','sharp','she','sheep','sheet','shelf','shell','shelter','shift','shine','ship','shirt','shock','shoe','shoot','shop','shore','short','shot','should','shoulder','shout','show','shower','shut','shy','sick','side','sigh','sight','sign','signal','silent','silk','silly','silver','similar','simple','since','sing','single','sink','sir','sister','sit','site','six','size','ski','skill','skin','skirt','sky','slate','slave','sleep','slice','slide','slight','slim','slip','slope','slow','small','smart','smell','smile','smoke','smooth','snake','snap','snow','so','soap','soccer','social','sock','soda','soft','soil','solar','sold','soldier','sole','solid','solve','some','son','song','soon','sophisticated','sorry','sort','soul','sound','soup','source','south','space','spare','spark','speak','special','species','specific','speed','spell','spend','sphere','spill','spin','spirit','split','spokesman','sponsor','spoon','sport','spot','spring','square','squeeze','stable','stadium','staff','stage','stair','stake','stamp','stand','star','stare','start','state','station','status','stay','steady','steal','steam','steel','steep','steer','stem','step','stick','still','stir','stock','stomach','stone','stop','store','storm','story','stove','straight','strain','strange','strap','straw','stray','stream','street','stress','stretch','strict','strike','string','strip','stroke','strong','structure','struggle','student','studio','study','stuff','style','subject','submit','substance','succeed','such','sudden','suffer','sugar','suggest','suit','sum','summary','summer','summit','sun','sunny','super','supply','support','suppose','supreme','sure','surface','surge','surprise','surround','survey','suspect','sustain','swallow','swamp','swap','swarm','swear','sweat','sweep','sweet','swell','swift','swim','swing','switch','sword','symbol','symptom','system','table','tackle','tail','take','tale','talent','talk','tall','tank','tap','tape','target','task','taste','tax','tea','teach','teal','team','tear','tech','teen','tell','temper','temple','ten','tend','tennis','tense','tent','term','test','text','than','thank','that','the','their','theme','then','theory','therapy','there','therefore','thick','thief','thing','think','third','thirty','this','thorough','those','though','thought','thousand','threat','three','threw','throat','through','throw','thumb','thunder','thus','ticket','tide','tie','tiger','tight','tile','till','timber','time','tin','tiny','tip','tire','title','to','toast','tobacco','today','toe','together','toilet','token','told','tone','tongue','tonight','too','tool','tooth','top','topaz','topic','toss','total','touch','tough','tour','toward','tower','town','toxic','toy','trace','track','trade','trail','train','trait','transfer','trap','travel','tray','tread','treat','tree','tremble','trench','trend','trial','tribe','trick','trigger','trim','trip','troop','trouble','trout','truck','true','truly','trunk','trust','truth','try','tube','tuesday','tundra','tune','tunnel','turkey','turn','turtle','tutor','twelve','twenty','twice','twin','twist','two','type','typical','ugly','ultimate','umbrella','unable','unaware','uncle','under','undo','uniform','union','unique','unit','united','unity','universe','unknown','unless','unlike','until','unusual','up','upon','upper','upset','urban','urchin','urge','urn','us','use','used','useful','user','usual','utility','utmost','utter','vacant','vague','valid','valley','value','valve','van','vapor','various','vary','vast','vegetable','vehicle','velour','velvet','vendor','venture','verbal','verdict','verify','version','very','vessel','veteran','via','victim','victory','video','view','village','vine','vintage','violate','violence','violet','violin','virtual','virus','visible','vision','visit','visual','vital','vivid','vocal','voice','volcano','volume','vortex','vote','voter','vs','vulnerable','wage','wagon','wait','wake','walk','wall','walnut','wander','want','war','warm','warn','wash','waste','watch','water','wave','way','weak','wealth','weapon','wear','weather','weave','web','wedding','weed','week','weigh','weird','welcome','well','west','wet','whale','what','wheat','wheel','when','where','whether','which','while','whip','whisper','white','who','whole','whom','whose','why','wide','wife','wild','will','willow','win','wind','window','wine','wing','wink','winner','winter','wipe','wire','wisdom','wise','wish','with','withdraw','within','without','witness','wolf','woman','wonder','wood','word','work','world','worry','worth','would','wound','wrap','wrist','write','wrong','xenon','xylem','yard','yarn','year','yell','yellow','yes','yesterday','yet','yield','yogurt','yon','you','young','your','youth','zebra','zephyr','zero','zesty','zinc','zinnia','zipper','zone','zoo'];
  /* Passphrase mode (the Diceware-style best bit from Bitwarden / 1Password):
     words picked with the same crypto sampler; entropy = words x log2(list). */
  function generatePassphrase(opts, byteSource) {
    opts = opts || {};
    const count = Math.floor(+opts.words || 0);
    if (count < 3 || count > 12) throw new Error('Pick between 3 and 12 words.');
    const sep = opts.separator == null ? '-' : String(opts.separator);
    let pos = 0;
    const src = byteSource || defaultBytes(4096);
    const nextByte = () => { if (pos >= src.length) throw new Error('Random source exhausted.'); return src[pos++]; };
    const sampleByte = makeIndexSampler(nextByte);
    const sample = (n) => { if (n <= 256) return sampleByte(n);
      const limit = 65536 - (65536 % n); let v;
      do { v = nextByte() * 256 + nextByte(); } while (v >= limit);
      return v % n; };
    const picked = [];
    for (let i = 0; i < count; i++) { let w = WORDS[sample(WORDS.length)]; if (opts.capitalise) w = w[0].toUpperCase() + w.slice(1); picked.push(w); }
    let out = picked.join(sep);
    if (opts.addNumber) out += sep + sample(100);
    return out;
  }
  function passphraseEntropyBits(opts) { opts = opts || {}; return Math.floor((+opts.words || 0) * Math.log2(WORDS.length) + (opts.addNumber ? Math.log2(100) : 0)); }
  /* Username generator (the other half of Bitwarden's generator):
     two crypto-picked words plus an optional number, e.g. "amberfalcon42". */
  function generateUsername(opts, byteSource) {
    opts = opts || {};
    let pos = 0;
    const src = byteSource || defaultBytes(4096);
    const nextByte = () => { if (pos >= src.length) throw new Error('Random source exhausted.'); return src[pos++]; };
    const sampleByte = makeIndexSampler(nextByte);
    const sample = (n) => { if (n <= 256) return sampleByte(n);
      const limit = 65536 - (65536 % n); let v;
      do { v = nextByte() * 256 + nextByte(); } while (v >= limit);
      return v % n; };
    const sep = opts.separator == null ? '' : String(opts.separator);
    let out = WORDS[sample(WORDS.length)] + sep + WORDS[sample(WORDS.length)];
    if (opts.addNumber !== false) out += sample(100);
    return out;
  }
  /* Rough offline crack-time label at 10 billion guesses/second. Honest
     order-of-magnitude only — shown as "about", never as a promise. */
  function crackTimeLabel(bits) {
    if (!bits || bits < 1) return 'no time at all';
    const seconds = Math.pow(2, bits - 1) / 1e10;
    if (seconds < 60) return 'under a minute';
    if (seconds < 3600) return 'about ' + Math.round(seconds / 60) + ' minutes';
    if (seconds < 86400) return 'about ' + Math.round(seconds / 3600) + ' hours';
    if (seconds < 31557600) return 'about ' + Math.round(seconds / 86400) + ' days';
    const years = seconds / 31557600;
    if (years < 1e6) return 'about ' + Math.round(years).toLocaleString('en-AU') + ' years';
    if (years < 1e9) return 'about ' + (years / 1e6).toFixed(1) + ' million years';
    return 'about ' + (years / 1e9).toFixed(1) + ' billion years';
  }
  function entropyBits(opts) {
    opts = opts || {};
    const chosen = Object.keys(SETS).filter(k => opts[k]);
    // Use the effective pool: with look-alikes excluded the pool is smaller,
    // and the strength readout must not overstate it.
    const pool = chosen.reduce((a, k) => a + effSet(k, opts).length, 0);
    if (!pool) return 0;
    return Math.floor((+opts.length || 0) * Math.log2(pool));
  }
  function strengthLabel(bits) {
    if (bits < 40) return 'Weak';
    if (bits < 65) return 'Fair';
    if (bits < 90) return 'Strong';
    return 'Excellent';
  }
  return { SETS, WORDS, generate, generatePassphrase, generateUsername, passphraseEntropyBits, crackTimeLabel, entropyBits, strengthLabel, _internals: { makeIndexSampler } };
});
