// Bespoke 2.5D Isometric Classic QQ-Farm Courtyard Scene Renderer (Zero Unicode Emojis)
// Unified Homestead ("田塘一院"): sky/weather, hills, farmhouse, fence, interactive well,
// live corner pond with swimming fish, 4x3 extruded isometric soil plots, and 12 placeable 2.5D props.

import { cropSvg, fishInnerGroup, eventSvg } from './art.mjs';

const ORIGIN_X = 414;
const ORIGIN_Y = 208;
const TILE_HW = 60;
const TILE_HH = 30.5;
const STEP_X = 72;
const STEP_Y = 36.5;

function esc(s) {
  return String(s ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function fmtSecShort(sec) {
  const s = Math.max(0, Math.ceil(Number(sec) || 0));
  if (s < 60) return `${s}s`;
  const m = Math.floor(s / 60);
  const r = s % 60;
  return r > 0 ? `${m}m${String(r).padStart(2, '0')}s` : `${m}m`;
}

function getBackdropPalette(backdropId, weatherId, isDark) {
  if (isDark) {
    const nightMap = {
      meadow: { skyTop: '#101d2b', skyBot: '#1f3642', hillFar: '#1c3834', hillMid: '#244a3c', lawnTop: '#264d36', lawnBot: '#1b3828', path: '#5c5848' },
      sakura: { skyTop: '#19162b', skyBot: '#302540', hillFar: '#3a2b45', hillMid: '#2f453f', lawnTop: '#2c4a3a', lawnBot: '#1e352b', path: '#6a5b58' },
      jiangnan: { skyTop: '#0e1e26', skyBot: '#1e3840', hillFar: '#22414a', hillMid: '#214542', lawnTop: '#22473c', lawnBot: '#17332d', path: '#586361' },
      autumn: { skyTop: '#1d1826', skyBot: '#382a29', hillFar: '#4f3524', hillMid: '#5c4124', lawnTop: '#454225', lawnBot: '#302e1a', path: '#6b5a44' },
    };
    return nightMap[backdropId] || nightMap.meadow;
  }

  const base = {
    meadow: { skyTop: '#8ccdf2', skyBot: '#daf0f8', hillFar: '#8bc496', hillMid: '#6db56e', lawnTop: '#82c86b', lawnBot: '#5ca350', path: '#d9c59e' },
    sakura: { skyTop: '#a6ccf0', skyBot: '#fce3ec', hillFar: '#df9fb8', hillMid: '#8ec47e', lawnTop: '#8ecc74', lawnBot: '#67ab58', path: '#e0ccb4' },
    jiangnan: { skyTop: '#9fc6d1', skyBot: '#e3f0ee', hillFar: '#7fa8ad', hillMid: '#69a18e', lawnTop: '#76b888', lawnBot: '#51946a', path: '#c9cfd1' },
    autumn: { skyTop: '#96c0e0', skyBot: '#fae7c8', hillFar: '#d99852', hillMid: '#c48337', lawnTop: '#b0b85a', lawnBot: '#869440', path: '#d9be92' },
  }[backdropId] || {
    skyTop: '#8ccdf2', skyBot: '#daf0f8', hillFar: '#8bc496', hillMid: '#6db56e', lawnTop: '#82c86b', lawnBot: '#5ca350', path: '#d9c59e',
  };

  if (weatherId === 'rainy') {
    return { ...base, skyTop: '#6b8ea3', skyBot: '#b6ccd4', hillFar: '#6d918b' };
  }
  if (weatherId === 'cloudy') {
    return { ...base, skyTop: '#9bbad0', skyBot: '#dce8ee' };
  }
  return base;
}

function renderSkyAndBackdrop(backdropId, weatherId, isDark, thinkingOn) {
  const p = getBackdropPalette(backdropId, weatherId, isDark);
  const cloudFill = isDark ? 'rgba(180,205,222,0.22)' : weatherId === 'rainy' ? 'rgba(195,212,222,0.72)' : 'rgba(255,255,255,0.84)';
  const cloudDur1 = thinkingOn ? '28s' : '44s';
  const cloudDur2 = thinkingOn ? '36s' : '58s';

  const celestial = isDark
    ? `
      <g>
        <circle cx="842" cy="48" r="19" fill="#f5e3a4" opacity="0.92"/>
        <circle cx="851" cy="43" r="16" fill="${p.skyTop}"/>
        <g fill="#fff8d6" opacity="0.72">
          <circle cx="110" cy="30" r="1.5"/><circle cx="242" cy="22" r="1.8"/><circle cx="385" cy="36" r="1.3"/>
          <circle cx="520" cy="24" r="1.7"/><circle cx="670" cy="34" r="1.4"/><circle cx="760" cy="20" r="1.6"/>
          <circle cx="912" cy="28" r="1.4"/><circle cx="315" cy="54" r="1.2"/><circle cx="608" cy="52" r="1.3"/>
        </g>
      </g>
    `
    : weatherId === 'rainy'
      ? ''
      : `
        <g>
          <circle cx="845" cy="48" r="32" fill="#ffe68c" opacity="0.28"/>
          <circle cx="845" cy="48" r="19" fill="#ffd966" opacity="0.92"/>
        </g>
      `;

  const rainbow = weatherId === 'rainbow'
    ? `
      <g opacity="${isDark ? '0.42' : '0.68'}">
        <path d="M180 175 A300 220 0 0 1 780 175" fill="none" stroke="#f06e6e" stroke-width="7"/>
        <path d="M187 175 A293 213 0 0 1 773 175" fill="none" stroke="#f5b352" stroke-width="7"/>
        <path d="M194 175 A286 206 0 0 1 766 175" fill="none" stroke="#f7e268" stroke-width="7"/>
        <path d="M201 175 A279 199 0 0 1 759 175" fill="none" stroke="#75cf78" stroke-width="7"/>
        <path d="M208 175 A272 192 0 0 1 752 175" fill="none" stroke="#6cc2eb" stroke-width="7"/>
        <path d="M215 175 A265 185 0 0 1 745 175" fill="none" stroke="#a68bf0" stroke-width="7"/>
      </g>
    `
    : '';

  // Backdrop-specific scenic details on the horizon hills
  let backdropDetails = '';
  if (backdropId === 'sakura') {
    const pink1 = isDark ? '#b86888' : '#f5a3be';
    const pink2 = isDark ? '#d17b9c' : '#fbc2d5';
    backdropDetails = `
      <g opacity="0.92">
        <path d="M52 162v-14M375 148v-14M582 146v-14M922 154v-14" stroke="#6b4b3e" stroke-width="3.2" stroke-linecap="round"/>
        <circle cx="52" cy="138" r="18" fill="${pink1}"/><circle cx="66" cy="144" r="13" fill="${pink2}"/>
        <circle cx="375" cy="126" r="16" fill="${pink1}"/><circle cx="390" cy="131" r="12" fill="${pink2}"/>
        <circle cx="582" cy="124" r="17" fill="${pink1}"/><circle cx="568" cy="130" r="12" fill="${pink2}"/>
        <circle cx="922" cy="132" r="16" fill="${pink1}"/><circle cx="908" cy="138" r="11" fill="${pink2}"/>
      </g>
      <g fill="#ffd9e6" opacity="${isDark ? '0.5' : '0.82'}">
        <ellipse cx="260" cy="95" rx="3.2" ry="1.8" transform="rotate(24 260 95)">
          <animateTransform attributeName="transform" type="translate" values="0 0; 38 65; 72 135" dur="8s" repeatCount="indefinite"/>
          <animate attributeName="opacity" values="0;0.85;0" dur="8s" repeatCount="indefinite"/>
        </ellipse>
        <ellipse cx="640" cy="82" rx="3" ry="1.6" transform="rotate(-18 640 82)">
          <animateTransform attributeName="transform" type="translate" values="0 0; -34 72; -60 142" dur="9.5s" repeatCount="indefinite"/>
          <animate attributeName="opacity" values="0;0.8;0" dur="9.5s" repeatCount="indefinite"/>
        </ellipse>
      </g>
    `;
  } else if (backdropId === 'jiangnan') {
    const wall = isDark ? '#728287' : '#edf2f0';
    const roof = isDark ? '#2d3b42' : '#4a5d66';
    backdropDetails = `
      <g opacity="0.88">
        <rect x="355" y="128" width="28" height="18" fill="${wall}"/><polygon points="351,129 369,118 387,129" fill="${roof}"/>
        <rect x="385" y="132" width="22" height="15" fill="${wall}"/><polygon points="382,133 396,124 410,133" fill="${roof}"/>
        <rect x="572" y="126" width="32" height="20" fill="${wall}"/><polygon points="568,127 588,115 608,127" fill="${roof}"/>
        <path d="M50 156 Q80 130 110 156" stroke="${isDark ? '#3a6658' : '#5fa382'}" stroke-width="4" fill="none" opacity="0.6"/>
        <ellipse cx="480" cy="146" rx="180" ry="10" fill="rgba(255,255,255,${isDark ? '0.07' : '0.26'})"/>
      </g>
    `;
  } else if (backdropId === 'autumn') {
    const map1 = isDark ? '#8f4620' : '#d9622b';
    const map2 = isDark ? '#ab6922' : '#eb9b38';
    backdropDetails = `
      <g opacity="0.92">
        <path d="M56 160v-14M378 148v-14M590 146v-14M920 152v-14" stroke="#5e3e24" stroke-width="3.2" stroke-linecap="round"/>
        <circle cx="56" cy="138" r="17" fill="${map1}"/><circle cx="70" cy="143" r="12" fill="${map2}"/>
        <circle cx="378" cy="126" r="16" fill="${map2}"/><circle cx="392" cy="131" r="12" fill="${map1}"/>
        <circle cx="590" cy="125" r="17" fill="${map1}"/><circle cx="576" cy="132" r="12" fill="${map2}"/>
        <circle cx="920" cy="132" r="15" fill="${map2}"/>
      </g>
    `;
  } else {
    const tr1 = isDark ? '#29573b' : '#4fa156';
    const tr2 = isDark ? '#346b46' : '#6cc268';
    backdropDetails = `
      <g opacity="0.9">
        <path d="M52 162v-13M372 149v-13M586 147v-13M922 155v-13" stroke="#6b4e34" stroke-width="3" stroke-linecap="round"/>
        <circle cx="52" cy="140" r="17" fill="${tr1}"/><circle cx="67" cy="145" r="12" fill="${tr2}"/>
        <circle cx="372" cy="129" r="15" fill="${tr1}"/><circle cx="386" cy="133" r="11" fill="${tr2}"/>
        <circle cx="586" cy="127" r="16" fill="${tr1}"/><circle cx="573" cy="133" r="11" fill="${tr2}"/>
        <circle cx="922" cy="136" r="15" fill="${tr2}"/>
      </g>
    `;
  }

  return `
    <defs>
      <linearGradient id="fsSky" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stop-color="${p.skyTop}"/>
        <stop offset="100%" stop-color="${p.skyBot}"/>
      </linearGradient>
      <linearGradient id="fsLawn" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stop-color="${p.lawnTop}"/>
        <stop offset="100%" stop-color="${p.lawnBot}"/>
      </linearGradient>
      <radialGradient id="fsPondGrad" cx="42%" cy="35%" r="65%">
        <stop offset="0%" stop-color="${isDark ? '#2b7a8c' : '#56bfd1'}"/>
        <stop offset="100%" stop-color="${isDark ? '#123e4d' : '#25768c'}"/>
      </radialGradient>
      <radialGradient id="fsLanternGlow" cx="50%" cy="50%" r="50%">
        <stop offset="0%" stop-color="rgba(255,220,120,0.68)"/>
        <stop offset="100%" stop-color="rgba(255,200,90,0)"/>
      </radialGradient>
    </defs>

    <!-- Sky -->
    <rect x="0" y="0" width="960" height="170" fill="url(#fsSky)"/>
    <g transform="translate(0, -10)">${celestial}</g>
    <g transform="translate(0, -24)">${rainbow}</g>

    <!-- Drifting clouds -->
    <g fill="${cloudFill}" transform="translate(0, -12)">
      <g>
        <animateTransform attributeName="transform" type="translate" values="-80 0; 980 0" dur="${cloudDur1}" repeatCount="indefinite"/>
        <ellipse cx="0" cy="54" rx="40" ry="14"/><circle cx="-16" cy="46" r="15"/><circle cx="10" cy="44" r="18"/>
      </g>
      <g opacity="0.82">
        <animateTransform attributeName="transform" type="translate" values="980 0; -90 0" dur="${cloudDur2}" repeatCount="indefinite"/>
        <ellipse cx="0" cy="84" rx="34" ry="11"/><circle cx="-12" cy="77" r="12"/><circle cx="12" cy="76" r="14"/>
      </g>
    </g>

    <!-- Far & mid rolling hills -->
    <g transform="translate(0, -24)">
      <path d="M0 166 Q160 112 340 152 T690 144 T960 158 V210 H0 Z" fill="${p.hillFar}"/>
      <path d="M0 176 Q220 132 460 162 T960 164 V215 H0 Z" fill="${p.hillMid}"/>
      ${backdropDetails}
    </g>

    <!-- Main isometric courtyard lawn -->
    <rect x="0" y="142" width="960" height="326" fill="url(#fsLawn)"/>

    <!-- Soft terrain highlights & courtyard stone stepping path -->
    <ellipse cx="450" cy="306" rx="360" ry="138" fill="rgba(255,255,255,${isDark ? '0.03' : '0.09'})"/>
    <g fill="${p.path}" opacity="${isDark ? '0.58' : '0.82'}">
      <ellipse cx="220" cy="216" rx="20" ry="8" transform="rotate(14 220 216)"/>
      <ellipse cx="254" cy="236" rx="17" ry="7.5" transform="rotate(18 254 236)"/>
      <ellipse cx="170" cy="310" rx="16" ry="7" transform="rotate(-18 170 310)"/>
      <ellipse cx="162" cy="390" rx="18" ry="7.5" transform="rotate(-12 162 390)"/>
      <ellipse cx="210" cy="426" rx="20" ry="8" transform="rotate(-8 210 426)"/>
      <ellipse cx="264" cy="452" rx="23" ry="8.5" transform="rotate(-6 264 452)"/>
    </g>
    <!-- Subtle grass tufts -->
    <g stroke="${isDark ? '#3a6e4c' : '#4a8f43'}" stroke-width="1.5" stroke-linecap="round" opacity="0.45">
      <path d="M44 250l-3-7m3 7l4-6M915 364l-3-7m3 7l4-6M546 448l-3-7m3 7l4-6M742 444l-3-7m3 7l4-6M358 164l-2-6m2 6l3-5"/>
    </g>
  `;
}

function renderFence(fenceId, isDark) {
  const strokeWood = isDark ? '#6e4c2b' : '#966335';
  const fillWood = isDark ? '#8a623c' : '#b8824d';
  const makeLine = (x1, y1, x2, y2, count) => {
    const parts = [];
    for (let i = 0; i <= count; i++) {
      const t = i / count;
      const x = x1 + (x2 - x1) * t;
      const y = y1 + (y2 - y1) * t;
      if (fenceId === 'white') {
        parts.push(`<path d="M${(x - 3.5).toFixed(1)} ${(y - 16).toFixed(1)} L${x.toFixed(1)} ${(y - 22).toFixed(1)} L${(x + 3.5).toFixed(1)} ${(y - 16).toFixed(1)} V${y.toFixed(1)} H${(x - 3.5).toFixed(1)} Z" fill="${isDark ? '#ced9d3' : '#f8faf6'}" stroke="${isDark ? '#7b8c82' : '#aab8b0'}" stroke-width="1"/>`);
      } else if (fenceId === 'bamboo') {
        parts.push(`<line x1="${x.toFixed(1)}" y1="${(y - 21).toFixed(1)}" x2="${x.toFixed(1)}" y2="${y.toFixed(1)}" stroke="${isDark ? '#4a8c57' : '#5aa665'}" stroke-width="4.2" stroke-linecap="round"/>`);
        parts.push(`<line x1="${(x - 2).toFixed(1)}" y1="${(y - 12).toFixed(1)}" x2="${(x + 2).toFixed(1)}" y2="${(y - 12).toFixed(1)}" stroke="#d9b66a" stroke-width="1.8"/>`);
      } else if (fenceId === 'wrought') {
        parts.push(`<line x1="${x.toFixed(1)}" y1="${(y - 20).toFixed(1)}" x2="${x.toFixed(1)}" y2="${y.toFixed(1)}" stroke="${isDark ? '#66747d' : '#3d474d'}" stroke-width="2.2"/>`);
        parts.push(`<circle cx="${x.toFixed(1)}" cy="${(y - 21.5).toFixed(1)}" r="2" fill="#e0b243"/>`);
      } else {
        parts.push(`<rect x="${(x - 3.2).toFixed(1)}" y="${(y - 20).toFixed(1)}" width="6.4" height="20" rx="1.4" fill="${fillWood}" stroke="${strokeWood}" stroke-width="1"/>`);
      }
    }
    const railColor =
      fenceId === 'white'
        ? (isDark ? '#c0ccc6' : '#eff3ee')
        : fenceId === 'bamboo'
          ? (isDark ? '#589e64' : '#70bd79')
          : fenceId === 'wrought'
            ? (isDark ? '#59666e' : '#384247')
            : fillWood;
    const railStroke =
      fenceId === 'white'
        ? (isDark ? '#7b8c82' : '#aebdb5')
        : fenceId === 'bamboo'
          ? '#3b7345'
          : fenceId === 'wrought'
            ? '#22282b'
            : strokeWood;
    return `
      <line x1="${x1}" y1="${y1 - 14}" x2="${x2}" y2="${y2 - 14}" stroke="${railColor}" stroke-width="3.6" stroke-linecap="round"/>
      <line x1="${x1}" y1="${y1 - 6}" x2="${x2}" y2="${y2 - 6}" stroke="${railColor}" stroke-width="3.6" stroke-linecap="round"/>
      <line x1="${x1}" y1="${y1 - 14}" x2="${x2}" y2="${y2 - 14}" stroke="${railStroke}" stroke-width="0.9" opacity="0.55"/>
      ${parts.join('')}
    `;
  };

  return `
    <g class="farm-fence" opacity="0.94">
      <!-- Back horizon ridge fence -->
      ${makeLine(312, 144, 668, 144, 11)}
      <!-- Left meadow boundary fence -->
      ${makeLine(22, 206, 22, 416, 7)}
      <!-- Front-left gate wing -->
      ${makeLine(22, 418, 142, 456, 4)}
    </g>
  `;
}

function renderFarmhouse(houseId, isDark, thinkingOn) {
  const winFill = isDark ? '#ffda75' : '#fff0b8';
  const winGlow = isDark
    ? '<circle cx="200" cy="186" r="42" fill="url(#fsLanternGlow)" opacity="0.55"/>'
    : '';
  const smokeDur = thinkingOn ? '3.4s' : '6.2s';
  const chimneySmoke = `
    <g fill="rgba(255,255,255,${isDark ? '0.26' : '0.52'})">
      <circle cx="238" cy="108" r="5">
        <animate attributeName="cy" values="112;74" dur="${smokeDur}" repeatCount="indefinite"/>
        <animate attributeName="cx" values="238;252" dur="${smokeDur}" repeatCount="indefinite"/>
        <animate attributeName="r" values="4;11" dur="${smokeDur}" repeatCount="indefinite"/>
        <animate attributeName="opacity" values="0.65;0" dur="${smokeDur}" repeatCount="indefinite"/>
      </circle>
      <circle cx="242" cy="96" r="4">
        <animate attributeName="cy" values="108;68" dur="${smokeDur}" begin="1.7s" repeatCount="indefinite"/>
        <animate attributeName="cx" values="240;258" dur="${smokeDur}" begin="1.7s" repeatCount="indefinite"/>
        <animate attributeName="r" values="3.5;10" dur="${smokeDur}" begin="1.7s" repeatCount="indefinite"/>
        <animate attributeName="opacity" values="0.58;0" dur="${smokeDur}" begin="1.7s" repeatCount="indefinite"/>
      </circle>
    </g>
  `;

  if (houseId === 'redbrick') {
    return `
      <g class="farm-house">
        <ellipse cx="192" cy="222" rx="88" ry="20" fill="rgba(18,32,16,0.22)"/>
        ${winGlow}
        ${chimneySmoke}
        <!-- Chimney -->
        <rect x="228" y="106" width="16" height="32" fill="#a8493b" stroke="#6b281e" stroke-width="1.4"/>
        <!-- Main 2.5D walls -->
        <polygon points="122,166 196,196 196,226 122,196" fill="#f0d9b8" stroke="#8f6342" stroke-width="1.4"/>
        <polygon points="196,196 266,168 266,198 196,226" fill="#deb98c" stroke="#8f6342" stroke-width="1.4"/>
        <!-- Red tile pitched roof -->
        <polygon points="110,164 196,118 206,194 110,164" fill="#d45242" stroke="#872a1f" stroke-width="1.5"/>
        <polygon points="196,118 278,162 206,194" fill="#b83f32" stroke="#872a1f" stroke-width="1.5"/>
        <path d="M132 158 L196 124 L256 156" stroke="#f08978" stroke-width="1.8" fill="none" opacity="0.6"/>
        <!-- Porch door & sunlit windows -->
        <polygon points="212,188 232,180 232,211 212,219" fill="#7d4a28" stroke="#4d2c15" stroke-width="1.3"/>
        <circle cx="228" cy="199" r="1.5" fill="#f2cb63"/>
        <polygon points="140,180 158,187 158,204 140,197" fill="${winFill}" stroke="#7d4f28" stroke-width="1.4"/>
        <polygon points="166,190 184,197 184,214 166,207" fill="${winFill}" stroke="#7d4f28" stroke-width="1.4"/>
        <circle cx="196" cy="156" r="8" fill="${winFill}" stroke="#7d4f28" stroke-width="1.5"/>
      </g>
    `;
  }

  if (houseId === 'courtyard') {
    return `
      <g class="farm-house">
        <ellipse cx="192" cy="222" rx="92" ry="20" fill="rgba(16,28,24,0.22)"/>
        ${winGlow}
        <!-- Whitewashed Jiangnan walls -->
        <polygon points="118,168 196,198 196,226 118,196" fill="#edf1ee" stroke="#62737a" stroke-width="1.4"/>
        <polygon points="196,198 268,170 268,198 196,226" fill="#d8e0de" stroke="#62737a" stroke-width="1.4"/>
        <!-- Stepped horse-head gable -->
        <path d="M112 168 V146 H132 V134 H158 V124 H196 V196" fill="#edf1ee" stroke="#53646b" stroke-width="1.4"/>
        <!-- Dark slate curved roof -->
        <path d="M106 164 Q196 108 282 162 L198 198 Z" fill="#465966" stroke="#2c3a42" stroke-width="1.5"/>
        <path d="M118 158 Q196 122 268 156" stroke="#7c92a1" stroke-width="1.6" fill="none" opacity="0.55"/>
        <!-- Moon window & wooden door -->
        <circle cx="156" cy="194" r="10.5" fill="${winFill}" stroke="#59412e" stroke-width="1.6"/>
        <path d="M146 194h20M156 184v20" stroke="#7a5b3e" stroke-width="1.1"/>
        <polygon points="216,188 238,179 238,210 216,219" fill="#6b4a33" stroke="#3d281a" stroke-width="1.4"/>
        <circle cx="222" cy="199" r="1.4" fill="#e8c060"/>
        <!-- Warm porch lantern -->
        <circle cx="248" cy="184" r="4.5" fill="#f06449" stroke="#8c2b1b" stroke-width="1"/>
      </g>
    `;
  }

  if (houseId === 'greenhouse') {
    return `
      <g class="farm-house">
        <ellipse cx="192" cy="222" rx="90" ry="20" fill="rgba(16,38,34,0.2)"/>
        ${winGlow}
        <!-- Stone base -->
        <polygon points="122,188 196,218 196,227 122,198" fill="#8b968e" stroke="#535e56" stroke-width="1.3"/>
        <polygon points="196,218 264,190 264,199 196,227" fill="#737e76" stroke="#535e56" stroke-width="1.3"/>
        <!-- Translucent glass walls & arched conservatory roof -->
        <path d="M122 188 V152 Q158 112 196 130 Q232 112 264 152 V190 L196 218 Z"
              fill="${isDark ? 'rgba(92,188,186,0.34)' : 'rgba(182,238,242,0.72)'}"
              stroke="#3b7d76" stroke-width="1.8"/>
        <!-- Warm interior botanical plants visible through glass -->
        <circle cx="152" cy="188" r="11" fill="#52ad62" opacity="0.82"/>
        <circle cx="176" cy="196" r="12" fill="#72cc75" opacity="0.85"/>
        <circle cx="222" cy="192" r="10" fill="#469959" opacity="0.8"/>
        <circle cx="196" cy="162" r="6" fill="${winFill}" opacity="0.88"/>
        <!-- Glass iron ribs -->
        <path d="M196 130 V218 M158 130 V204 M232 132 V204 M122 166 L196 196 L264 168"
              stroke="#3b7d76" stroke-width="1.3" fill="none" opacity="0.78"/>
        <!-- Door -->
        <polygon points="212,188 232,180 232,212 212,220" fill="rgba(255,250,235,0.45)" stroke="#336b65" stroke-width="1.5"/>
      </g>
    `;
  }

  // Default starter: cozy timber thatched cottage
  return `
    <g class="farm-house">
      <ellipse cx="192" cy="222" rx="86" ry="19" fill="rgba(18,32,16,0.22)"/>
      ${winGlow}
      ${chimneySmoke}
      <rect x="228" y="110" width="14" height="30" fill="#8f7d6a" stroke="#594d40" stroke-width="1.3"/>
      <!-- Timber walls -->
      <polygon points="126,168 196,196 196,225 126,197" fill="#e6caa0" stroke="#8c633b" stroke-width="1.4"/>
      <polygon points="196,196 262,170 262,199 196,225" fill="#d1b080" stroke="#8c633b" stroke-width="1.4"/>
      <!-- Thatched warm golden-brown roof -->
      <polygon points="112,166 196,122 204,194 112,166" fill="#d1a04d" stroke="#8a6220" stroke-width="1.5"/>
      <polygon points="196,122 276,164 204,194" fill="#b88839" stroke="#8a6220" stroke-width="1.5"/>
      <path d="M136 160 L196 130 L254 159" stroke="#f0cd7d" stroke-width="1.6" fill="none" opacity="0.65"/>
      <!-- Door & window -->
      <polygon points="212,188 231,180 231,210 212,218" fill="#7d4e29" stroke="#4d2e15" stroke-width="1.3"/>
      <polygon points="145,182 167,191 167,208 145,199" fill="${winFill}" stroke="#7d4e29" stroke-width="1.4"/>
      <path d="M156 186v17M145 191l22 9" stroke="#8c633b" stroke-width="1.1"/>
    </g>
  `;
}

function renderWell(wellId, res, isDark, thinkingOn) {
  const canPump = res.wellCooldownLeft <= 0 && res.water < res.tankCap;
  const wheelDur = thinkingOn ? '3.2s' : '6s';

  let art = '';
  if (wellId === 'stone') {
    art = `
      <ellipse cx="0" cy="18" rx="34" ry="12" fill="rgba(16,32,16,0.22)"/>
      <path d="M-24 2 v14 a24 10 0 0 0 48 0 v-14 Z" fill="#889690" stroke="#535e59" stroke-width="1.5"/>
      <ellipse cx="0" cy="2" rx="24" ry="10" fill="#a2b0aa" stroke="#535e59" stroke-width="1.5"/>
      <ellipse cx="0" cy="2" rx="17" ry="6.5" fill="#328bb3"/>
      <path d="M-18 -2 V-30 M18 -2 V-30" stroke="#755232" stroke-width="3.2" stroke-linecap="round"/>
      <polygon points="-28,-26 0,-44 28,-26" fill="#526966" stroke="#324240" stroke-width="1.5"/>
      <path d="M-10 -12 H10" stroke="#9c7248" stroke-width="2.4"/>
      <rect x="-5" y="-12" width="10" height="9" rx="1.5" fill="#b57d47" stroke="#6e4722" stroke-width="1.1"/>
    `;
  } else if (wellId === 'waterwheel') {
    art = `
      <ellipse cx="0" cy="18" rx="36" ry="12" fill="rgba(16,32,16,0.22)"/>
      <ellipse cx="2" cy="14" rx="28" ry="10" fill="#46a3cc" stroke="#6e8078" stroke-width="3"/>
      <g transform="translate(-4, -8)">
        <g>
          <animateTransform attributeName="transform" type="rotate" from="0 0 0" to="360 0 0" dur="${wheelDur}" repeatCount="indefinite"/>
          <circle cx="0" cy="0" r="19" fill="none" stroke="#8c5c32" stroke-width="3"/>
          <path d="M0 -19 V19 M-19 0 H19 M-13 -13 L13 13 M13 -13 L-13 13" stroke="#5fa668" stroke-width="2.2"/>
          <circle cx="0" cy="0" r="4" fill="#d9b46c"/>
        </g>
      </g>
      <path d="M-24 10 L-4 -8 L16 10" stroke="#734d28" stroke-width="2.8" fill="none" stroke-linecap="round"/>
    `;
  } else if (wellId === 'fountain') {
    art = `
      <ellipse cx="0" cy="18" rx="38" ry="13" fill="rgba(16,32,16,0.2)"/>
      <ellipse cx="0" cy="12" rx="32" ry="12" fill="#dfe8e5" stroke="#859691" stroke-width="1.6"/>
      <ellipse cx="0" cy="10" rx="25" ry="9" fill="#4cb8e0"/>
      <rect x="-5" y="-14" width="10" height="22" rx="2" fill="#e8efed" stroke="#859691" stroke-width="1.3"/>
      <ellipse cx="0" cy="-14" rx="14" ry="5" fill="#dfe8e5" stroke="#859691" stroke-width="1.3"/>
      <path d="M0 -24 Q-16 -26 -18 8 M0 -24 Q16 -26 18 8" stroke="#9ce8ff" stroke-width="2.2" fill="none" stroke-linecap="round">
        <animate attributeName="opacity" values="0.9;0.45;0.9" dur="1.8s" repeatCount="indefinite"/>
      </path>
      <circle cx="0" cy="-24" r="3" fill="#c7f5ff"/>
    `;
  } else {
    art = `
      <ellipse cx="0" cy="18" rx="32" ry="11" fill="rgba(16,32,16,0.22)"/>
      <path d="M-21 0 v15 a21 9 0 0 0 42 0 v-15 Z" fill="#b37c47" stroke="#6e4824" stroke-width="1.5"/>
      <ellipse cx="0" cy="0" rx="21" ry="9" fill="#c9935d" stroke="#6e4824" stroke-width="1.5"/>
      <ellipse cx="0" cy="0" rx="15" ry="6" fill="#3a98bf"/>
      <path d="M-16 -3 V-28 L0 -38 L16 -28 V-3" stroke="#7d522b" stroke-width="2.8" fill="none" stroke-linejoin="round"/>
      <line x1="0" y1="-34" x2="0" y2="-10" stroke="#c9b491" stroke-width="1.6"/>
      <rect x="-5" y="-12" width="10" height="8" rx="1.5" fill="#9c6838" stroke="#59381a" stroke-width="1.1"/>
    `;
  }

  const badgeText = res.wellCooldownLeft > 0 ? `井 ${res.wellCooldownLeft}s` : res.water >= res.tankCap ? '水满' : '打井 +2水';
  const badgeFill = canPump ? (isDark ? '#1a4f66' : '#e6f7ff') : (isDark ? '#27332c' : '#efeae0');
  const badgeStroke = canPump ? '#369cd1' : '#9aa69e';
  const badgeTextFill = canPump ? (isDark ? '#9be0ff' : '#145a82') : (isDark ? '#9aa69e' : '#636e66');

  return `
    <g class="scene-well ${canPump ? 'clickable' : ''}" transform="translate(108, 272)"
       data-act="pump_well" role="button" tabindex="0">
      ${art}
      <g transform="translate(0, 31)">
        <rect x="-32" y="-10" width="64" height="19" rx="9.5" fill="${badgeFill}" stroke="${badgeStroke}" stroke-width="1.2"/>
        <text x="0" y="3" text-anchor="middle" font-size="10.5" font-weight="700" fill="${badgeTextFill}" data-scene-well-label="1">${badgeText}</text>
      </g>
    </g>
  `;
}

function renderCornerPond(snap, isDark, thinkingOn) {
  const activeFish = (snap.pond?.slots || []).filter((s) => s.unlocked && s.fishId);
  const rip = snap.pond?.wildRipple;
  const fishSprites = activeFish.slice(0, 4).map((slot, idx) => {
    const laneY = 216 + idx * 17;
    const x1 = 716 + (idx % 2) * 28;
    const x2 = 865 - (idx % 2) * 26;
    const dur = (thinkingOn ? 6.5 : 10) + idx * 1.8;
    return `
      <g>
        <animateTransform attributeName="transform" type="translate"
          values="${x1} ${laneY}; ${x2} ${laneY - 4}; ${x1} ${laneY}" dur="${dur.toFixed(1)}s" repeatCount="indefinite"/>
        <g transform="scale(0.68)">
          ${fishInnerGroup(slot.fishId)}
        </g>
      </g>
    `;
  }).join('');

  return `
    <g class="scene-pond clickable" data-act="goto_tab" data-tab="pond" role="button" tabindex="0">
      <!-- Outer stone & muddy bank -->
      <path d="M674 228 C674 184 745 174 824 182 C898 190 938 220 934 260 C928 302 868 318 796 312 C724 306 674 274 674 228 Z"
            fill="${isDark ? '#4a5c54' : '#b8b094'}" stroke="${isDark ? '#32423b' : '#8a8268'}" stroke-width="2"/>
      <!-- Water surface -->
      <path d="M684 228 C684 192 748 183 822 190 C888 196 924 222 920 256 C915 292 862 306 796 301 C732 296 684 268 684 228 Z"
            fill="url(#fsPondGrad)"/>
      <!-- Ambient water ripples -->
      <ellipse cx="760" cy="248" rx="34" ry="11" fill="none" stroke="rgba(255,255,255,0.22)" stroke-width="1.3">
        <animate attributeName="rx" values="18;44;18" dur="5.8s" repeatCount="indefinite"/>
        <animate attributeName="opacity" values="0.38;0.05;0.38" dur="5.8s" repeatCount="indefinite"/>
      </ellipse>
      <ellipse cx="862" cy="236" rx="28" ry="9" fill="none" stroke="rgba(255,255,255,0.18)" stroke-width="1.2">
        <animate attributeName="rx" values="14;38;14" dur="7s" repeatCount="indefinite"/>
        <animate attributeName="opacity" values="0.32;0.05;0.32" dur="7s" repeatCount="indefinite"/>
      </ellipse>
      <!-- Lily pads & blossom -->
      <g opacity="0.92">
        <ellipse cx="716" cy="212" rx="16" ry="8" fill="#439962"/>
        <path d="M716 212 L732 210 L728 217 Z" fill="#3a98b0"/>
        <ellipse cx="888" cy="272" rx="18" ry="9" fill="#3c8c59"/>
        <path d="M888 269 C882 266 882 258 888 256 C894 258 894 266 888 269Z" fill="#f5a8cc"/>
      </g>
      <!-- Bank pebbles & reeds -->
      <g fill="${isDark ? '#5d6b66' : '#969c92'}">
        <ellipse cx="696" cy="274" rx="10" ry="5"/><ellipse cx="712" cy="282" rx="7" ry="3.5"/>
        <ellipse cx="904" cy="214" rx="9" ry="4.5"/><ellipse cx="868" cy="299" rx="11" ry="4.5"/>
      </g>
      <path d="M680 222 Q676 205 672 198 M686 220 Q686 204 690 196 M918 232 Q924 214 928 206"
            stroke="${isDark ? '#3c7a52' : '#4a9454'}" stroke-width="2.2" fill="none" stroke-linecap="round"/>

      <!-- Real stocked fish swimming inside the homestead pond -->
      ${fishSprites}

      <!-- Wild fishing ripple cue -->
      ${rip ? `
        <g>
          <circle cx="834" cy="242" r="9" fill="none" stroke="#ffe070" stroke-width="2.4">
            <animate attributeName="r" values="6;24" dur="1.3s" repeatCount="indefinite"/>
            <animate attributeName="opacity" values="0.95;0" dur="1.3s" repeatCount="indefinite"/>
          </circle>
          <g transform="translate(836, 266)">
            <rect x="-34" y="-9.5" width="68" height="18" rx="9" fill="#fbf2cf" stroke="#d99b26" stroke-width="1.4"/>
            <text x="0" y="3" text-anchor="middle" font-size="10" font-weight="700" fill="#4d3200">野鱼咬钩</text>
          </g>
        </g>
      ` : `
        <g transform="translate(848, 286)">
          <rect x="-36" y="-9" width="72" height="18" rx="9" fill="rgba(16,44,56,0.72)" stroke="rgba(255,255,255,0.24)" stroke-width="1"/>
          <text x="0" y="3" text-anchor="middle" font-size="10" font-weight="600" fill="#e6f9ff">鱼塘 · ${activeFish.length} 尾</text>
        </g>
      `}
    </g>
  `;
}

// Bespoke 2.5D isometric vector artwork for all 12 placeable courtyard & pondside props
function renderPlacedDecorArt(decorId, isDark, thinkingOn) {
  const swayDur = thinkingOn ? '2.2s' : '3.8s';
  const spinDur = thinkingOn ? '2.6s' : '5.8s';

  switch (decorId) {
    case 'scarecrow':
      return `
        <ellipse cx="0" cy="4" rx="18" ry="6" fill="rgba(16,28,14,0.24)"/>
        <g>
          <animateTransform attributeName="transform" type="rotate" values="-2.5 0 0; 2.5 0 0; -2.5 0 0" dur="${swayDur}" repeatCount="indefinite"/>
          <line x1="0" y1="3" x2="0" y2="-44" stroke="#8c5c32" stroke-width="4" stroke-linecap="round"/>
          <line x1="-22" y1="-26" x2="22" y2="-26" stroke="#8c5c32" stroke-width="3.6" stroke-linecap="round"/>
          <polygon points="-10,-28 10,-28 14,-8 -14,-8" fill="#4f82b0" stroke="#2c5378" stroke-width="1.3"/>
          <path d="M-21 -26 L-27 -22 M-21 -26 L-26 -29 M21 -26 L27 -22 M21 -26 L26 -29" stroke="#e5bd5c" stroke-width="1.8" stroke-linecap="round"/>
          <circle cx="0" cy="-36" r="8" fill="#f0d5a3" stroke="#9e7a47" stroke-width="1.2"/>
          <circle cx="-2.6" cy="-37" r="1.1" fill="#2b1e10"/><circle cx="2.6" cy="-37" r="1.1" fill="#2b1e10"/>
          <path d="M-16 -41 Q0 -48 16 -41 L11 -43 L0 -54 L-11 -43 Z" fill="#e0ae48" stroke="#9e701e" stroke-width="1.3"/>
          <path d="M-8 -42 H8" stroke="#c94c40" stroke-width="2.2"/>
        </g>
      `;

    case 'windchime':
      return `
        <ellipse cx="0" cy="4" rx="16" ry="5.5" fill="rgba(16,28,14,0.22)"/>
        <path d="M-12 3 V-42 H14 V-36" stroke="#4f945f" stroke-width="3.4" fill="none" stroke-linecap="round" stroke-linejoin="round"/>
        <g transform="translate(2, -36)">
          <animateTransform attributeName="transform" type="rotate" values="-5 0 0; 5 0 0; -5 0 0" dur="${swayDur}" repeatCount="indefinite"/>
          <path d="M-7 0 Q0 -6 7 0 Z" fill="#63b5a8" stroke="#2c6e64" stroke-width="1.2"/>
          <line x1="-4" y1="1" x2="-4" y2="15" stroke="#bfe3d8" stroke-width="1.6"/>
          <line x1="0" y1="1" x2="0" y2="19" stroke="#bfe3d8" stroke-width="1.6"/>
          <line x1="4" y1="1" x2="4" y2="14" stroke="#bfe3d8" stroke-width="1.6"/>
          <rect x="-2.4" y="19" width="4.8" height="9" rx="1" fill="#e0614c"/>
        </g>
      `;

    case 'lantern':
      return `
        <ellipse cx="0" cy="4" rx="16" ry="5.5" fill="rgba(16,28,14,0.24)"/>
        ${isDark ? '<circle cx="0" cy="-22" r="32" fill="url(#fsLanternGlow)" opacity="0.85"/>' : ''}
        <polygon points="-11,3 11,3 8,-4 -8,-4" fill="#77857c" stroke="#49544d" stroke-width="1.2"/>
        <rect x="-4.5" y="-17" width="9" height="13" fill="#85948a" stroke="#49544d" stroke-width="1.2"/>
        <rect x="-9.5" y="-30" width="19" height="13" rx="2" fill="${isDark ? '#ffda78' : '#f5cf76'}" stroke="#4d5952" stroke-width="1.6"/>
        <line x1="0" y1="-30" x2="0" y2="-17" stroke="#4d5952" stroke-width="1.3"/>
        <path d="M-15 -29 Q0 -43 15 -29 Z" fill="#68786e" stroke="#414d46" stroke-width="1.4"/>
        <circle cx="0" cy="-42" r="2.6" fill="#7a8c81"/>
        <ellipse cx="-5" cy="-32" rx="4" ry="1.8" fill="#5da363" opacity="0.7"/>
      `;

    case 'bridge':
      return `
        <!-- Arched wooden footbridge spanning the corner pond -->
        <ellipse cx="0" cy="14" rx="48" ry="10" fill="rgba(10,36,48,0.24)"/>
        <path d="M-46 6 Q0 -26 46 6" stroke="#855228" stroke-width="14" fill="none" stroke-linecap="round"/>
        <path d="M-46 4 Q0 -28 46 4" stroke="#c78d54" stroke-width="10" fill="none" stroke-linecap="round"/>
        <path d="M-46 4 Q0 -28 46 4" stroke="#f0cca0" stroke-width="2" fill="none" stroke-dasharray="6 6"/>
        <!-- Handrails & posts -->
        <path d="M-44 -6 Q0 -38 44 -6" stroke="#9e6433" stroke-width="3" fill="none" stroke-linecap="round"/>
        <path d="M-38 2 V-9 M-18 -9 V-21 M0 -13 V-25 M18 -9 V-21 M38 2 V-9" stroke="#7d4c23" stroke-width="2.6" stroke-linecap="round"/>
      `;

    case 'koinobori':
      return `
        <ellipse cx="0" cy="4" rx="14" ry="5" fill="rgba(16,28,14,0.22)"/>
        <line x1="-10" y1="4" x2="-10" y2="-56" stroke="#d8cfc0" stroke-width="3" stroke-linecap="round"/>
        <circle cx="-10" cy="-58" r="3.4" fill="#e6b83c" stroke="#9c7514" stroke-width="1.1"/>
        <g transform="translate(-9, -48)">
          <animateTransform attributeName="transform" type="rotate" values="-4 0 0; 4 0 0; -4 0 0" dur="${swayDur}" repeatCount="indefinite"/>
          <path d="M0 0 Q14 -6 30 0 L24 5 L30 10 Q14 14 0 8 Z" fill="#e65540" stroke="#992919" stroke-width="1.1"/>
          <circle cx="6" cy="4" r="1.6" fill="#fff"/>
          <path d="M0 14 Q12 9 25 14 L20 18 L25 22 Q12 25 0 20 Z" fill="#46a3cf" stroke="#1f6485" stroke-width="1.1"/>
          <circle cx="5.5" cy="17.5" r="1.4" fill="#fff"/>
        </g>
      `;

    case 'pavilion':
      return `
        <ellipse cx="0" cy="6" rx="34" ry="11" fill="rgba(16,28,14,0.24)"/>
        <!-- Stone base platform -->
        <polygon points="-28,2 0,13 28,2 0,-9" fill="#c9c4b5" stroke="#7d786a" stroke-width="1.4"/>
        <!-- Timber pillars -->
        <line x1="-20" y1="2" x2="-20" y2="-28" stroke="#9e4d38" stroke-width="3.6"/>
        <line x1="20" y1="2" x2="20" y2="-28" stroke="#9e4d38" stroke-width="3.6"/>
        <line x1="0" y1="-8" x2="0" y2="-34" stroke="#853d2b" stroke-width="3"/>
        <!-- Miniature tea table inside -->
        <ellipse cx="0" cy="-2" rx="9" ry="4" fill="#b37c48" stroke="#6e4824" stroke-width="1.1"/>
        <circle cx="-2" cy="-3.5" r="1.8" fill="#599973"/>
        <!-- Curved green-tile pavilion roof -->
        <path d="M-34 -24 Q0 -52 34 -24 Q0 -18 -34 -24 Z" fill="#4b7d65" stroke="#2c5240" stroke-width="1.5"/>
        <path d="M-22 -30 Q0 -48 22 -30" stroke="#7eb598" stroke-width="1.5" fill="none" opacity="0.6"/>
        <circle cx="0" cy="-47" r="3" fill="#e6b843"/>
      `;

    case 'mailbox':
      return `
        <ellipse cx="0" cy="4" rx="13" ry="4.5" fill="rgba(16,28,14,0.22)"/>
        <rect x="-2.5" y="-22" width="5" height="25" fill="#8f6038" stroke="#593a1e" stroke-width="1.1"/>
        <path d="M-12 -28 A8 8 0 0 1 -4 -36 H8 A8 8 0 0 1 16 -28 V-19 H-12 Z" fill="#d94e42" stroke="#8c261d" stroke-width="1.3"/>
        <rect x="-11" y="-27" width="8" height="7" rx="1.2" fill="#f7ebdb" stroke="#8c261d" stroke-width="1"/>
        <path d="M12 -27 V-37 H18 V-33 H14" fill="#f0c446" stroke="#a67d14" stroke-width="1.1"/>
      `;

    case 'flowerbed':
      return `
        <ellipse cx="0" cy="5" rx="28" ry="11" fill="rgba(16,28,14,0.2)"/>
        <ellipse cx="0" cy="2" rx="26" ry="11" fill="#a8aba2" stroke="#6c7067" stroke-width="1.5"/>
        <ellipse cx="0" cy="0" rx="21" ry="8" fill="#6b4e34"/>
        <!-- Lush hydrangea & daisies -->
        <circle cx="-11" cy="-5" r="7" fill="#6ea4e8"/><circle cx="-13" cy="-7" r="3.5" fill="#a3c8f7"/>
        <circle cx="11" cy="-4" r="6.8" fill="#e882b4"/><circle cx="13" cy="-6" r="3.2" fill="#f7b8d8"/>
        <circle cx="0" cy="-9" r="7.5" fill="#a088eb"/><circle cx="1" cy="-11" r="3.5" fill="#cdc0f7"/>
        <circle cx="-4" cy="1" r="2.2" fill="#fff3b0"/><circle cx="6" cy="2" r="2" fill="#fff3b0"/>
      `;

    case 'haystack':
      return `
        <ellipse cx="0" cy="5" rx="26" ry="9" fill="rgba(16,28,14,0.22)"/>
        <path d="M-24 4 C-24 -16 -12 -26 0 -26 C12 -26 24 -16 24 4 Z" fill="#e3b648" stroke="#a67b1c" stroke-width="1.4"/>
        <path d="M-17 -6 H17 M-20 0 H20 M-12 -14 H12" stroke="#c49225" stroke-width="1.5" stroke-linecap="round"/>
        <!-- Leaning wooden pitchfork -->
        <line x1="16" y1="4" x2="25" y2="-28" stroke="#8c5c32" stroke-width="2.5" stroke-linecap="round"/>
        <path d="M21 -27 L29 -25 M23 -28 L25 -34 M27 -26 L29 -32" stroke="#7c878c" stroke-width="1.6" stroke-linecap="round"/>
      `;

    case 'doghouse':
      return `
        <ellipse cx="0" cy="5" rx="26" ry="9" fill="rgba(16,28,14,0.24)"/>
        <!-- Cozy timber kennel -->
        <polygon points="-20,-16 0,-8 20,-16 20,4 0,12 -20,4" fill="#d49658" stroke="#7d4f22" stroke-width="1.4"/>
        <polygon points="-24,-14 0,-32 24,-14 0,-6" fill="#c95642" stroke="#802c1e" stroke-width="1.4"/>
        <!-- Dark archway -->
        <path d="M-8 8 V-3 A8 8 0 0 1 8 -3 V8 Z" fill="#4a2e18"/>
        <!-- Cute geometric Shiba Inu peeking out & wagging tail -->
        <g transform="translate(0, 1)">
          <path d="M9 4 Q16 -2 15 -7" stroke="#e8a64d" stroke-width="3" fill="none" stroke-linecap="round">
            <animateTransform attributeName="transform" type="rotate" values="-12 9 4; 14 9 4; -12 9 4" dur="1.4s" repeatCount="indefinite"/>
          </path>
          <polygon points="-7,-7 -9,-14 -3,-10" fill="#e8a64d"/>
          <polygon points="7,-7 9,-14 3,-10" fill="#e8a64d"/>
          <circle cx="0" cy="-4" r="7.5" fill="#efa94d" stroke="#99611e" stroke-width="1.1"/>
          <ellipse cx="0" cy="-1.5" rx="5.5" ry="4" fill="#fff3db"/>
          <circle cx="-2.6" cy="-4.8" r="1.1" fill="#1e140a"/><circle cx="2.6" cy="-4.8" r="1.1" fill="#1e140a"/>
          <ellipse cx="0" cy="-2.2" rx="1.5" ry="1.1" fill="#2b1b0e"/>
        </g>
      `;

    case 'swing':
      return `
        <ellipse cx="0" cy="5" rx="26" ry="8" fill="rgba(16,28,14,0.2)"/>
        <path d="M-24 5 L-14 -36 H14 L24 5 M-14 -36 L-8 3 M14 -36 L8 3"
              stroke="#915f34" stroke-width="3" fill="none" stroke-linecap="round" stroke-linejoin="round"/>
        <g transform="translate(0, -35)">
          <animateTransform attributeName="transform" type="rotate" values="-7 0 0; 7 0 0; -7 0 0" dur="${swayDur}" repeatCount="indefinite"/>
          <line x1="-8" y1="0" x2="-8" y2="27" stroke="#d4c09e" stroke-width="1.5"/>
          <line x1="8" y1="0" x2="8" y2="27" stroke="#d4c09e" stroke-width="1.5"/>
          <rect x="-11" y="26" width="22" height="5" rx="1.5" fill="#c97e3e" stroke="#7d4a1e" stroke-width="1.2"/>
        </g>
      `;

    case 'windmill':
      return `
        <ellipse cx="0" cy="5" rx="22" ry="7.5" fill="rgba(16,28,14,0.24)"/>
        <polygon points="-14,4 -8,-38 8,-38 14,4" fill="#efe4cc" stroke="#8c7a5b" stroke-width="1.4"/>
        <path d="M-9 -38 Q0 -48 9 -38 Z" fill="#c95240" stroke="#7d2b1f" stroke-width="1.3"/>
        <rect x="-4" y="-12" width="8" height="16" rx="3" fill="#7a4c28"/>
        <circle cx="0" cy="-24" r="3" fill="${isDark ? '#ffda78' : '#7cb9d4'}" stroke="#7a4c28" stroke-width="1"/>
        <!-- Rotating windmill sails -->
        <g transform="translate(0, -36)">
          <g>
            <animateTransform attributeName="transform" type="rotate" from="0 0 0" to="360 0 0" dur="${spinDur}" repeatCount="indefinite"/>
            <line x1="0" y1="-26" x2="0" y2="26" stroke="#8c542b" stroke-width="2.4"/>
            <line x1="-26" y1="0" x2="26" y2="0" stroke="#8c542b" stroke-width="2.4"/>
            <rect x="2" y="-25" width="7" height="19" fill="rgba(255,250,235,0.88)" stroke="#b57a45" stroke-width="1"/>
            <rect x="-9" y="6" width="7" height="19" fill="rgba(255,250,235,0.88)" stroke="#b57a45" stroke-width="1"/>
            <rect x="6" y="2" width="19" height="7" fill="rgba(255,250,235,0.88)" stroke="#b57a45" stroke-width="1"/>
            <rect x="-25" y="-9" width="19" height="7" fill="rgba(255,250,235,0.88)" stroke="#b57a45" stroke-width="1"/>
            <circle cx="0" cy="0" r="3.4" fill="#d94c3b"/>
          </g>
        </g>
      `;

    default:
      return `<circle cx="0" cy="-10" r="10" fill="#5da363"/>`;
  }
}

function getSoilColors(plot, isDark) {
  const dry = plot.moisture < 30;
  // Mastery soil tier progression: Lv.1-3 warm loam -> Lv.4-6 fertile brown -> Lv.7-9 black soil -> Lv.10 golden-trimmed royal loam
  if (plot.level >= 10) {
    return {
      top: dry ? '#5c4936' : '#3a2b1f',
      left: '#291e14',
      right: '#1f160e',
      stroke: '#e3b846',
      strokeW: 2.2,
      furrow: 'rgba(235,198,96,0.22)',
      tier: 'gold',
    };
  }
  if (plot.level >= 7) {
    return {
      top: dry ? '#69533e' : '#453222',
      left: '#332418',
      right: '#261a10',
      stroke: isDark ? '#9e7c52' : '#7d5a34',
      strokeW: 1.8,
      furrow: 'rgba(255,232,196,0.16)',
      tier: 'black',
    };
  }
  if (plot.level >= 4) {
    return {
      top: dry ? '#9c7852' : '#694a2d',
      left: '#523922',
      right: '#3f2b19',
      stroke: isDark ? '#8c998e' : '#78857a',
      strokeW: 1.6,
      furrow: 'rgba(255,236,204,0.18)',
      tier: 'fertile',
    };
  }
  return {
    top: dry ? '#b89062' : '#7d5836',
    left: '#634427',
    right: '#4f351e',
    stroke: isDark ? '#806444' : '#5e4226',
    strokeW: 1.4,
    furrow: 'rgba(255,240,214,0.2)',
    tier: 'normal',
  };
}

function getPlotCropStage(plot) {
  if (!plot.cropId) return 'empty';
  if (plot.ready) return 'mature';
  const pct = plot.pct || 0;
  if (pct < 25) return 'seed';
  if (pct < 65) return 'sprout';
  return 'growing';
}

function renderIsometricPlots(snap, cropMap, opts) {
  const { selectedPlotId, activeTool, isDark, thinkingOn } = opts;
  const res = snap.resources || {};
  const plots = snap.plots || [];

  // Build coordinates for 4 columns (0..3) x 3 rows (0..2), sorted strictly back-to-front by (col + row)
  const items = plots.map((plot, index) => {
    const col = index % 4;
    const row = Math.floor(index / 4);
    const cx = ORIGIN_X + (col - row) * STEP_X;
    const cy = ORIGIN_Y + (col + row) * STEP_Y;
    return { plot, col, row, cx, cy, depth: col + row };
  });
  items.sort((a, b) => a.depth - b.depth || a.col - b.col);

  const depthH = 10;

  // Pass 1: 3D extruded soil blocks & locked grassy tiles (sorted strictly back-to-front)
  const baseLayer = items.map(({ plot, cx, cy }) => {
    const topPt = `${cx},${cy - TILE_HH}`;
    const rightPt = `${cx + TILE_HW},${cy}`;
    const botPt = `${cx},${cy + TILE_HH}`;
    const leftPt = `${cx - TILE_HW},${cy}`;
    const leftBot = `${cx - TILE_HW},${cy + depthH}`;
    const botBot = `${cx},${cy + TILE_HH + depthH}`;
    const rightBot = `${cx + TILE_HW},${cy + depthH}`;

    if (!plot.unlocked) {
      const isNext = plot.id === snap.nextPlotId;
      const canBuy = isNext && (res.tokenEnergy || 0) >= (plot.unlockCost || 0);
      const fillGrass = isDark ? '#2a523b' : '#74ba62';
      const strokeGrass = isNext ? '#8f72eb' : (isDark ? '#3c664d' : '#589948');
      return `
        <g class="iso-plot locked ${isNext ? 'next-unlock clickable' : ''}"
           data-act="${isNext ? 'buy_plot' : 'select_plot'}" data-plot="${plot.id}">
          <polygon points="${topPt} ${rightPt} ${botPt} ${leftPt}"
                   fill="${fillGrass}" fill-opacity="0.74"
                   stroke="${strokeGrass}" stroke-width="${isNext ? 2 : 1.3}" stroke-dasharray="5 4"/>
          ${isNext ? `
            <g transform="translate(${cx}, ${cy + 2})">
              <line x1="0" y1="8" x2="0" y2="-8" stroke="#7d522b" stroke-width="2.6"/>
              <rect x="-30" y="-19" width="60" height="20" rx="6"
                    fill="${canBuy ? '#694cd6' : (isDark ? '#282d36' : '#f2ece0')}"
                    stroke="${canBuy ? '#c7b8ff' : '#968e7f'}" stroke-width="1.3"/>
              <text x="0" y="-10" text-anchor="middle" font-size="8.8" font-weight="700"
                    fill="${canBuy ? '#ffffff' : (isDark ? '#d2d8e0' : '#4a453b')}">开垦 #${plot.id}</text>
              <text x="0" y="-1" text-anchor="middle" font-size="8.4" font-weight="700"
                    fill="${canBuy ? '#ffe68c' : (isDark ? '#a896eb' : '#694cd6')}">${plot.unlockCost} 能量</text>
            </g>
          ` : `
            <g transform="translate(${cx}, ${cy})">
              <line x1="0" y1="4" x2="0" y2="-7" stroke="#7c6c56" stroke-width="2.2" stroke-linecap="round"/>
              <text x="0" y="15" text-anchor="middle" font-size="9" font-weight="600"
                    fill="${isDark ? '#8ba896' : '#3d6938'}">#${plot.id} 待垦</text>
            </g>
          `}
        </g>
      `;
    }

    const soil = getSoilColors(plot, isDark);
    const isSelected = plot.id === selectedPlotId;
    const isGrowingBoost = thinkingOn && plot.cropId && !plot.ready;

    const furrows = `
      <line x1="${cx - 28}" y1="${cy - 7}" x2="${cx + 10}" y2="${cy + 12}" stroke="${soil.furrow}" stroke-width="2" stroke-linecap="round"/>
      <line x1="${cx - 10}" y1="${cy - 12}" x2="${cx + 28}" y2="${cy + 7}" stroke="${soil.furrow}" stroke-width="2" stroke-linecap="round"/>
      <line x1="${cx - 18}" y1="${cy + 4}" x2="${cx + 2}" y2="${cy + 14}" stroke="${soil.furrow}" stroke-width="1.6" stroke-linecap="round"/>
    `;

    return `
      <g class="iso-plot unlocked clickable ${isSelected ? 'selected' : ''} ${plot.ready ? 'ready' : ''} ${isGrowingBoost ? 'boosted' : ''}"
         data-act="scene_plot_click" data-plot="${plot.id}" data-tool="${esc(activeTool)}">
        <polygon points="${leftPt} ${botPt} ${botBot} ${leftBot}" fill="${soil.left}"/>
        <polygon points="${botPt} ${rightPt} ${rightBot} ${botBot}" fill="${soil.right}"/>
        <polygon class="iso-soil-top" points="${topPt} ${rightPt} ${botPt} ${leftPt}"
                 fill="${soil.top}" stroke="${isSelected ? '#ffe070' : plot.ready ? '#f5c445' : isGrowingBoost ? '#38d3ab' : soil.stroke}"
                 stroke-width="${isSelected ? 2.8 : plot.ready ? 2.3 : soil.strokeW}"/>
        ${furrows}
        ${!plot.cropId ? `
          <g opacity="0.52" transform="translate(${cx}, ${cy - 3})">
            <path d="M0 -4.5v9M-4.5 0h9" stroke="rgba(255,244,218,0.82)" stroke-width="1.7" stroke-linecap="round"/>
          </g>
        ` : ''}
      </g>
    `;
  }).join('');

  // Pass 2: Crops, compact non-overlapping badges, dry indicators, and clickable event bubbles (always above soil slabs!)
  const overlayLayer = items.map(({ plot, cx, cy }) => {
    if (!plot.unlocked) return '';
    const stage = getPlotCropStage(plot);
    const isGrowingBoost = thinkingOn && plot.cropId && !plot.ready;
    const crop = plot.cropId ? cropMap[plot.cropId] : null;

    let cropNode = '';
    if (plot.cropId) {
      const animCls = plot.ready ? 'ready-bounce' : stage === 'sprout' || stage === 'growing' ? 'sway' : '';
      cropNode = `
        <g transform="translate(${cx - 27}, ${cy - 44})" pointer-events="none">
          <g class="crop-art-wrap ${animCls}">
            ${cropSvg(plot.cropId, stage, plot.ready, 54)}
          </g>
        </g>
      `;
    }

    let pillText = `#${plot.id} 空田`;
    let pillFill = isDark ? 'rgba(18,26,20,0.82)' : 'rgba(30,22,12,0.72)';
    let pillTextFill = '#f5f2ea';
    if (plot.ready && crop) {
      pillText = `${crop.name} 可收`;
      pillFill = '#e0a624';
      pillTextFill = '#241700';
    } else if (plot.cropId && crop) {
      pillText = `${plot.pct}% · ${fmtSecShort(plot.growNeedSec - plot.progressSec)}`;
      if (isGrowingBoost) pillFill = 'rgba(14,122,98,0.9)';
    } else if (plot.soilFreshness < 100) {
      pillText = `#${plot.id} 地力${plot.soilFreshness}%`;
    }

    const ev = plot.event;
    const evLabel = ev ? (ev.type === 'ladybug' ? '捉虫' : ev.type === 'weed' ? '除草' : '收露') : '';

    return `
      <g class="iso-plot-overlay">
        ${cropNode}
        <!-- Compact Lv badge tucked cleanly inside top-left shoulder -->
        <g transform="translate(${cx - 23}, ${cy - 13})" pointer-events="none">
          <rect x="-14" y="-6.5" width="28" height="12" rx="6"
                fill="${plot.isLagging ? '#e0a624' : 'rgba(20,24,20,0.74)'}"
                stroke="${plot.level >= 10 ? '#ffe078' : 'rgba(255,255,255,0.22)'}" stroke-width="0.9"/>
          <text x="0" y="2.4" text-anchor="middle" font-size="8" font-weight="700"
                fill="${plot.isLagging ? '#241700' : '#f2f5f0'}">Lv.${plot.level}</text>
        </g>

        <!-- Low moisture droplet tucked cleanly inside right corner -->
        ${plot.moisture < 30 ? `
          <g transform="translate(${cx + 28}, ${cy - 7})" pointer-events="none">
            <circle cx="0" cy="0" r="6.8" fill="#e86f43" stroke="#fff2e6" stroke-width="1.1"/>
            <path d="M0 -3.6 C0 -3.6 -2.6 -0.4 -2.6 1.4 a2.6 2.6 0 1 0 5.2 0 C2.6 -0.4 0 -3.6 0 -3.6 Z" fill="#fff"/>
          </g>
        ` : ''}

        <!-- Status pill nestled cleanly inside the lower diamond interior -->
        <g transform="translate(${cx}, ${cy + 15})" pointer-events="none">
          <rect x="-32" y="-7" width="64" height="13.5" rx="6.75" fill="${pillFill}"/>
          <text x="0" y="2.4" text-anchor="middle" font-size="8.2" font-weight="700"
                fill="${pillTextFill}" data-scene-plot-sub="${plot.id}">${esc(pillText)}</text>
        </g>

        <!-- Floating clickable field event bubble -->
        ${ev ? `
          <g class="scene-event-bubble clickable" transform="translate(${cx + 24}, ${cy - 30})"
             data-act="clear_event" data-plot="${plot.id}">
            <rect x="-22" y="-10" width="44" height="19" rx="9.5" fill="#fbf5dc" stroke="#e0a624" stroke-width="1.4"/>
            <g transform="translate(-18, -7)">${eventSvg(ev.type, 13)}</g>
            <text x="6.5" y="2.6" text-anchor="middle" font-size="9" font-weight="700" fill="#3a2600">${evLabel}</text>
          </g>
        ` : ''}
      </g>
    `;
  }).join('');

  return `${baseLayer}${overlayLayer}`;
}

function renderWeatherOverlay(weatherId, thinkingOn) {
  let out = '';
  if (weatherId === 'rainy') {
    const streaks = [];
    for (let i = 0; i < 18; i++) {
      const x = 40 + i * 52;
      const y = (i * 37) % 140;
      const dur = (0.85 + (i % 4) * 0.14).toFixed(2);
      streaks.push(`
        <line x1="${x}" y1="${y}" x2="${x - 10}" y2="${y + 24}" stroke="rgba(210,238,255,0.52)" stroke-width="1.5" stroke-linecap="round">
          <animateTransform attributeName="transform" type="translate" values="0 -40; -60 440" dur="${dur}s" repeatCount="indefinite"/>
        </line>
      `);
    }
    out += `<g pointer-events="none">${streaks.join('')}</g>`;
  }

  if (thinkingOn) {
    const motes = [260, 355, 445, 535, 620].map((x, idx) => `
      <circle cx="${x}" cy="${420 - idx * 14}" r="3.4" fill="#4ff0c6" opacity="0">
        <animate attributeName="cy" values="${430 - idx * 12};${220 - idx * 10}" dur="${(2.6 + idx * 0.35).toFixed(2)}s" repeatCount="indefinite"/>
        <animate attributeName="opacity" values="0;0.82;0" dur="${(2.6 + idx * 0.35).toFixed(2)}s" repeatCount="indefinite"/>
      </circle>
    `).join('');
    out += `<g pointer-events="none">${motes}</g>`;
  }
  return out;
}

function renderPlacedPropsLayer(spots, layerFilter, decorateMode, selectedDecorId, isDark, thinkingOn) {
  const filtered = spots
    .filter((s) => s.decorId && s.layer === layerFilter)
    .sort((a, b) => a.y - b.y);

  return filtered.map((spot) => {
    const isPicked = decorateMode && selectedDecorId === spot.decorId;
    const actAttr = decorateMode
      ? `data-act="scene_decor_click" data-spot="${esc(spot.id)}" data-decor="${esc(spot.decorId)}"`
      : '';
    return `
      <g class="scene-decor-item ${decorateMode ? 'editable clickable' : ''} ${isPicked ? 'picked' : ''}"
         transform="translate(${spot.x}, ${spot.y}) scale(${spot.scale || 1})" ${actAttr}>
        ${isPicked ? '<ellipse cx="0" cy="4" rx="30" ry="12" fill="rgba(245,198,66,0.28)" stroke="#f5c642" stroke-width="2" stroke-dasharray="4 3"/>' : ''}
        ${renderPlacedDecorArt(spot.decorId, isDark, thinkingOn)}
      </g>
    `;
  }).join('');
}

function renderDecorSpotMarkers(spots, selectedDecor, decorateMode) {
  if (!decorateMode) return '';
  return spots.map((spot) => {
    const compatible = selectedDecor
      ? (selectedDecor.zone === 'pond' ? spot.zone === 'pond' : spot.zone !== 'pond')
      : true;
    if (selectedDecor && !compatible) return '';
    const occupied = Boolean(spot.decorId);
    const isSame = selectedDecor && spot.decorId === selectedDecor.id;
    const ringColor = isSame ? '#ffe070' : occupied ? '#55b8e8' : '#7ae89b';
    const label = isSame ? '当前位置' : occupied ? (selectedDecor ? '点此互换' : spot.label) : (selectedDecor ? '点此摆放' : spot.label);

    return `
      <g class="decor-spot-marker clickable ${occupied ? 'occupied' : 'empty'}"
         transform="translate(${spot.x}, ${spot.y})"
         data-act="scene_spot_click" data-spot="${esc(spot.id)}">
        <ellipse cx="0" cy="2" rx="26" ry="11" fill="rgba(16,28,22,0.34)" stroke="${ringColor}" stroke-width="2.2" stroke-dasharray="5 3">
          <animate attributeName="rx" values="24;28;24" dur="1.7s" repeatCount="indefinite"/>
        </ellipse>
        <g transform="translate(0, 17)">
          <rect x="-28" y="-8" width="56" height="15" rx="7.5" fill="rgba(15,24,18,0.84)" stroke="${ringColor}" stroke-width="1"/>
          <text x="0" y="2.6" text-anchor="middle" font-size="8.8" font-weight="700" fill="${ringColor}">${esc(label)}</text>
        </g>
      </g>
    `;
  }).join('');
}

export function renderFarmSceneSvg(snap, opts = {}) {
  const {
    selectedPlotId = 1,
    activeTool = 'smart',
    decorateMode = false,
    selectedDecorId = null,
    isDark = false,
  } = opts;

  const cropMap = Object.fromEntries((snap.crops || []).map((c) => [c.id, c]));
  const decorMap = Object.fromEntries((snap.decorations || []).map((d) => [d.id, d]));
  const equipped = snap.farmStyle?.equipped || { house: 'cottage', fence: 'wood', backdrop: 'meadow', well: 'wooden' };
  const spots = snap.farmStyle?.spots || [];
  const selectedDecor = selectedDecorId ? decorMap[selectedDecorId] || null : null;
  const weatherId = snap.weather?.id || 'sunny';
  const thinkingOn = Boolean(snap.thinking?.active);

  return `
    <svg class="farm-scene-svg ${decorateMode ? 'decorate-active' : ''}" viewBox="0 0 960 468" preserveAspectRatio="xMidYMid meet" role="img" aria-label="2.5D 摸鱼田园实景">
      ${renderSkyAndBackdrop(equipped.backdrop, weatherId, isDark, thinkingOn)}
      ${renderFence(equipped.fence, isDark)}
      <g transform="translate(0, -24)">${renderFarmhouse(equipped.house, isDark, thinkingOn)}</g>
      <g transform="translate(0, -26)">${renderCornerPond(snap, isDark, thinkingOn)}</g>
      ${renderPlacedPropsLayer(spots, 'pond', decorateMode, selectedDecorId, isDark, thinkingOn)}
      ${renderPlacedPropsLayer(spots, 'back', decorateMode, selectedDecorId, isDark, thinkingOn)}
      ${renderWell(equipped.well, snap.resources || {}, isDark, thinkingOn)}
      ${renderIsometricPlots(snap, cropMap, { selectedPlotId, activeTool, isDark, thinkingOn })}
      ${renderPlacedPropsLayer(spots, 'front', decorateMode, selectedDecorId, isDark, thinkingOn)}
      ${renderDecorSpotMarkers(spots, selectedDecor, decorateMode)}
      ${renderWeatherOverlay(weatherId, thinkingOn)}
    </svg>
  `;
}
