// Hand-Painted 2.5D Isometric QQ-Farm Courtyard Renderer with Live2D-Style Motion
// Uses compressed transparent WebP sprites (bundled inline by esbuild) + atmospheric weather/day-night overlays.
// Zero Unicode emojis, zero external network fetches, zero numerical inflation.

import {
  BG_ART,
  HOUSE_ART,
  WELL_ART,
  SOIL_ART,
  CROP_ART,
  PROP_ART,
  FISH_ART,
} from './farm-art-data.mjs';
import { eventSvg } from './art.mjs';

const ORIGIN_X = 442;
const ORIGIN_Y = 232;
const STEP_X = 66;
const STEP_Y = 34;

const PROP_LAYOUT = {
  scarecrow: { w: 86, h: 98, yOff: 4, motion: 'live-sway' },
  windchime: { w: 86, h: 102, yOff: 4, motion: 'live-sway' },
  lantern: { w: 72, h: 96, yOff: 4, motion: 'live-static', glowsAtNight: true },
  bridge: { w: 146, h: 102, yOff: 22, motion: 'live-static', noShadow: true },
  koinobori: { w: 92, h: 112, yOff: 6, motion: 'live-sway' },
  pavilion: { w: 126, h: 122, yOff: 8, motion: 'live-static' },
  mailbox: { w: 68, h: 86, yOff: 4, motion: 'live-static' },
  flowerbed: { w: 98, h: 84, yOff: 8, motion: 'live-breathe' },
  haystack: { w: 96, h: 88, yOff: 6, motion: 'live-static' },
  doghouse: { w: 102, h: 94, yOff: 8, motion: 'live-breathe' },
  swing: { w: 110, h: 106, yOff: 6, motion: 'live-swing' },
  windmill: { w: 114, h: 126, yOff: 6, motion: 'live-breeze' },
};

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

function renderBackdropAndSkyEffects(backdropId, weatherId, isDark, thinkingOn) {
  const bgHref = BG_ART[backdropId] || BG_ART.meadow;
  const cloudDur = thinkingOn ? '32s' : '50s';

  const rainbow = weatherId === 'rainbow'
    ? `
      <g opacity="${isDark ? '0.38' : '0.62'}" pointer-events="none">
        <path d="M170 154 A310 215 0 0 1 790 154" fill="none" stroke="#f27474" stroke-width="6.5"/>
        <path d="M176.5 154 A303.5 208.5 0 0 1 783.5 154" fill="none" stroke="#f7b759" stroke-width="6.5"/>
        <path d="M183 154 A297 202 0 0 1 777 154" fill="none" stroke="#f7e36f" stroke-width="6.5"/>
        <path d="M189.5 154 A290.5 195.5 0 0 1 770.5 154" fill="none" stroke="#7bd682" stroke-width="6.5"/>
        <path d="M196 154 A284 189 0 0 1 764 154" fill="none" stroke="#70c7ed" stroke-width="6.5"/>
        <path d="M202.5 154 A277.5 182.5 0 0 1 757.5 154" fill="none" stroke="#ad92f2" stroke-width="6.5"/>
      </g>
    `
    : '';

  const sunRays = !isDark && (weatherId === 'sunny' || weatherId === 'rainbow')
    ? `
      <g opacity="0.22" pointer-events="none">
        <polygon points="860,0 960,0 740,260 650,260" fill="url(#fsSunBeam)"/>
        <polygon points="790,0 850,0 590,220 530,220" fill="url(#fsSunBeam)"/>
      </g>
    `
    : '';

  const softClouds = `
    <g fill="${isDark ? 'rgba(180,205,232,0.16)' : 'rgba(255,255,255,0.42)'}" pointer-events="none">
      <g>
        <animateTransform attributeName="transform" type="translate" values="-110 0; 1020 0" dur="${cloudDur}" repeatCount="indefinite"/>
        <ellipse cx="0" cy="46" rx="46" ry="13"/><circle cx="-18" cy="39" r="15"/><circle cx="12" cy="37" r="17"/>
      </g>
    </g>
  `;

  let weatherTint = '';
  if (weatherId === 'rainy' && !isDark) {
    weatherTint = '<rect x="0" y="0" width="960" height="500" fill="rgba(54,84,104,0.22)" pointer-events="none"/>';
  } else if (weatherId === 'cloudy' && !isDark) {
    weatherTint = '<rect x="0" y="0" width="960" height="500" fill="rgba(128,150,164,0.12)" pointer-events="none"/>';
  }

  return `
    <defs>
      <linearGradient id="fsSunBeam" x1="0.8" y1="0" x2="0.2" y2="1">
        <stop offset="0%" stop-color="#fff4bd" stop-opacity="0.85"/>
        <stop offset="100%" stop-color="#fff4bd" stop-opacity="0"/>
      </linearGradient>
      <radialGradient id="fsWarmGlow" cx="50%" cy="50%" r="50%">
        <stop offset="0%" stop-color="rgba(255,220,122,0.72)"/>
        <stop offset="55%" stop-color="rgba(255,196,86,0.24)"/>
        <stop offset="100%" stop-color="rgba(255,190,70,0)"/>
      </radialGradient>
      <radialGradient id="fsReadyGlow" cx="50%" cy="50%" r="50%">
        <stop offset="0%" stop-color="rgba(255,232,126,0.55)"/>
        <stop offset="100%" stop-color="rgba(255,214,88,0)"/>
      </radialGradient>
    </defs>

    <!-- Hand-painted courtyard backdrop (with subtle bleed for 2.5D parallax) -->
    <g class="parallax-bg">
      <image href="${bgHref}" x="-12" y="-8" width="984" height="516" preserveAspectRatio="xMidYMid slice"/>
      ${rainbow}
      ${softClouds}
      ${sunRays}
      ${weatherTint}
    </g>
  `;
}

function renderFence(fenceId, isDark) {
  const strokeWood = isDark ? '#54381e' : '#734b26';
  const fillWood = isDark ? '#7d5734' : '#b37e49';
  const makeLine = (x1, y1, x2, y2, count) => {
    const parts = [];
    for (let i = 0; i <= count; i++) {
      const t = i / count;
      const x = x1 + (x2 - x1) * t;
      const y = y1 + (y2 - y1) * t;
      if (fenceId === 'white') {
        parts.push(`<path d="M${(x - 3.2).toFixed(1)} ${(y - 14).toFixed(1)} L${x.toFixed(1)} ${(y - 20).toFixed(1)} L${(x + 3.2).toFixed(1)} ${(y - 14).toFixed(1)} V${y.toFixed(1)} H${(x - 3.2).toFixed(1)} Z" fill="${isDark ? '#ccd6d0' : '#fafcf8'}" stroke="${isDark ? '#6f8077' : '#96a89e'}" stroke-width="1"/>`);
      } else if (fenceId === 'bamboo') {
        parts.push(`<line x1="${x.toFixed(1)}" y1="${(y - 19).toFixed(1)}" x2="${x.toFixed(1)}" y2="${y.toFixed(1)}" stroke="${isDark ? '#427d4e' : '#539c5d'}" stroke-width="4" stroke-linecap="round"/>`);
        parts.push(`<line x1="${(x - 1.8).toFixed(1)}" y1="${(y - 11).toFixed(1)}" x2="${(x + 1.8).toFixed(1)}" y2="${(y - 11).toFixed(1)}" stroke="#d9b66a" stroke-width="1.6"/>`);
      } else if (fenceId === 'wrought') {
        parts.push(`<line x1="${x.toFixed(1)}" y1="${(y - 18).toFixed(1)}" x2="${x.toFixed(1)}" y2="${y.toFixed(1)}" stroke="${isDark ? '#64727a' : '#354045'}" stroke-width="2.1"/>`);
        parts.push(`<circle cx="${x.toFixed(1)}" cy="${(y - 19.5).toFixed(1)}" r="1.9" fill="#e0b243"/>`);
      } else {
        parts.push(`<rect x="${(x - 2.9).toFixed(1)}" y="${(y - 18).toFixed(1)}" width="5.8" height="18" rx="1.4" fill="${fillWood}" stroke="${strokeWood}" stroke-width="1"/>`);
      }
    }
    const railColor =
      fenceId === 'white'
        ? (isDark ? '#bac7c1' : '#f0f5ef')
        : fenceId === 'bamboo'
          ? (isDark ? '#4f915b' : '#68b371')
          : fenceId === 'wrought'
            ? (isDark ? '#546169' : '#333d42')
            : fillWood;
    const railStroke =
      fenceId === 'white'
        ? '#8ea197'
        : fenceId === 'bamboo'
          ? '#36693f'
          : fenceId === 'wrought'
            ? '#1e2426'
            : strokeWood;
    return `
      <line x1="${x1}" y1="${y1 + 2}" x2="${x2}" y2="${y2 + 2}" stroke="rgba(16,30,14,0.28)" stroke-width="5" stroke-linecap="round"/>
      <line x1="${x1}" y1="${y1 - 12}" x2="${x2}" y2="${y2 - 12}" stroke="${railColor}" stroke-width="3.2" stroke-linecap="round"/>
      <line x1="${x1}" y1="${y1 - 5}" x2="${x2}" y2="${y2 - 5}" stroke="${railColor}" stroke-width="3.2" stroke-linecap="round"/>
      <line x1="${x1}" y1="${y1 - 12}" x2="${x2}" y2="${y2 - 12}" stroke="${railStroke}" stroke-width="0.9" opacity="0.6"/>
      ${parts.join('')}
    `;
  };

  return `
    <g class="farm-fence parallax-mid" opacity="0.92" pointer-events="none">
      ${makeLine(328, 166, 650, 166, 10)}
      ${makeLine(18, 240, 18, 444, 6)}
    </g>
  `;
}

function renderFarmhouse(houseId, isDark, thinkingOn) {
  const src = HOUSE_ART[houseId] || HOUSE_ART.cottage;
  const smokeDur = thinkingOn ? '3.4s' : '6.2s';
  const showSmoke = houseId === 'cottage' || houseId === 'redbrick';

  return `
    <g class="farm-house parallax-mid">
      <ellipse cx="176" cy="196" rx="84" ry="18" fill="rgba(18,34,16,0.3)"/>
      ${isDark ? '<circle cx="184" cy="166" r="68" fill="url(#fsWarmGlow)" opacity="0.72"/>' : ''}
      ${showSmoke ? `
        <g fill="rgba(255,255,255,${isDark ? '0.28' : '0.52'})" pointer-events="none">
          <circle cx="206" cy="60" r="5">
            <animate attributeName="cy" values="66;26" dur="${smokeDur}" repeatCount="indefinite"/>
            <animate attributeName="cx" values="206;224" dur="${smokeDur}" repeatCount="indefinite"/>
            <animate attributeName="r" values="4;11" dur="${smokeDur}" repeatCount="indefinite"/>
            <animate attributeName="opacity" values="0.62;0" dur="${smokeDur}" repeatCount="indefinite"/>
          </circle>
          <circle cx="208" cy="54" r="4">
            <animate attributeName="cy" values="64;22" dur="${smokeDur}" begin="1.8s" repeatCount="indefinite"/>
            <animate attributeName="cx" values="208;228" dur="${smokeDur}" begin="1.8s" repeatCount="indefinite"/>
            <animate attributeName="r" values="3.5;10" dur="${smokeDur}" begin="1.8s" repeatCount="indefinite"/>
            <animate attributeName="opacity" values="0.54;0" dur="${smokeDur}" begin="1.8s" repeatCount="indefinite"/>
          </circle>
        </g>
      ` : ''}
      <g class="sprite-shadow">
        <image href="${src}" x="70" y="34" width="212" height="174" preserveAspectRatio="xMidYMax meet"/>
      </g>
    </g>
  `;
}

function renderWell(wellId, res, isDark) {
  const src = WELL_ART[wellId] || WELL_ART.wooden;
  const canPump = res.wellCooldownLeft <= 0 && res.water < res.tankCap;
  const badgeText = res.wellCooldownLeft > 0 ? `井 ${res.wellCooldownLeft}s` : res.water >= res.tankCap ? '水满' : '打井 +2水';
  const badgeFill = canPump ? (isDark ? 'rgba(20,74,98,0.92)' : 'rgba(235,249,255,0.94)') : (isDark ? 'rgba(34,44,38,0.88)' : 'rgba(244,239,228,0.9)');
  const badgeStroke = canPump ? '#369cd1' : '#8d9991';
  const badgeTextFill = canPump ? (isDark ? '#a8e6ff' : '#125478') : (isDark ? '#aebdb3' : '#57635b');

  return `
    <g class="parallax-mid">
      <g class="scene-well ${canPump ? 'clickable' : ''}" transform="translate(94, 304)"
         data-act="pump_well" role="button" tabindex="0">
        <ellipse cx="0" cy="4" rx="38" ry="12" fill="rgba(16,32,16,0.3)"/>
        <g class="sprite-shadow ${wellId === 'waterwheel' || wellId === 'fountain' ? 'live-breeze' : ''}">
          <image href="${src}" x="-51" y="-92" width="102" height="102" preserveAspectRatio="xMidYMax meet"/>
        </g>
        <g transform="translate(0, 17)">
          <rect x="-32" y="-9.5" width="64" height="18.5" rx="9.25" fill="${badgeFill}" stroke="${badgeStroke}" stroke-width="1.2"/>
          <text x="0" y="3" text-anchor="middle" font-size="10" font-weight="700" fill="${badgeTextFill}" data-scene-well-label="1">${badgeText}</text>
        </g>
      </g>
    </g>
  `;
}

function renderCornerPondOverlay(snap, thinkingOn) {
  const activeFish = (snap.pond?.slots || []).filter((s) => s.unlocked && s.fishId);
  const rip = snap.pond?.wildRipple;

  // Hand-painted swimming fish gliding gracefully inside the painted pond basin (x: 680..895, y: 215..295)
  const fishSprites = activeFish.slice(0, 4).map((slot, idx) => {
    const src = FISH_ART[slot.fishId] || FISH_ART.crucian;
    const laneY = 232 + idx * 16;
    const x1 = 716 + (idx % 2) * 26;
    const x2 = 860 - (idx % 2) * 24;
    const dur = ((thinkingOn ? 6.8 : 10.6) + idx * 1.9).toFixed(1);
    return `
      <g opacity="0.94">
        <animateTransform attributeName="transform" type="translate"
          values="${x1} ${laneY}; ${x2} ${laneY - 4}; ${x1} ${laneY}" dur="${dur}s" repeatCount="indefinite"/>
        <ellipse cx="0" cy="11" rx="14" ry="4" fill="rgba(8,36,46,0.22)"/>
        <image href="${src}" x="-20" y="-14" width="40" height="28" preserveAspectRatio="xMidYMid meet"/>
      </g>
    `;
  }).join('');

  return `
    <g class="scene-pond parallax-mid clickable" data-act="goto_tab" data-tab="pond" role="button" tabindex="0">
      <!-- Transparent hit target directly over the painted pond -->
      <ellipse cx="792" cy="258" rx="126" ry="54" fill="rgba(255,255,255,0.001)"/>

      <!-- Subtle live water shimmer ripples over painted pond -->
      <ellipse cx="752" cy="264" rx="30" ry="10" fill="none" stroke="rgba(255,255,255,0.34)" stroke-width="1.3">
        <animate attributeName="rx" values="14;40;14" dur="5.5s" repeatCount="indefinite"/>
        <animate attributeName="opacity" values="0.45;0.04;0.45" dur="5.5s" repeatCount="indefinite"/>
      </ellipse>
      <ellipse cx="852" cy="246" rx="26" ry="8.5" fill="none" stroke="rgba(255,255,255,0.28)" stroke-width="1.2">
        <animate attributeName="rx" values="12;34;12" dur="6.8s" repeatCount="indefinite"/>
        <animate attributeName="opacity" values="0.38;0.04;0.38" dur="6.8s" repeatCount="indefinite"/>
      </ellipse>

      ${fishSprites}

      ${rip ? `
        <g>
          <circle cx="838" cy="272" r="9" fill="none" stroke="#ffe275" stroke-width="2.4">
            <animate attributeName="r" values="6;24" dur="1.3s" repeatCount="indefinite"/>
            <animate attributeName="opacity" values="0.95;0" dur="1.3s" repeatCount="indefinite"/>
          </circle>
          <g transform="translate(838, 298)">
            <rect x="-34" y="-9.5" width="68" height="18.5" rx="9.25" fill="#fdf3cf" stroke="#d99b26" stroke-width="1.4"/>
            <text x="0" y="3" text-anchor="middle" font-size="10" font-weight="700" fill="#4d3200">野鱼咬钩</text>
          </g>
        </g>
      ` : `
        <g transform="translate(848, 304)">
          <rect x="-36" y="-9" width="72" height="18" rx="9" fill="rgba(14,42,54,0.78)" stroke="rgba(255,255,255,0.28)" stroke-width="1"/>
          <text x="0" y="3" text-anchor="middle" font-size="10" font-weight="600" fill="#ebfbff">鱼塘 · ${activeFish.length} 尾</text>
        </g>
      `}
    </g>
  `;
}

function getSoilSpriteHref(level) {
  if (level >= 10) return SOIL_ART.gold;
  if (level >= 7) return SOIL_ART.black;
  if (level >= 4) return SOIL_ART.fertile;
  return SOIL_ART.normal;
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

  const items = plots.map((plot, index) => {
    const col = index % 4;
    const row = Math.floor(index / 4);
    const cx = ORIGIN_X + (col - row) * STEP_X;
    const cy = ORIGIN_Y + (col + row) * STEP_Y;
    return { plot, col, row, cx, cy, depth: col + row };
  });
  items.sort((a, b) => a.depth - b.depth || a.col - b.col);

  const hw = 60;
  const hh = 30.5;

  // Pass 1: Hand-painted 3D soil slabs & locked grassy unlock markers
  const baseLayer = items.map(({ plot, cx, cy }) => {
    const topPt = `${cx},${cy - hh}`;
    const rightPt = `${cx + hw},${cy}`;
    const botPt = `${cx},${cy + hh}`;
    const leftPt = `${cx - hw},${cy}`;

    if (!plot.unlocked) {
      const isNext = plot.id === snap.nextPlotId;
      const canBuy = isNext && (res.tokenEnergy || 0) >= (plot.unlockCost || 0);
      return `
        <g class="iso-plot locked ${isNext ? 'next-unlock clickable' : ''}"
           data-act="${isNext ? 'buy_plot' : 'select_plot'}" data-plot="${plot.id}">
          <polygon points="${topPt} ${rightPt} ${botPt} ${leftPt}"
                   fill="${isDark ? 'rgba(26,52,38,0.45)' : 'rgba(255,255,255,0.22)'}"
                   stroke="${isNext ? '#8f72eb' : 'rgba(255,255,255,0.42)'}"
                   stroke-width="${isNext ? 2.1 : 1.3}" stroke-dasharray="5 4"/>
          ${isNext ? `
            <g transform="translate(${cx}, ${cy + 2})">
              <line x1="0" y1="8" x2="0" y2="-8" stroke="#6e4824" stroke-width="2.6"/>
              <rect x="-31" y="-19" width="62" height="20" rx="6"
                    fill="${canBuy ? '#694cd6' : 'rgba(30,36,34,0.84)'}"
                    stroke="${canBuy ? '#d4c7ff' : '#a8b0a8'}" stroke-width="1.3"/>
              <text x="0" y="-10" text-anchor="middle" font-size="8.8" font-weight="700" fill="#ffffff">开垦 #${plot.id}</text>
              <text x="0" y="-1" text-anchor="middle" font-size="8.4" font-weight="700" fill="#ffe68c">${plot.unlockCost} 能量</text>
            </g>
          ` : `
            <g transform="translate(${cx}, ${cy + 3})">
              <rect x="-24" y="-8" width="48" height="15" rx="7.5" fill="rgba(22,36,24,0.52)"/>
              <text x="0" y="2.4" text-anchor="middle" font-size="8.6" font-weight="600" fill="#eef5eb">#${plot.id} 待垦</text>
            </g>
          `}
        </g>
      `;
    }

    const soilHref = getSoilSpriteHref(plot.level);
    const isSelected = plot.id === selectedPlotId;
    const isGrowingBoost = thinkingOn && plot.cropId && !plot.ready;
    const dryCls = plot.moisture < 30 ? 'soil-dry' : plot.moisture > 72 ? 'soil-wet' : '';

    return `
      <g class="iso-plot unlocked clickable ${isSelected ? 'selected' : ''} ${plot.ready ? 'ready' : ''} ${isGrowingBoost ? 'boosted' : ''}"
         data-act="scene_plot_click" data-plot="${plot.id}" data-tool="${esc(activeTool)}">
        <image class="iso-soil-img ${dryCls}" href="${soilHref}"
               x="${cx - 67}" y="${cy - 41}" width="134" height="90" preserveAspectRatio="xMidYMid meet"/>
        ${isSelected || isGrowingBoost ? `
          <polygon points="${topPt} ${rightPt} ${botPt} ${leftPt}" fill="none"
                   stroke="${isSelected ? '#ffe270' : '#42e0b6'}" stroke-width="${isSelected ? 2.6 : 1.8}"
                   pointer-events="none"/>
        ` : ''}
        ${!plot.cropId ? `
          <g opacity="0.72" transform="translate(${cx}, ${cy - 3})" pointer-events="none">
            <circle cx="0" cy="0" r="9" fill="rgba(28,20,10,0.34)"/>
            <path d="M0 -4.5v9M-4.5 0h9" stroke="#fff6df" stroke-width="1.8" stroke-linecap="round"/>
          </g>
        ` : ''}
      </g>
    `;
  }).join('');

  // Pass 2: Live2D-style animated hand-painted crops + crisp non-overlapping HUD badges
  const overlayLayer = items.map(({ plot, cx, cy }) => {
    if (!plot.unlocked) return '';
    const stage = getPlotCropStage(plot);
    const isGrowingBoost = thinkingOn && plot.cropId && !plot.ready;
    const crop = plot.cropId ? cropMap[plot.cropId] : null;
    const phaseDelay = `-${((plot.id * 0.43) % 3.1).toFixed(2)}s`;

    let cropNode = '';
    if (plot.cropId) {
      let src = CROP_ART[plot.cropId] || CROP_ART.bokchoy;
      let sz = 72;
      let yLift = 58;
      let animCls = 'live-crop-sway';
      if (stage === 'seed') {
        src = CROP_ART.seed;
        sz = 46;
        yLift = 38;
        animCls = 'live-crop-breathe';
      } else if (stage === 'sprout') {
        src = CROP_ART.sprout;
        sz = 58;
        yLift = 48;
        animCls = 'live-crop-sway';
      } else if (stage === 'growing') {
        sz = 60;
        yLift = 50;
        animCls = 'live-crop-sway';
      } else if (plot.ready) {
        sz = 76;
        yLift = 62;
        animCls = 'live-crop-ready';
      }

      cropNode = `
        <g pointer-events="none">
          ${plot.ready ? `<ellipse cx="${cx}" cy="${cy - 4}" rx="34" ry="16" fill="url(#fsReadyGlow)"/>` : ''}
          <ellipse cx="${cx}" cy="${cy + 3}" rx="${Math.round(sz * 0.28)}" ry="6" fill="rgba(18,12,6,0.28)"/>
          <g class="crop-live-wrap ${animCls} ${thinkingOn && !plot.ready ? 'boost-speed' : ''}" style="animation-delay:${phaseDelay}">
            <image href="${src}" x="${cx - sz / 2}" y="${cy - yLift}" width="${sz}" height="${sz}" preserveAspectRatio="xMidYMax meet"/>
          </g>
        </g>
      `;
    }

    let pillText = `#${plot.id} 空田`;
    let pillFill = 'rgba(22,28,22,0.82)';
    let pillTextFill = '#f7f5ee';
    if (plot.ready && crop) {
      pillText = `${crop.name} 可收`;
      pillFill = '#e8ae28';
      pillTextFill = '#241700';
    } else if (plot.cropId && crop) {
      pillText = `${plot.pct}% · ${fmtSecShort(plot.growNeedSec - plot.progressSec)}`;
      if (isGrowingBoost) pillFill = 'rgba(14,126,100,0.92)';
    } else if (plot.soilFreshness < 100) {
      pillText = `#${plot.id} 地力${plot.soilFreshness}%`;
    }

    const ev = plot.event;
    const evLabel = ev ? (ev.type === 'ladybug' ? '捉虫' : ev.type === 'weed' ? '除草' : '收露') : '';

    return `
      <g class="iso-plot-overlay">
        ${cropNode}
        <!-- Compact Lv badge tucked cleanly inside top-left shoulder -->
        <g transform="translate(${cx - 24}, ${cy - 14})" pointer-events="none">
          <rect x="-14" y="-6.5" width="28" height="12" rx="6"
                fill="${plot.isLagging ? '#e5ab26' : 'rgba(20,24,20,0.78)'}"
                stroke="${plot.level >= 10 ? '#ffe482' : 'rgba(255,255,255,0.28)'}" stroke-width="0.9"/>
          <text x="0" y="2.4" text-anchor="middle" font-size="8" font-weight="700"
                fill="${plot.isLagging ? '#241700' : '#f4f7f2'}">Lv.${plot.level}</text>
        </g>

        <!-- Low moisture droplet tucked inside right corner -->
        ${plot.moisture < 30 ? `
          <g transform="translate(${cx + 28}, ${cy - 8})" pointer-events="none">
            <circle cx="0" cy="0" r="6.8" fill="#e86b3e" stroke="#fff4ea" stroke-width="1.2"/>
            <path d="M0 -3.6 C0 -3.6 -2.6 -0.4 -2.6 1.4 a2.6 2.6 0 1 0 5.2 0 C2.6 -0.4 0 -3.6 0 -3.6 Z" fill="#fff"/>
          </g>
        ` : ''}

        <!-- Status pill nestled cleanly inside the lower diamond -->
        <g transform="translate(${cx}, ${cy + 16})" pointer-events="none">
          <rect x="-32" y="-7" width="64" height="13.5" rx="6.75" fill="${pillFill}"/>
          <text x="0" y="2.4" text-anchor="middle" font-size="8.2" font-weight="700"
                fill="${pillTextFill}" data-scene-plot-sub="${plot.id}">${esc(pillText)}</text>
        </g>

        <!-- Floating clickable field event bubble -->
        ${ev ? `
          <g class="scene-event-bubble clickable" transform="translate(${cx + 26}, ${cy - 34})"
             data-act="clear_event" data-plot="${plot.id}">
            <rect x="-22" y="-10" width="44" height="19" rx="9.5" fill="#fdf6dd" stroke="#e0a624" stroke-width="1.4"/>
            <g transform="translate(-18, -7)">${eventSvg(ev.type, 13)}</g>
            <text x="6.5" y="2.6" text-anchor="middle" font-size="9" font-weight="700" fill="#3a2600">${evLabel}</text>
          </g>
        ` : ''}
      </g>
    `;
  }).join('');

  return `<g class="parallax-mid">${baseLayer}${overlayLayer}</g>`;
}

function renderPlacedPropsLayer(spots, layerFilter, decorateMode, selectedDecorId, isDark, thinkingOn) {
  const filtered = spots
    .filter((s) => s.decorId && s.layer === layerFilter)
    .sort((a, b) => a.y - b.y);

  const parallaxCls = layerFilter === 'front' ? 'parallax-fg' : 'parallax-mid';

  return `<g class="${parallaxCls}">${filtered.map((spot, idx) => {
    const isPicked = decorateMode && selectedDecorId === spot.decorId;
    const cfg = PROP_LAYOUT[spot.decorId] || { w: 88, h: 88, yOff: 4, motion: 'live-static' };
    const src = PROP_ART[spot.decorId] || PROP_ART.pavilion;
    const actAttr = decorateMode
      ? `data-act="scene_decor_click" data-spot="${esc(spot.id)}" data-decor="${esc(spot.decorId)}"`
      : '';
    const delay = `-${((idx * 0.61) % 3.4).toFixed(2)}s`;

    return `
      <g class="scene-decor-item ${decorateMode ? 'editable clickable' : ''} ${isPicked ? 'picked' : ''}"
         transform="translate(${spot.x}, ${spot.y}) scale(${spot.scale || 1})" ${actAttr}>
        ${!cfg.noShadow ? `<ellipse cx="0" cy="4" rx="${Math.round(cfg.w * 0.34)}" ry="${Math.round(cfg.w * 0.11)}" fill="rgba(16,30,14,0.3)"/>` : ''}
        ${isPicked ? '<ellipse cx="0" cy="4" rx="36" ry="14" fill="rgba(245,198,66,0.3)" stroke="#ffe070" stroke-width="2.2" stroke-dasharray="4 3"/>' : ''}
        ${cfg.glowsAtNight && isDark ? '<circle cx="0" cy="-42" r="44" fill="url(#fsWarmGlow)" opacity="0.92" pointer-events="none"/>' : ''}
        <g class="prop-live-wrap sprite-shadow ${cfg.motion} ${thinkingOn ? 'boost-speed' : ''}" style="animation-delay:${delay}">
          <image href="${src}" x="${-cfg.w / 2}" y="${-cfg.h + cfg.yOff}" width="${cfg.w}" height="${cfg.h}" preserveAspectRatio="xMidYMax meet"/>
        </g>
      </g>
    `;
  }).join('')}</g>`;
}

function renderDecorSpotMarkers(spots, selectedDecor, decorateMode) {
  if (!decorateMode) return '';
  return `<g class="parallax-fg">${spots.map((spot) => {
    const compatible = selectedDecor
      ? (selectedDecor.zone === 'pond' ? spot.zone === 'pond' : spot.zone !== 'pond')
      : true;
    if (selectedDecor && !compatible) return '';
    const occupied = Boolean(spot.decorId);
    const isSame = selectedDecor && spot.decorId === selectedDecor.id;
    const ringColor = isSame ? '#ffe070' : occupied ? '#68c8f5' : '#80f0a4';
    const label = isSame ? '当前位置' : occupied ? (selectedDecor ? '点此互换' : spot.label) : (selectedDecor ? '点此摆放' : spot.label);

    return `
      <g class="decor-spot-marker clickable ${occupied ? 'occupied' : 'empty'}"
         transform="translate(${spot.x}, ${spot.y})"
         data-act="scene_spot_click" data-spot="${esc(spot.id)}">
        <ellipse cx="0" cy="2" rx="26" ry="11" fill="rgba(14,26,20,0.44)" stroke="${ringColor}" stroke-width="2.2" stroke-dasharray="5 3">
          <animate attributeName="rx" values="24;28;24" dur="1.7s" repeatCount="indefinite"/>
        </ellipse>
        <g transform="translate(0, 17)">
          <rect x="-28" y="-8" width="56" height="15" rx="7.5" fill="rgba(14,24,18,0.88)" stroke="${ringColor}" stroke-width="1"/>
          <text x="0" y="2.6" text-anchor="middle" font-size="8.8" font-weight="700" fill="${ringColor}">${esc(label)}</text>
        </g>
      </g>
    `;
  }).join('')}</g>`;
}

function renderAtmosphereOverlay(backdropId, weatherId, isDark, thinkingOn) {
  let out = '';

  // Dark-mode twilight atmosphere + crescent moon + stars + glowing night fireflies
  if (isDark) {
    out += `
      <g pointer-events="none">
        <rect x="0" y="0" width="960" height="500" fill="#10203a" opacity="0.46" style="mix-blend-mode:multiply"/>
        <circle cx="852" cy="44" r="17" fill="#fae8a8" opacity="0.92"/>
        <circle cx="860" cy="39" r="14" fill="#1a2c4a"/>
        <g fill="#fff8d6" opacity="0.78">
          <circle cx="120" cy="28" r="1.5"/><circle cx="280" cy="20" r="1.7"/><circle cx="440" cy="32" r="1.3"/>
          <circle cx="615" cy="24" r="1.6"/><circle cx="745" cy="30" r="1.4"/><circle cx="912" cy="26" r="1.5"/>
        </g>
        <!-- Drifting warm fireflies -->
        <g fill="#ffe680">
          <circle cx="310" cy="360" r="2.8" opacity="0">
            <animate attributeName="cy" values="380;310;360" dur="5.2s" repeatCount="indefinite"/>
            <animate attributeName="cx" values="300;335;300" dur="5.2s" repeatCount="indefinite"/>
            <animate attributeName="opacity" values="0;0.9;0" dur="5.2s" repeatCount="indefinite"/>
          </circle>
          <circle cx="670" cy="330" r="2.6" opacity="0">
            <animate attributeName="cy" values="345;285;345" dur="4.6s" begin="1.4s" repeatCount="indefinite"/>
            <animate attributeName="cx" values="660;700;660" dur="4.6s" begin="1.4s" repeatCount="indefinite"/>
            <animate attributeName="opacity" values="0;0.88;0" dur="4.6s" begin="1.4s" repeatCount="indefinite"/>
          </circle>
          <circle cx="790" cy="260" r="2.4" opacity="0">
            <animate attributeName="cy" values="275;225;275" dur="5.8s" begin="2.3s" repeatCount="indefinite"/>
            <animate attributeName="opacity" values="0;0.85;0" dur="5.8s" begin="2.3s" repeatCount="indefinite"/>
          </circle>
        </g>
      </g>
    `;
  }

  // Backdrop living ambient particles (drifting sakura petals or autumn maple leaves)
  if (backdropId === 'sakura') {
    const petals = [140, 320, 520, 710, 860].map((x, i) => `
      <ellipse cx="${x}" cy="${30 + i * 16}" rx="4" ry="2.2" fill="#ffc7dc" opacity="0">
        <animateTransform attributeName="transform" type="translate" values="0 0; 65 180; 110 340" dur="${(6.5 + i * 0.9).toFixed(1)}s" begin="${(i * 1.1).toFixed(1)}s" repeatCount="indefinite"/>
        <animate attributeName="opacity" values="0;0.9;0" dur="${(6.5 + i * 0.9).toFixed(1)}s" begin="${(i * 1.1).toFixed(1)}s" repeatCount="indefinite"/>
      </ellipse>
    `).join('');
    out += `<g pointer-events="none">${petals}</g>`;
  } else if (backdropId === 'autumn') {
    const leaves = [160, 410, 680, 840].map((x, i) => `
      <ellipse cx="${x}" cy="${24 + i * 18}" rx="4.5" ry="2.5" fill="${i % 2 ? '#e88b35' : '#d94f2b'}" opacity="0">
        <animateTransform attributeName="transform" type="translate" values="0 0; -50 175; -90 350" dur="${(7 + i * 1.1).toFixed(1)}s" begin="${(i * 1.3).toFixed(1)}s" repeatCount="indefinite"/>
        <animate attributeName="opacity" values="0;0.88;0" dur="${(7 + i * 1.1).toFixed(1)}s" begin="${(i * 1.3).toFixed(1)}s" repeatCount="indefinite"/>
      </ellipse>
    `).join('');
    out += `<g pointer-events="none">${leaves}</g>`;
  }

  // Animated rain streaks
  if (weatherId === 'rainy') {
    const streaks = [];
    for (let i = 0; i < 20; i++) {
      const x = 32 + i * 48;
      const y = (i * 37) % 130;
      const dur = (0.8 + (i % 4) * 0.14).toFixed(2);
      streaks.push(`
        <line x1="${x}" y1="${y}" x2="${x - 10}" y2="${y + 24}" stroke="rgba(218,242,255,0.58)" stroke-width="1.5" stroke-linecap="round">
          <animateTransform attributeName="transform" type="translate" values="0 -40; -65 460" dur="${dur}s" repeatCount="indefinite"/>
        </line>
      `);
    }
    out += `<g pointer-events="none">${streaks.join('')}</g>`;
  }

  // AI 1.50x thinking boost glowing emerald energy motes
  if (thinkingOn) {
    const motes = [295, 390, 475, 565, 645].map((x, idx) => `
      <circle cx="${x}" cy="${430 - idx * 14}" r="3.4" fill="#52f5ca" opacity="0">
        <animate attributeName="cy" values="${435 - idx * 12};${215 - idx * 10}" dur="${(2.4 + idx * 0.35).toFixed(2)}s" repeatCount="indefinite"/>
        <animate attributeName="opacity" values="0;0.88;0" dur="${(2.4 + idx * 0.35).toFixed(2)}s" repeatCount="indefinite"/>
      </circle>
    `).join('');
    out += `<g pointer-events="none">${motes}</g>`;
  }

  return out;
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
    <svg class="farm-scene-svg ${decorateMode ? 'decorate-active' : ''}" viewBox="0 0 960 500" preserveAspectRatio="xMidYMid meet" role="img" aria-label="2.5D 手绘摸鱼田园实景">
      ${renderBackdropAndSkyEffects(equipped.backdrop, weatherId, isDark, thinkingOn)}
      ${renderFence(equipped.fence, isDark)}
      ${renderFarmhouse(equipped.house, isDark, thinkingOn)}
      ${renderCornerPondOverlay(snap, thinkingOn)}
      ${renderPlacedPropsLayer(spots, 'pond', decorateMode, selectedDecorId, isDark, thinkingOn)}
      ${renderPlacedPropsLayer(spots, 'back', decorateMode, selectedDecorId, isDark, thinkingOn)}
      ${renderWell(equipped.well, snap.resources || {}, isDark)}
      ${renderIsometricPlots(snap, cropMap, { selectedPlotId, activeTool, isDark, thinkingOn })}
      ${renderPlacedPropsLayer(spots, 'front', decorateMode, selectedDecorId, isDark, thinkingOn)}
      ${renderDecorSpotMarkers(spots, selectedDecor, decorateMode)}
      ${renderAtmosphereOverlay(equipped.backdrop, weatherId, isDark, thinkingOn)}
    </svg>
  `;
}
