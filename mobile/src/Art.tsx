import React, { memo } from 'react';
import { SvgXml } from 'react-native-svg';
import { shapes } from './assets/icons';
export type Glyph = keyof typeof shapes;

/** Lucide line icon. Memoised: SvgXml parses markup on every render. */
export const Icon = memo(function IconView({
  name,
  color = '#C6C6E0',
  size = 21,
  stroke = 1.9,
  fill = 'none',
}: {
  name: Glyph;
  color?: string;
  size?: number;
  stroke?: number;
  fill?: string;
}) {
  return (
    <SvgXml
      width={size}
      height={size}
      xml={
        '<svg viewBox="0 0 24 24" fill="' +
        fill +
        '" stroke="' +
        color +
        '" stroke-width="' +
        stroke +
        '" stroke-linecap="round" stroke-linejoin="round">' +
        shapes[name] +
        '</svg>'
      }
    />
  );
});

const logo = `<svg viewBox="0 0 64 64">
<defs>
<linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop stop-color="#8A63FF"/><stop offset=".55" stop-color="#C24BFF"/><stop offset="1" stop-color="#FF4FB0"/></linearGradient>
<linearGradient id="s" x1="0" y1="0" x2="0" y2="1"><stop stop-color="#fff" stop-opacity=".55"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></linearGradient>
<linearGradient id="w" x1="0" y1="0" x2="0" y2="1"><stop stop-color="#FFFFFF"/><stop offset="1" stop-color="#FFE3F6"/></linearGradient>
</defs>
<rect x="2" y="2" width="60" height="60" rx="19" fill="url(#g)"/>
<path d="M8 22C8 12 14 7 24 7h16c10 0 16 5 16 13-10-5-36-6-48 2z" fill="url(#s)"/>
<g fill="url(#w)">
<rect x="13" y="27" width="5" height="10" rx="2.5"/>
<rect x="21" y="20" width="5" height="24" rx="2.5"/>
<rect x="29.5" y="14" width="5" height="36" rx="2.5"/>
<rect x="38" y="22" width="5" height="20" rx="2.5"/>
<rect x="46" y="28" width="5" height="8" rx="2.5"/>
</g>
<path d="M52 8l1.2 3 3 1.2-3 1.2L52 16.4l-1.2-3-3-1.2 3-1.2z" fill="#FFF4B8"/>
</svg>`;
export function LogoMark({ size = 44 }: { size?: number }) {
  return <SvgXml xml={logo} width={size} height={size} />;
}

const rays = Array.from({ length: 33 }, (_, i) => {
  const h = Math.round(
    5 + Math.abs(Math.cos(i * 0.32) * Math.sin(i * 1.28)) * 32,
  );
  return '<path d="M' + (6 + i * 6) + ' ' + (104 - h) + 'v' + 2 * h + '"/>';
}).join('');
const art = `<svg viewBox="0 0 204 200">
<defs>
<linearGradient id="a" x1="0" y1="0" x2=".9" y2="1"><stop stop-color="#fffce2"/><stop offset=".34" stop-color="#ffc0e2"/><stop offset=".72" stop-color="#fa6097"/><stop offset="1" stop-color="#b0348e"/></linearGradient>
<linearGradient id="b" x1=".2" y1=".1" x2=".7" y2="1"><stop stop-color="#fff"/><stop offset=".34" stop-color="#ddd8ff"/><stop offset=".82" stop-color="#9581ff"/><stop offset="1" stop-color="#664be1"/></linearGradient>
<linearGradient id="c"><stop stop-color="#331c79"/><stop offset="1" stop-color="#8039be"/></linearGradient>
</defs>
<circle cx="102" cy="100" r="82" fill="#ffffff" opacity=".09"/>
<circle cx="102" cy="100" r="95" stroke="white" stroke-opacity=".2" fill="none"/>
<g stroke="#ffcbf2" stroke-width="2.7" stroke-linecap="round" opacity=".6">${rays}</g>
<g transform="rotate(-18 102 100)">
<path d="M39 113V94a63 63 0 0 1 126 0v19" stroke="#512395" stroke-width="22" fill="none"/>
<path d="M39 110V89a63 63 0 0 1 126 0v21" stroke="url(#b)" stroke-width="17" fill="none"/>
<path d="M48 54a63 63 0 0 1 101-10" fill="none" stroke="#fff" stroke-opacity=".7" stroke-width="3" stroke-linecap="round"/>
<g transform="rotate(-10 52 132)">
<rect x="28" y="97" width="40" height="67" rx="20" fill="url(#a)"/>
<rect x="46" y="95" width="29" height="72" rx="14" fill="url(#c)" stroke="#bc87ff" stroke-width="3"/>
<path d="M36 115v20" stroke="white" stroke-width="3" stroke-linecap="round" opacity=".6"/>
</g>
<g transform="rotate(10 149 130)">
<rect x="125" y="94" width="36" height="73" rx="17" fill="url(#c)" stroke="#b492ff" stroke-width="3"/>
<rect x="139" y="95" width="44" height="69" rx="21" fill="url(#a)"/>
<rect x="151" y="104" width="30" height="50" rx="15" fill="url(#b)"/>
<path d="M160 128v5m6-13v19m6-14v8" stroke="#693cae" stroke-width="3" stroke-linecap="round"/>
</g></g>
<path d="M166 10Q167 29 184 30Q167 32 166 49Q164 32 149 30Q164 28 166 10M27 49Q28 60 38 61Q28 62 27 72Q25 62 15 61Q25 60 27 49M128 156Q129 170 143 171Q129 172 128 187Q126 172 113 171Q126 170 128 156" fill="#fff4bb"/>
</svg>`;
export function Headphones({ size = 118 }: { size?: number }) {
  return <SvgXml xml={art} width={size} height={size} />;
}

const mic = `<svg viewBox="0 0 120 120">
<defs>
<linearGradient id="m" x1="0" y1="0" x2="1" y2="1"><stop stop-color="#F4F1FF"/><stop offset=".5" stop-color="#B9A6FF"/><stop offset="1" stop-color="#6C4BE8"/></linearGradient>
<linearGradient id="h" x1="0" y1="0" x2="1" y2="1"><stop stop-color="#FFD983"/><stop offset="1" stop-color="#E2852A"/></linearGradient>
<radialGradient id="r" cx=".5" cy=".5" r=".5"><stop stop-color="#FF4FD8" stop-opacity=".55"/><stop offset="1" stop-color="#FF4FD8" stop-opacity="0"/></radialGradient>
</defs>
<circle cx="60" cy="54" r="52" fill="url(#r)"/>
<rect x="40" y="12" width="40" height="62" rx="20" fill="url(#m)"/>
<g stroke="#5B3FD0" stroke-opacity=".35" stroke-width="2"><path d="M44 30h32M42 40h36M42 50h36M44 60h32"/></g>
<path d="M48 18c4-3 9-4 14-3" stroke="#fff" stroke-width="3" stroke-linecap="round" fill="none"/>
<path d="M30 52a30 30 0 0 0 60 0" stroke="url(#h)" stroke-width="6" stroke-linecap="round" fill="none"/>
<rect x="56" y="82" width="8" height="18" rx="3" fill="url(#h)"/>
<rect x="40" y="98" width="40" height="9" rx="4.5" fill="url(#h)"/>
<path d="M98 20l1.5 4 4 1.5-4 1.5-1.5 4-1.5-4-4-1.5 4-1.5zM18 70l1.2 3 3 1.2-3 1.2-1.2 3-1.2-3-3-1.2 3-1.2z" fill="#FFF4B8"/>
</svg>`;
export function MicArt({ size = 120 }: { size?: number }) {
  return <SvgXml xml={mic} width={size} height={size} />;
}

/* Gift artwork: matched by keyword in the gift name, else a wrapped box. */
const giftDefs = `<defs>
<linearGradient id="gold" x1="0" y1="0" x2="1" y2="1"><stop stop-color="#FFF3B8"/><stop offset=".45" stop-color="#FFC24D"/><stop offset="1" stop-color="#D97A1E"/></linearGradient>
<linearGradient id="pink" x1="0" y1="0" x2="1" y2="1"><stop stop-color="#FFB3D9"/><stop offset=".5" stop-color="#FF4F9A"/><stop offset="1" stop-color="#C21B6B"/></linearGradient>
<linearGradient id="red" x1="0" y1="0" x2="1" y2="1"><stop stop-color="#FF8FA3"/><stop offset=".55" stop-color="#F0264F"/><stop offset="1" stop-color="#99102F"/></linearGradient>
<linearGradient id="cyan" x1="0" y1="0" x2="1" y2="1"><stop stop-color="#E4FDFF"/><stop offset=".45" stop-color="#3FE0FF"/><stop offset="1" stop-color="#5B5BFF"/></linearGradient>
<linearGradient id="violet" x1="0" y1="0" x2="1" y2="1"><stop stop-color="#D9CCFF"/><stop offset=".5" stop-color="#8B5CFF"/><stop offset="1" stop-color="#4B2BC4"/></linearGradient>
<linearGradient id="green" x1="0" y1="0" x2="1" y2="1"><stop stop-color="#9BF5C9"/><stop offset="1" stop-color="#169B67"/></linearGradient>
<linearGradient id="gloss" x1="0" y1="0" x2="0" y2="1"><stop stop-color="#fff" stop-opacity=".7"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></linearGradient>
<radialGradient id="mane" cx=".5" cy=".5" r=".6"><stop stop-color="#FFB547"/><stop offset="1" stop-color="#C2561A"/></radialGradient>
<radialGradient id="maneHi" cx=".5" cy=".4" r=".7"><stop stop-color="#FFD27A"/><stop offset="1" stop-color="#E07A28"/></radialGradient>
<linearGradient id="fur" x1="0" y1="0" x2="1" y2="1"><stop stop-color="#FFD9A6"/><stop offset=".55" stop-color="#FFA45C"/><stop offset="1" stop-color="#E5722E"/></linearGradient>
<linearGradient id="jetbody" x1="0" y1="0" x2="0" y2="1"><stop stop-color="#FFFFFF"/><stop offset=".55" stop-color="#C9D3FF"/><stop offset="1" stop-color="#7F8FD6"/></linearGradient>
</defs>`;
const gifts: [RegExp, string][] = [
  [
    /lion|tiger|king of/,
    `<circle cx="79.0" cy="52.0" r="14" fill="url(#mane)"/><circle cx="75.1" cy="66.5" r="14" fill="url(#mane)"/><circle cx="64.5" cy="77.1" r="14" fill="url(#mane)"/><circle cx="50.0" cy="81.0" r="14" fill="url(#mane)"/><circle cx="35.5" cy="77.1" r="14" fill="url(#mane)"/><circle cx="24.9" cy="66.5" r="14" fill="url(#mane)"/><circle cx="21.0" cy="52.0" r="14" fill="url(#mane)"/><circle cx="24.9" cy="37.5" r="14" fill="url(#mane)"/><circle cx="35.5" cy="26.9" r="14" fill="url(#mane)"/><circle cx="50.0" cy="23.0" r="14" fill="url(#mane)"/><circle cx="64.5" cy="26.9" r="14" fill="url(#mane)"/><circle cx="75.1" cy="37.5" r="14" fill="url(#mane)"/><circle cx="71.3" cy="57.7" r="11" fill="url(#maneHi)"/><circle cx="65.6" cy="67.6" r="11" fill="url(#maneHi)"/><circle cx="55.7" cy="73.3" r="11" fill="url(#maneHi)"/><circle cx="44.3" cy="73.3" r="11" fill="url(#maneHi)"/><circle cx="34.4" cy="67.6" r="11" fill="url(#maneHi)"/><circle cx="28.7" cy="57.7" r="11" fill="url(#maneHi)"/><circle cx="28.7" cy="46.3" r="11" fill="url(#maneHi)"/><circle cx="34.4" cy="36.4" r="11" fill="url(#maneHi)"/><circle cx="44.3" cy="30.7" r="11" fill="url(#maneHi)"/><circle cx="55.7" cy="30.7" r="11" fill="url(#maneHi)"/><circle cx="65.6" cy="36.4" r="11" fill="url(#maneHi)"/><circle cx="71.3" cy="46.3" r="11" fill="url(#maneHi)"/>
<circle cx="31" cy="30" r="8" fill="url(#gold)" stroke="#B8650F" stroke-width="1.5"/><circle cx="69" cy="30" r="8" fill="url(#gold)" stroke="#B8650F" stroke-width="1.5"/>
<circle cx="31" cy="30" r="4" fill="#E88A3A"/><circle cx="69" cy="30" r="4" fill="#E88A3A"/>
<ellipse cx="50" cy="55" rx="22" ry="21" fill="url(#gold)"/>
<ellipse cx="50" cy="66" rx="13" ry="9" fill="#FFF1CF"/>
<ellipse cx="41" cy="50" rx="4" ry="5" fill="#2A1A0A"/><ellipse cx="59" cy="50" rx="4" ry="5" fill="#2A1A0A"/>
<circle cx="42.4" cy="48.2" r="1.5" fill="#fff"/><circle cx="60.4" cy="48.2" r="1.5" fill="#fff"/>
<path d="M35 43c3-3 8-3 10 0M55 43c2-3 7-3 10 0" stroke="#9A4B12" stroke-width="2" stroke-linecap="round" fill="none"/>
<path d="M44 60h12l-6 6z" fill="#7A3B1A"/>
<path d="M50 66v4M50 70c-3 3-7 3-9 0M50 70c3 3 7 3 9 0" stroke="#7A3B1A" stroke-width="2" stroke-linecap="round" fill="none"/>
<path d="M36 66h-12M36 69l-11 3M64 66h12M64 69l11 3" stroke="#9A4B12" stroke-width="1.4" stroke-linecap="round" opacity=".7"/>
<path d="M36 40c6-6 22-6 28 0" stroke="#fff" stroke-opacity=".45" stroke-width="2.5" fill="none" stroke-linecap="round"/>`,
  ],
  [
    /wagon|carriage/,
    `<rect x="8" y="34" width="84" height="38" rx="6" fill="url(#violet)"/>
<rect x="8" y="34" width="84" height="8" rx="4" fill="url(#pink)"/>
<rect x="16" y="46" width="14" height="12" rx="3" fill="url(#cyan)"/><rect x="36" y="46" width="14" height="12" rx="3" fill="url(#cyan)"/><rect x="56" y="46" width="14" height="12" rx="3" fill="url(#cyan)"/><rect x="74" y="46" width="12" height="12" rx="3" fill="url(#cyan)"/>
<path d="M12 64h76" stroke="#fff" stroke-opacity=".45" stroke-width="2.5" stroke-linecap="round"/>
<circle cx="24" cy="76" r="7" fill="#1C1630" stroke="url(#gold)" stroke-width="2.5"/><circle cx="76" cy="76" r="7" fill="#1C1630" stroke="url(#gold)" stroke-width="2.5"/>`,
  ],
  [
    /train|metro|rail/,
    `<rect x="10" y="30" width="38" height="42" rx="5" fill="url(#violet)"/>
<rect x="44" y="40" width="44" height="32" rx="6" fill="url(#pink)"/>
<rect x="62" y="24" width="10" height="18" rx="2" fill="#3A2F6B"/><path d="M58 22h18l-3 5H61z" fill="url(#gold)"/>
<rect x="16" y="36" width="12" height="12" rx="3" fill="url(#cyan)"/><rect x="31" y="36" width="12" height="12" rx="3" fill="url(#cyan)"/>
<path d="M88 58l8 14H84z" fill="url(#gold)"/><circle cx="86" cy="50" r="4" fill="#FFF3B8" stroke="url(#gold)" stroke-width="2"/>
<path d="M14 60h70" stroke="#fff" stroke-opacity=".5" stroke-width="2.5" stroke-linecap="round"/>
<circle cx="22" cy="76" r="8" fill="#1C1630" stroke="url(#gold)" stroke-width="2.5"/><circle cx="44" cy="76" r="8" fill="#1C1630" stroke="url(#gold)" stroke-width="2.5"/><circle cx="68" cy="77" r="7" fill="#1C1630" stroke="url(#gold)" stroke-width="2.5"/>
<path d="M22 76h46" stroke="url(#gold)" stroke-width="2.5"/>`,
  ],
  [
    /jet|plane|airplane|flight/,
    `<path d="M58 66L40 92h10l24-24z" fill="url(#violet)"/>
<path d="M54 40L36 14h10l22 24z" fill="url(#violet)"/>
<path d="M8 52c0-6 6-10 14-10h52c10 0 20 4 24 10-4 6-14 10-24 10H22c-8 0-14-4-14-10z" fill="url(#jetbody)" stroke="#5A6BB0" stroke-width="1.2"/>
<path d="M76 44c8 1 14 4 18 8H74z" fill="url(#cyan)" stroke="#fff" stroke-width="1"/>
<path d="M10 44L4 28h10l12 14z" fill="url(#pink)"/>
<path d="M30 50h36" stroke="#fff" stroke-opacity=".6" stroke-width="2.4" stroke-linecap="round"/>
<circle cx="36" cy="55" r="2" fill="#5B5BFF"/><circle cx="44" cy="55" r="2" fill="#5B5BFF"/><circle cx="52" cy="55" r="2" fill="#5B5BFF"/><circle cx="60" cy="55" r="2" fill="#5B5BFF"/>
<path d="M8 52c-4-2-6-3-8-2 2 2 4 3 8 2z" fill="url(#gold)"/>`,
  ],
  [
    /car|ferrari|lambo|supercar|drive/,
    `<path d="M6 66c0-6 4-10 10-11l14-3 14-12c4-3 8-4 12-4h12c6 0 10 2 14 6l8 9c6 1 10 5 10 10v6H6z" fill="url(#red)" stroke="#7A0F2A" stroke-width="1.2"/>
<path d="M36 52l10-9c3-2 6-3 9-3h4v12z" fill="url(#cyan)"/><path d="M62 40h6c4 0 7 2 9 4l6 8H62z" fill="url(#cyan)"/>
<path d="M14 60h70" stroke="#fff" stroke-opacity=".45" stroke-width="2" stroke-linecap="round"/>
<path d="M88 58h6v4h-6z" fill="url(#gold)"/><path d="M6 60h4v4H6z" fill="#FF3D3D"/>
<circle cx="26" cy="72" r="10" fill="#1C1630"/><circle cx="26" cy="72" r="5" fill="url(#gold)"/>
<circle cx="76" cy="72" r="10" fill="#1C1630"/><circle cx="76" cy="72" r="5" fill="url(#gold)"/>
<path d="M44 46c6-4 14-5 18-4" stroke="#fff" stroke-opacity=".7" stroke-width="2" stroke-linecap="round" fill="none"/>`,
  ],
  [
    /cat|kitty|kitten|meow/,
    `<path d="M20 44L24 12 44 30z" fill="url(#fur)"/><path d="M80 44L76 12 56 30z" fill="url(#fur)"/>
<path d="M25 36l2-16 11 11z" fill="#FFB3C7"/><path d="M75 36l-2-16-11 11z" fill="#FFB3C7"/>
<ellipse cx="50" cy="55" rx="33" ry="29" fill="url(#fur)"/>
<path d="M44 28l2 9M50 26v10M56 28l-2 9" stroke="#D9692B" stroke-width="3" stroke-linecap="round"/>
<path d="M18 52l9 2M18 60l9-1M82 52l-9 2M82 60l-9-1" stroke="#D9692B" stroke-width="3" stroke-linecap="round"/>
<ellipse cx="50" cy="66" rx="16" ry="12" fill="#FFF4E6"/>
<ellipse cx="37" cy="50" rx="7" ry="8" fill="#2B2350"/><ellipse cx="63" cy="50" rx="7" ry="8" fill="#2B2350"/>
<ellipse cx="37" cy="51" rx="5" ry="6" fill="url(#cyan)"/><ellipse cx="63" cy="51" rx="5" ry="6" fill="url(#cyan)"/>
<ellipse cx="37" cy="51" rx="2" ry="5" fill="#1A1238"/><ellipse cx="63" cy="51" rx="2" ry="5" fill="#1A1238"/>
<circle cx="39.5" cy="47.5" r="2" fill="#fff"/><circle cx="65.5" cy="47.5" r="2" fill="#fff"/>
<path d="M46 60h8l-4 4z" fill="#FF6F9A"/>
<path d="M50 64c-2 4-6 5-8 2M50 64c2 4 6 5 8 2" stroke="#8A4A2A" stroke-width="1.8" stroke-linecap="round" fill="none"/>
<path d="M34 64h-16M34 68l-15 4M66 64h16M66 68l15 4" stroke="#fff" stroke-width="1.4" stroke-linecap="round" opacity=".85"/>
<ellipse cx="28" cy="62" rx="5" ry="3" fill="#FF8FB1" opacity=".5"/><ellipse cx="72" cy="62" rx="5" ry="3" fill="#FF8FB1" opacity=".5"/>`,
  ],
  [
    /rose|flower|bouquet/,
    `<path d="M50 52c2 14-1 26-4 36" stroke="url(#green)" stroke-width="5" stroke-linecap="round" fill="none"/>
<path d="M48 70c-10-8-20-6-24-1 8 4 16 5 24 1zM51 78c9-6 18-4 21 1-7 3-15 3-21-1z" fill="url(#green)"/>
<circle cx="50" cy="34" r="22" fill="url(#red)"/>
<path d="M36 30c4-10 22-12 28 0-6-4-18-5-28 0zM38 40c6 6 18 6 24 0-4 10-20 10-24 0z" fill="#FFC2CF" opacity=".55"/>
<path d="M44 26c4-4 10-4 13 1-5-1-9-1-13-1z" fill="url(#gloss)"/>`,
  ],
  [
    /crown|king|queen|royal/,
    `<path d="M16 70l-4-38 20 16 18-26 18 26 20-16-4 38z" fill="url(#gold)" stroke="#B8650F" stroke-width="2" stroke-linejoin="round"/>
<rect x="16" y="70" width="68" height="12" rx="4" fill="url(#gold)" stroke="#B8650F" stroke-width="2"/>
<circle cx="50" cy="56" r="7" fill="url(#red)"/><circle cx="30" cy="60" r="4.5" fill="url(#cyan)"/><circle cx="70" cy="60" r="4.5" fill="url(#cyan)"/>
<circle cx="12" cy="31" r="4" fill="url(#gold)"/><circle cx="50" cy="21" r="5" fill="url(#gold)"/><circle cx="88" cy="31" r="4" fill="url(#gold)"/>
<path d="M22 66c14-6 42-6 56 0" stroke="#fff" stroke-opacity=".5" stroke-width="2.5" fill="none" stroke-linecap="round"/>`,
  ],
  [
    /vinyl|record|music|song|disc/,
    `<circle cx="50" cy="50" r="38" fill="#17122E"/>
<circle cx="50" cy="50" r="33" fill="none" stroke="#3A2F6B" stroke-width="1.5"/><circle cx="50" cy="50" r="27" fill="none" stroke="#3A2F6B" stroke-width="1.5"/><circle cx="50" cy="50" r="21" fill="none" stroke="#3A2F6B" stroke-width="1.5"/>
<path d="M22 34a34 34 0 0 1 22-18" stroke="url(#cyan)" stroke-width="4" stroke-linecap="round" fill="none"/>
<path d="M78 66a34 34 0 0 1-22 18" stroke="url(#pink)" stroke-width="4" stroke-linecap="round" fill="none"/>
<circle cx="50" cy="50" r="13" fill="url(#pink)"/><circle cx="50" cy="50" r="3" fill="#17122E"/>`,
  ],
  [
    /heart|love|kiss/,
    `<path d="M50 84C20 64 12 48 14 34c2-14 18-22 30-14 3 2 5 5 6 7 1-2 3-5 6-7 12-8 28 0 30 14 2 14-6 30-36 50z" fill="url(#pink)"/>
<path d="M26 30c4-6 12-7 16-3-6 0-11 2-16 8z" fill="url(#gloss)"/>`,
  ],
  [
    /star|super|shine/,
    `<path d="M50 10l11 25 27 3-20 18 6 27-24-14-24 14 6-27-20-18 27-3z" fill="url(#gold)" stroke="#B8650F" stroke-width="2" stroke-linejoin="round"/>
<path d="M41 34l9-18 5 12z" fill="url(#gloss)"/>`,
  ],
  [
    /diamond|gem|jewel|ring/,
    `<path d="M22 36l14-16h28l14 16-28 46z" fill="url(#cyan)" stroke="#3B49D6" stroke-width="2" stroke-linejoin="round"/>
<path d="M22 36h56M36 20l6 16 8-16 8 16 6-16M42 36l8 46 8-46" stroke="#fff" stroke-opacity=".55" stroke-width="1.6" fill="none" stroke-linejoin="round"/>`,
  ],
  [
    /rocket|space|launch/,
    `<path d="M50 10c16 10 22 30 16 54H34C28 40 34 20 50 10z" fill="url(#violet)"/>
<circle cx="50" cy="36" r="8" fill="url(#cyan)" stroke="#fff" stroke-width="2"/>
<path d="M34 50l-12 16h14zM66 50l12 16H64z" fill="url(#pink)"/>
<path d="M40 64c2 10 6 16 10 22 4-6 8-12 10-22z" fill="url(#gold)"/>`,
  ],
  [
    /cake|birthday|party/,
    `<rect x="18" y="50" width="64" height="30" rx="8" fill="url(#pink)"/>
<rect x="26" y="34" width="48" height="20" rx="7" fill="url(#violet)"/>
<path d="M18 60c8 6 16 6 21 0 6 6 16 6 22 0 6 6 14 6 21 0" stroke="#fff" stroke-opacity=".6" stroke-width="3" fill="none"/>
<rect x="47" y="18" width="6" height="16" rx="2" fill="url(#gold)"/><path d="M50 8c4 5 4 8 0 10-4-2-4-5 0-10z" fill="#FFB347"/>`,
  ],
];
const box = `<rect x="16" y="40" width="68" height="44" rx="8" fill="url(#violet)"/>
<rect x="12" y="30" width="76" height="16" rx="6" fill="url(#pink)"/>
<rect x="45" y="30" width="10" height="54" fill="url(#gold)"/>
<path d="M50 30c-6-14-24-16-22-4 2 6 14 6 22 4zM50 30c6-14 24-16 22-4-2 6-14 6-22 4z" fill="url(#gold)"/>
<path d="M20 50h22" stroke="#fff" stroke-opacity=".4" stroke-width="3" stroke-linecap="round"/>`;
const giftCache = new Map<string, string>();
export function GiftArt({ name, size = 56 }: { name: string; size?: number }) {
  const key = name.toLowerCase();
  let xml = giftCache.get(key);
  if (!xml) {
    const body = gifts.find(([re]) => re.test(key))?.[1] || box;
    xml = `<svg viewBox="0 0 100 100">${giftDefs}${body}</svg>`;
    giftCache.set(key, xml);
  }
  return <SvgXml xml={xml} width={size} height={size} />;
}
