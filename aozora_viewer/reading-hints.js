// Readings checked against Aozora Bunko 山月記, IDs 623 and 624.
// These affect annotations only; body spelling and vocabulary are unchanged.
// https://www.aozora.gr.jp/cards/000119/files/624_14544.html
export const READING_WORDS = new Map([
  ['隴西','ろうさい'],['李徴','りちょう'],['虢略','かくりゃく'],
  ['嶺南','れいなん'],['人喰虎','ひとくいどら'],['所爲','せい'],['傳録','でんろく'],
  ['蓬茅','ほうぼう'],['氣勢','きせい'],['聲跡','せいせき'],
]);
export const READING_CONTEXTS = [
  // Historical okurigana checked against the modern 檸檬 edition, ID 424.
  [/壓(?=[へえ])/gu,'おさ'],[/賑(?=か[なにでだっ])/gu,'にぎや'],[/轉(?=し[たて])/gu,'ころが'],
  // 山月記: preserve the written okurigana, including historical variants.
  [/曾(?=て)/gu,'かつ'],[/懼(?=れ)/gu,'おそ'],[/厭(?=[はわ][ずぬな]|[ふう])/gu,'いと'],
  [/灼(?=[かくけ])/gu,'や'],[/仍(?=[つっ]て)/gu,'よ'],[/誦(?=[ずん])/gu,'そら'],
  [/泛(?=べ)/gu,'うか'],[/欣(?=んで)/gu,'よろこ'],[/咆(?=え)/gu,'ほ'],
  [/傳(?=[へえ]ない)/gu,'つた'],[/隨(?=[つっ]て)/gu,'したが'],
  [/醉(?=[はわ]ねば)/gu,'よ'],[/譯(?=の分)/gu,'わけ'],[/巖(?=に上)/gu,'いわ'],
  [/儘(?=下に)/gu,'まま'],[/餘(?=りに)/gu,'あま'],[/此方(?=を振り)/gu,'こちら'],[/袁(?=も)/gu,'えん'],
  // The poem's readings follow Osaka Municipal Central Library's reference answer:
  // https://crd.ndl.go.jp/reference/entry/index.php?id=1000066319
  // Scope to the actual phrases; retain the poem's original character order.
  [/相仍(?=不可逃)/gu,'あいよって'],[/(?<=君)已(?=[乘乗]軺)/gu,'すでに'],
  [/乘(?=軺氣勢豪)/gu,'じょうじて'],[/軺(?=[氣気]勢豪)/gu,'よう'],
  [/此夕(?=[溪渓]山)/gu,'このゆうべ'],[/嘷$/gu,'こう'],
  [/(?<=我)爲(?=異物)/gu,'なる'],
];
