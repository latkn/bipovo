// Tiny maps, viewed from above. Only the palette and layout depend on the village key.
const palettes = [
  ["#577baa","#a1c9df","#e4f6ff","#314675","#ff9452"],
  ["#247171","#5ba17c","#aad985","#195961","#ffb456"],
  ["#883e59","#c46854","#ffc06a","#993953","#55d5ce"],
  ["#474078","#8061ac","#e299bb","#483472","#97ddda"],
];
export function islandArt(seed:number, mask:number) {
  const [rock,edge,grass,pine,roof]=palettes[seed%palettes.length];
  const hut=(x:number,y:number,n:number)=>`<g transform="translate(${x} ${y})">
    <path fill="#34223e" d="M-1 0h14v9H-1zM-3-3h2v-2h2v-2h2v-2h6v2h2v2h2v2h2v5H-3z"/>
    <path fill="#ab5849" d="M0 1h12v6H0z"/>
    <path fill="${roof}" d="M-2-2h2v-2h2v-2h2v-2h4v2h2v2h2v2h2v2H-2z"/>
    <path fill="#fff2b6" d="M0-3h3v-2h3v-2H4v1H2v2H0z"/>
    <path fill="#542e42" d="M5 3h3v5H5z"/>
    <path fill="${mask&(1<<n)?"#fff99f":"#33304e"}" d="M1 2h3v3H1zm8 0h2v3H9z"/>
  </g>`;
  const tree=(x:number,y:number)=>`<path transform="translate(${x} ${y})" fill="${pine}" d="M0 0h2v3h2v4h2v3H2v2H0v-2h-4V7h2V3h2z"/>`;
  const landmark=[
    '<path fill="#f3fbff" d="M47 6h3V4h3V2h6v2h-4v2h-3v2h-5z"/>',
    '<path fill="#419dae" d="M53 20h4v6h3v7h-3v8h-4V31h3v-4h-3z"/><path fill="#aafbea" d="M54 33h2v7h-2z"/>',
    '<path fill="#6a3346" d="M51 3h2v12h-2z"/><path fill="#ef5355" d="M53 3h9v2h-2v2h2v1h-9z"/>',
    '<path fill="#ffdb8d" d="M53 2h2v3h3v2h-3v3h-2V7h-3V5h3zM27 8h2v2h-2z"/>'
  ][seed%4];
  const landscape=`<path fill="#22203e" d="M2 25h5v-6h13v-4h52v3h14v5h8v13h-7v4H75v4H24v-3H10v-4H2z"/>
    <path fill="${rock}" d="M4 27h88v7h-7v4H73v4H25v-3H11v-4H4z"/>
    <path fill="${edge}" d="M4 24h7v-5h14v-5h46v4h13v4h8v8h-8v4H70v4H25v-3H12v-4H4z"/>
    <path fill="${grass}" d="M6 24h8v-4h13v-5h42v4h13v4h8v5H79v4H67v3H28v-3H14v-3H6z"/>
    <path fill="#fff2be" d="M26 27h17v-6h4v6h21v2H51v5h-5v-5H26z"/>
    ${tree(15,13)}${tree(33,8)}${tree(58,6)}${tree(81,14)}
    ${hut(40,13,1)}${hut(20,20,0)}${hut(62,19,2)}${tree(36,21)}${tree(75,20)}
    ${landmark}
    <path fill="#acefff" d="M19 44h16v1H19zM41 46h24v1H41zM73 43h9v1h-9z"/>`;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 96 48" shape-rendering="crispEdges" aria-hidden="true"><g transform="${seed%2?"translate(96 0) scale(-1 1)":""}">${landscape}</g></svg>`;
}
