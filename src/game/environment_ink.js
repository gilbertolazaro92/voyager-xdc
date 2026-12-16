/** Un instrumento, tres siluetas: terreno abierto, dintel o compartimento estanco.
 * El texto acompaña siempre al color; el indicador no intercepta la entrada. */
import { drawText, textWidth } from './assets.js';
import { block, cut } from './panel_ink.js';
const layout = {
  exposed: ['suitOpen', '#efc48d', ['  +    ', '  +  + ', '+    + ', '+ +    ', '     + ', '       ', '+++++++']],
  covered: ['suitRoof', '#9ddbd2', ['+++++++','+++++++','+      ','+      ','+  ++  ','+  ++  ','+++++++']],
  sealed: ['suitSeal', '#b1d99f', [' +++++ ','++   ++','+     +','+  +  +','+     +','++   ++',' +++++ ']]
};
export function exposureWidth(key, lang) { return 19 + textWidth(lang.t(layout[key][0])); }
export function exposureBadge(c, key, lang, x, y) {
  const [label, ink, rows] = layout[key], w = exposureWidth(key, lang);
  cut(c,x,y,w,13,'#172931',1);block(c,x+1,y+1,w-2,1,'#576e72');block(c,x+13,y+3,1,7,'#435b61');
  for(let j=0;j<7;j++)for(let i=0;i<7;i++)if(rows[j][i]==='+')block(c,x+3+i,y+3+j,1,1,ink);
  drawText(c,lang.t(label),x+16,y+3,ink);
  return {x,y,w,h:13,key};
}
