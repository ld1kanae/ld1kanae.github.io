// Hand-maintained, directional rules. No AI or model is used at runtime.
// Sources, reviewed works, scope and counterexamples are in RULES.md.
export const VERSION = '2026-12-07.6';

// Deliberately explicit: no NFKC/variant-character sweep over a literary text.
const oldChars = '亞惡壓圍醫爲壹隱榮營衞驛圓緣鹽奧應橫歐毆櫻假價畫會壞懷繪擴殼覺學嶽樂勸卷寬歡罐觀關陷顏歸氣龜僞戲舊據擧峽挾敎强狹鄕曉區驅勳薰羣徑惠揭攜溪經繼莖螢輕鷄藝擊缺儉劍圈檢權獻縣險顯驗嚴效廣恆鑛號國黑碎濟齋劑冱册雜參慘棧蠶贊殘絲齒兒辭濕實舍寫釋壽收從澁獸縱肅處敍將燒稱證乘剩壤孃條淨狀疊讓釀觸寢愼晉眞盡圖醉隨髓數樞聲靜竊攝專戰淺潛纖踐錢禪曾雙壯搜插裝總騷增臟藏屬續墮體對帶滯臺瀧擇澤單膽團彈斷癡晝鑄廳徵聽鎭遞鐵轉點傳黨盜燈當鬭獨讀屆繩貳惱腦霸廢拜賣麥發髮拔蠻祕濱拂佛變邊辨瓣辯寶豐沒飜萬滿默譯藥與譽搖樣謠來賴亂覽龍兩獵綠鄰壘淚勵禮靈齡曆歷戀練鍊爐勞樓灣飮窗竝';
const newChars = '亜悪圧囲医為壱隠栄営衛駅円縁塩奥応横欧殴桜仮価画会壊懐絵拡殻覚学岳楽勧巻寛歓缶観関陥顔帰気亀偽戯旧拠挙峡挟教強狭郷暁区駆勲薫群径恵掲携渓経継茎蛍軽鶏芸撃欠倹剣圏検権献県険顕験厳効広恒鉱号国黒砕済斎剤冴冊雑参惨桟蚕賛残糸歯児辞湿実舎写釈寿収従渋獣縦粛処叙将焼称証乗剰壌嬢条浄状畳譲醸触寝慎晋真尽図酔随髄数枢声静窃摂専戦浅潜繊践銭禅曽双壮捜挿装総騒増臓蔵属続堕体対帯滞台滝択沢単胆団弾断痴昼鋳庁徴聴鎮逓鉄転点伝党盗灯当闘独読届縄弐悩脳覇廃拝売麦発髪抜蛮秘浜払仏変辺弁弁弁宝豊没翻万満黙訳薬与誉揺様謡来頼乱覧竜両猟緑隣塁涙励礼霊齢暦歴恋練錬炉労楼湾飲窓並';
if ([...oldChars].length !== [...newChars].length) throw new Error('字体辞書の対応数が一致しません');
export const CHARACTER_MAP = Object.fromEntries([...oldChars].map((c,i)=>[c,[...newChars][i]]));

const pairs = (source, kind) => source.trim().split('\n').filter(Boolean).map(line=>[...line.trim().split('\t'),kind]);

export const ORTHOGRAPHY = pairs(`
壓へつけ\t壓えつけ
壓へ\t壓え
押へ\t押え
抑へ\t抑え
といふ\tという
と云ふ\tと云う
と云つ\tと云っ
と云はう\tと云おう
と云へ\tと云え
云はう\t云おう
云つた\t云った
云つて\t云って
云ふ\t云う
云へる\t云える
さういふ\tそういう
かういふ\tこういう
どういふ\tどういう
いはゆる\tいわゆる
やうやく\tようやく
やう\tよう
さう\tそう
かうして\tこうして
かうした\tこうした
かうなる\tこうなる
かうな\tこうな
かう思\tこう思
かう考\tこう考
でせう\tでしょう
ませう\tましょう
せうがない\tしょうがない
しませう\tしましょう
だらう\tだろう
であらう\tであろう
なからう\tなかろう
よからう\tよかろう
ぢや\tじゃ
ぢゆう\tじゅう
ゐる\tいる
ゐた\tいた
ゐて\tいて
ゐな\tいな
ゐま\tいま
ゐよ\tいよ
ゐさ\tいさ
ゐら\tいら
をかし\tおかし
をぢ\tおじ
をば\tおば
をとこ\tおとこ
をんな\tおんな
をさな\tおさな
をり\tおり
をる\tおる
かをり\tかおり
あをい\tあおい
あをく\tあおく
いづれ\tいずれ
いづこ\tいずこ
いづく\tいずく
いづみ\tいずみ
づつ\tずつ
まづ\tまず
わづか\tわずか
うづく\tうずく
うづたか\tうずたか
はづれ\tはずれ
はづかし\tはずかし
はづだ\tはずだ
はづの\tはずの
筈\tはず
なづけ\tなづけ
たづね\tたずね
たづさ\tたずさ
うなづ\tうなず
うなず\tうなず
かづく\tかずく
氣づ\t気づ
気づ\t気づ
けふ\tきょう
きのふ\tきのう
あした\tあした
けう\tきょう
きやう\tきょう
けふ\tきょう
せゐ\tせい
せい\tせい
くらゐ\tくらい
ぐらゐ\tぐらい
あひだ\tあいだ
あひにく\tあいにく
あひさつ\tあいさつ
あたりまへ\tあたりまえ
おまへ\tおまえ
まへ\tまえ
かへつ\tかえっ
かへり\tかえり
かへる\tかえる
かへれ\tかえれ
かへさ\tかえさ
かへし\tかえし
かへす\tかえす
かへせ\tかえせ
かへそう\tかえそう
かへら\tかえら
かへろ\tかえろ
かへつて\tかえって
とほり\tとおり
とほる\tとおる
とほく\tとおく
とほい\tとおい
とほつ\tとおっ
おほき\tおおき
おほい\tおおい
おほく\tおおく
おほよそ\tおおよそ
ほほゑ\tほほえ
ふるへ\tふるえ
かまは\tかまわ
かまひ\tかまい
かまふ\tかまう
かまへ\tかまえ
たまへ\tたまえ
たまふ\tたまう
たとへ\tたとえ
たうとう\tとうとう
ほんたう\tほんとう
らうそく\tろうそく
つひに\tついに
つひで\tついで
にほひ\tにおい
にほふ\tにおう
うるほ\tうるお
ちよつと\tちょっと
ちやんと\tちゃんと
ちやうど\tちょうど
ちようど\tちょうど
しよんぼり\tしょんぼり
しよつちゆう\tしょっちゅう
いつしよ\tいっしょ
いっしよ\tいっしょ
まつすぐ\tまっすぐ
まつたく\tまったく
まつくら\tまっくら
まつしろ\tまっしろ
まつか\tまっか
はつきり\tはっきり
すつかり\tすっかり
びつくり\tびっくり
ずつと\tずっと
もつと\tもっと
きつと\tきっと
やつぱり\tやっぱり
やつと\tやっと
やつて\tやって
やつた\tやった
あつた\tあった
あつて\tあって
だつた\tだった
だつて\tだって
なつた\tなった
なつて\tなって
なつても\tなっても
なつたら\tなったら
とつて\tとって
とつた\tとった
いつた\tいった
いつて\tいって
しまつ\tしまっ
ひつそり\tひっそり
がつかり\tがっかり
そつと\tそっと
たつた\tたった
ひよろひよろ\tひょろひょろ
みつとも\tみっとも
はひつ\tはいっ
はひら\tはいら
だまつ\tだまっ
おつしや\tおっしゃ
へえ\tへえ
トロツコ\tトロッコ
レモンヱロウ\tレモンイエロー
チユーブ\tチューブ
ヴオリウム\tボリューム
ストオヴ\tストーブ
ストオブ\tストーブ
カフエ\tカフェ
カフエー\tカフェー
ヴアイオリン\tヴァイオリン
コンクリイト\tコンクリート
プラツトホーム\tプラットホーム
ニユース\tニュース
シヤツ\tシャツ
シヤツポ\tシャッポ
ヂヤ\tジャ
ヂユ\tジュ
ヂヨ\tジョ
`, '仮名遣い');

// Only enumerated stems receive historical h-row inflections. In particular,
// bare は/へ/を/つ are NEVER rewritten; 行ふ and 行く have distinct entries.
const hStems = '思 言 云 笑 買 会 逢 遇 使 遣 払 救 拾 習 願 祝 争 戦 奪 嫌 迷 酔 吸 追 問 貰 縫 揃 違 狂 洗 歌 唄 伝 沿 添 這 窺 伺 喰 食 扱 狙 失 整 誘 覆 漂 抗 誓 匂 味わ かば ためら'.split(' ');
for (const stem of hStems) {
  for (const [from,to] of [['は','わ'],['ひ','い'],['ふ','う'],['へ','え'],['はう','おう']]) ORTHOGRAPHY.push([stem+from,stem+to,'仮名遣い',from==='は'?{after:'^[なずぬれんせさしすそう]'}:null]);
}
for (const stem of 'しま つか もら うかが ちが にお さまよ ねが わら うた まよ'.split(' ')) {
  for (const [from,to] of [['は','わ'],['ひ','い'],['ふ','う'],['へ','え'],['はう','おう']]) ORTHOGRAPHY.push([stem+from,stem+to,'仮名遣い',from==='は'?{after:'^[なずぬれんせさしすそう]'}:null]);
}
for (const stem of '考 答 迎 例 変 替 換 消 加 越 超 終 覚 教 燃 栄 耐 訴'.split(' ')) ORTHOGRAPHY.push([stem+'へ',stem+'え','仮名遣い']);
for (const stem of '植 据 飢 餓'.split(' ')) ORTHOGRAPHY.push([stem+'ゑ',stem+'え','仮名遣い']);
for (const stem of '行 云 言 思 笑 帰 走 立 座 黙 怒 光 登 上 下 困 取 持 待 打 作 入 知 残 渡 張 散 切 握 降 乗 滑 凝 寄 止 終 始 決 参 頼 頼み 去 頑張 寝入 揃 突 焦 喋 突張 引張 眠 売 奢 振 踊 太 減 見入 祈 見守 被 叱'.split(' ')) {
  for (const end of ['た','て','たり','ても','たら','たの','ちゃ']) ORTHOGRAPHY.push([stem+'つ'+end,stem+'っ'+end,'仮名遣い']);
}
for (const stem of '面白 美し 嬉し 悲し 楽し 寂し 苦し 恐ろし 恥ずかし 恥づかし おかし をかし 可愛 かわい 明る 暗 大き 小さ 良 よ 悪 わる な 長 短 寒 暑 熱 冷た 強 弱 高 低 近 遠 古 新し 深 浅 多 少 欲し ほし つまらな 仕方な しょうがな 素晴らし 素晴し すばらし よろし たまらな うれし かなしか'.split(' ')) {
  const modernStem=stem.replace('をかし','おかし').replace('恥づかし','恥ずかし');
  ORTHOGRAPHY.push([stem+'かつた',modernStem+'かった','仮名遣い'],[stem+'かつたり',modernStem+'かったり','仮名遣い']);
}
ORTHOGRAPHY.push(['行ふ','行う','仮名遣い'],['行ひ','行い','仮名遣い'],['行は','行わ','仮名遣い',{after:'^[なずぬれんせさしすそう]'}],['行へ','行え','仮名遣い']);

ORTHOGRAPHY.push(...pairs(`
かなはない\tかなわない
かなはず\tかなわず
かなはな\tかなわな
いふ\tいう
いひ\tいい
いはない\tいわない
いはれ\tいわれ
さいはひ\tさいわい
一しよ\tいっしょ
ひとりぼつち\tひとりぼっち
はつと\tはっと
はづかし\tはずかし
工合ひ\t工合い
はうが\tほうが
のはう\tのほう
ひとつづつ\tひとつずつ
ものづつ\tものずつ
たまつ\tたまっ
かかつ\tかかっ
そろつ\tそろっ
かさなりあつ\tかさなりあっ
ゐなかつた\tいなかった
ゐなかつて\tいなかって
ゐなかつたり\tいなかったり
いへな\tいえな
勢ひ\t勢い
たかつた\tたかった
安つぽい\t安っぽい
空つぽ\t空っぽ
唆つた\t唆った
漂つて\t漂って
蘇つて\t蘇って
`, '仮名遣い'));
// Additional geminated forms found in the reference works. Ordinary つ is not
// replaced: each rule contains the word stem and an attested inflection.
for(const stem of '始ま 止ま 変 断 触 かぶ 背負 おぶ まは まわ 蹴 わか 鳴 通 辷 合 激しか 集 とま 起 が かゝ 塗 窺 括 濁 映 まじ 造 ころが 掩 奪 蹲 從 従 歩みよ 罵 尖 傳は 伝わ 買 這 埋ま 選 固ま 詰 当 あた 在 きま 拾 泊 直 使 坐 ゆ ちが 違 も うはず のぼ つぶ なさ もぐ 啜 屹 写 送 了 もら 會 会 逢 くぐ 拂 廻 吸 味は 立留 冠 執拗か 透 習 昇 量 はぐ 味 よ いた 経 いたは 降りき しやく 依 ふる 沿 まく 判 歌 向 酔'.split(' ')) {
  const modernStem=stem.replace(/は$/,'わ').replace(/^しや/,'しゃ');
  for(const [oldEnd,newEnd] of [['た','た'],['て','て'],['たり','たり'],['たら','たら'],['ても','ても'],['ちや','ちゃ']])
    ORTHOGRAPHY.push([stem+'つ'+oldEnd,modernStem+'っ'+newEnd,'仮名遣い']);
}
ORTHOGRAPHY.push(...pairs(`
さつき\tさっき
じつと\tじっと
ぢつと\tじっと
ざあつと\tざあっと
ちつぽけ\tちっぽけ
薄つぺら\t薄っぺら
やつぱし\tやっぱし
さつと\tさっと
すつく\tすっく
ひつくり\tひっくり
ゆつくり\tゆっくり
しよつた\tしょった
しよつて\tしょって
のつそり\tのっそり
とつとと\tとっとと
くすぐつたい\tくすぐったい
きやつきやつ\tきゃっきゃっ
そつくり\tそっくり
ふつと\tふっと
ぎゆつと\tぎゅっと
ぐつと\tぐっと
ぱつと\tぱっと
ぴつたり\tぴったり
いつぱい\tいっぱい
なつちや\tなっちゃ
やつちや\tやっちゃ
わつと\tわっと
`, '仮名遣い'));
// Gemination checked in 芥川龍之介『蜜柑』『トロツコ』.
for(const stem of '曇 絶 くぎ 結 腹立たしか 埋 迫 揺 染ま 返'.split(' ')){
  for(const end of ['た','て'])ORTHOGRAPHY.push([stem+'つ'+end,stem+'っ'+end,'仮名遣い']);
}
ORTHOGRAPHY.push(...pairs(`
ポツケツト\tポッケット
プラツトフオオム\tプラットフオオム
つつこん\tつっこん
つつこむ\tつっこむ
ほつと\tほっと
ひつつめ\tひっつめ
しつかり\tしっかり
余りたつて\t余りたって
`, '仮名遣い'));
// Do not consume a following word's first kana as an inflection suffix:
// 會つてもらつて must leave もらつて available for its own conversion.
for(let i=ORTHOGRAPHY.length-1;i>=0;i--){
  const r=ORTHOGRAPHY[i];
  if(/(?:ても|たの|たら|たり)$/.test(r[0])){
    const suffix=r[0].at(-1),base=r[0].slice(0,-1);
    if(ORTHOGRAPHY.some(q=>q[0]===base&&q[1]+suffix===r[1]))ORTHOGRAPHY.splice(i,1);
  }
}
for(const r of ORTHOGRAPHY)if(r[0]==='いつた'||r[0]==='いつて')r[3]={before:'(?:^|[^\\p{Script=Hiragana}]|[へにとてでをがはも])$'};
// Historical kanji are matched as aliases only. The original kanji shape is
// retained: 歸つた → 歸った, not 帰った.
for (const rule of [...ORTHOGRAPHY]) {
  let variants = [rule];
  for (const [oldChar,newChar] of Object.entries(CHARACTER_MAP)) {
    if (!rule[0].includes(newChar)) continue;
    variants.push(...variants.map(r=>[r[0].replaceAll(newChar,oldChar),r[1].replaceAll(newChar,oldChar),r[2],r[3]]));
  }
  ORTHOGRAPHY.push(...variants.slice(1));
}
const seen = new Set();
for (let i=0;i<ORTHOGRAPHY.length;) {
  const r=ORTHOGRAPHY[i], key=JSON.stringify(r);
  if (r[0]===r[1]||seen.has(key)) ORTHOGRAPHY.splice(i,1);
  else {seen.add(key);i++;}
}
