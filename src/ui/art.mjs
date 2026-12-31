// Bespoke Zero-Emoji Vector Art & Icon Library for Token Farm · Botanical Atelier Edition
// Every UI icon, plant growth stage, aquatic creature, weather symbol, event, and decor
// is crafted purely in geometric SVG code — ZERO Unicode emojis.

export function uiIcon(name, size = 15, cls = '') {
  const paths = {
    bolt: '<path d="M13 2L4.5 13H11L9.8 22L19.5 10.5H12.8L13 2Z" fill="currentColor" fill-opacity="0.18" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/>',
    drop: '<path d="M12 2.8C12 2.8 5.5 10 5.5 14.4a6.5 6.5 0 1 0 13 0C18.5 10 12 2.8 12 2.8Z" fill="currentColor" fill-opacity="0.18" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/><path d="M9.5 14.8a2.5 2.5 0 0 0 2.5 2.5" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/>',
    coin: '<circle cx="12" cy="12" r="8.5" fill="currentColor" fill-opacity="0.16" stroke="currentColor" stroke-width="1.8"/><rect x="9.3" y="9.3" width="5.4" height="5.4" rx="1" stroke="currentColor" stroke-width="1.6"/>',
    bug: '<ellipse cx="12" cy="13.2" rx="4.6" ry="5.6" fill="currentColor" fill-opacity="0.16" stroke="currentColor" stroke-width="1.7"/><path d="M12 7.6v11.2M8.2 9.4l-2.7-1.6M15.8 9.4l2.7-1.6M7.4 13.5H4.5M16.6 13.5h2.9M8.5 17.2l-2.5 1.8M15.5 17.2l2.5 1.8M9.5 6.2L8 4M14.5 6.2L16 4" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/>',
    bubble: '<circle cx="9.5" cy="14" r="4.8" fill="currentColor" fill-opacity="0.18" stroke="currentColor" stroke-width="1.7"/><circle cx="16.5" cy="8.5" r="3" fill="currentColor" fill-opacity="0.16" stroke="currentColor" stroke-width="1.6"/><circle cx="16.8" cy="16.5" r="1.6" fill="currentColor"/>',
    brain: '<path d="M9.5 5.2a3.3 3.3 0 0 0-5 2.8c0 1 .4 1.9 1.1 2.5A3.2 3.2 0 0 0 4 13.3a3.3 3.3 0 0 0 2.3 3.1A3 3 0 0 0 9.2 19c1.2 0 2.2-.7 2.8-1.6.6.9 1.6 1.6 2.8 1.6a3 3 0 0 0 2.9-2.6 3.3 3.3 0 0 0 2.3-3.1 3.2 3.2 0 0 0-1.6-2.8c.7-.6 1.1-1.5 1.1-2.5a3.3 3.3 0 0 0-5-2.8A2.8 2.8 0 0 0 12 4a2.8 2.8 0 0 0-2.5 1.2Z" fill="currentColor" fill-opacity="0.14" stroke="currentColor" stroke-width="1.65" stroke-linejoin="round"/><path d="M12 4.5v13.5" stroke="currentColor" stroke-width="1.4" stroke-dasharray="2 2"/>',
    sun: '<circle cx="12" cy="12" r="4.3" fill="currentColor" fill-opacity="0.24" stroke="currentColor" stroke-width="1.8"/><path d="M12 2.5v2.4M12 19.1v2.4M2.5 12h2.4M19.1 12h2.4M5.3 5.3l1.7 1.7M17 17l1.7 1.7M18.7 5.3L17 7M7 17l-1.7 1.7" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"/>',
    moon: '<path d="M19 14.5A7.5 7.5 0 0 1 9.5 5a7.5 7.5 0 1 0 9.5 9.5Z" fill="currentColor" fill-opacity="0.18" stroke="currentColor" stroke-width="1.75" stroke-linejoin="round"/>',
    cloud: '<path d="M7.2 18h10a4 4 0 0 0 .7-7.9A5.5 5.5 0 0 0 7.5 8.5 4.2 4.2 0 0 0 7.2 18Z" fill="currentColor" fill-opacity="0.16" stroke="currentColor" stroke-width="1.75" stroke-linejoin="round"/>',
    rain: '<path d="M6.8 14.5h10.5a3.5 3.5 0 0 0 .6-7A5 5 0 0 0 8 6.2a3.8 3.8 0 0 0-1.2 8.3Z" fill="currentColor" fill-opacity="0.16" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round"/><path d="M8.5 17.5l-1 3M12.5 17.5l-1 3M16.5 17.5l-1 3" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"/>',
    rainbow: '<path d="M3.5 17.5a8.5 8.5 0 0 1 17 0" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/><path d="M6.5 17.5a5.5 5.5 0 0 1 11 0" fill="none" stroke="currentColor" stroke-width="1.7" stroke-opacity="0.7" stroke-linecap="round"/><path d="M9.5 17.5a2.5 2.5 0 0 1 5 0" fill="none" stroke="currentColor" stroke-width="1.6" stroke-opacity="0.45" stroke-linecap="round"/>',
    leaf: '<path d="M19.5 4.5C11.5 4.5 6 8.8 5.2 16.5c-.1 1 .7 2 1.8 1.9 7.7-.8 12.5-6.2 12.5-13.9Z" fill="currentColor" fill-opacity="0.18" stroke="currentColor" stroke-width="1.75" stroke-linejoin="round"/><path d="M5.5 18.5c3.5-3.8 7.5-7 12.5-12" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/>',
    fish: '<path d="M16.8 12c-2.6-3.7-7.4-4.5-11.2-1.8L3 8v8l2.6-2.2c3.8 2.7 8.6 1.9 11.2-1.8Z" fill="currentColor" fill-opacity="0.18" stroke="currentColor" stroke-width="1.75" stroke-linejoin="round"/><path d="M16.8 12l4-3.6v7.2l-4-3.6Z" fill="currentColor" fill-opacity="0.24" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"/><circle cx="10.2" cy="11.2" r="1" fill="currentColor"/>',
    market: '<path d="M4 9.5h16l-1.2 10H5.2L4 9.5Z" fill="currentColor" fill-opacity="0.14" stroke="currentColor" stroke-width="1.75" stroke-linejoin="round"/><path d="M3.2 9.5L5.5 4.5h13l2.3 5" stroke="currentColor" stroke-width="1.75" stroke-linejoin="round"/><path d="M9.5 13.5v3M14.5 13.5v3" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/>',
    chart: '<path d="M4 19.5h16" stroke="currentColor" stroke-width="1.75" stroke-linecap="round"/><rect x="5.5" y="12" width="3.2" height="7.5" rx="0.8" fill="currentColor" fill-opacity="0.2" stroke="currentColor" stroke-width="1.6"/><rect x="10.4" y="8" width="3.2" height="11.5" rx="0.8" fill="currentColor" fill-opacity="0.25" stroke="currentColor" stroke-width="1.6"/><rect x="15.3" y="4.5" width="3.2" height="15" rx="0.8" fill="currentColor" fill-opacity="0.32" stroke="currentColor" stroke-width="1.6"/>',
    sync: '<path d="M19 8a7.5 7.5 0 0 0-13.2-1.5M5 16a7.5 7.5 0 0 0 13.2 1.5" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/><path d="M19.5 3.8v4.5h-4.5M4.5 20.2v-4.5H9" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/>',
    glasses: '<rect x="3" y="9" width="7.2" height="5.5" rx="2.4" fill="currentColor" fill-opacity="0.14" stroke="currentColor" stroke-width="1.75"/><rect x="13.8" y="9" width="7.2" height="5.5" rx="2.4" fill="currentColor" fill-opacity="0.14" stroke="currentColor" stroke-width="1.75"/><path d="M10.2 11.4h3.6" stroke="currentColor" stroke-width="1.75"/>',
    well: '<path d="M5 11.5h14v7.5a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2v-7.5Z" fill="currentColor" fill-opacity="0.14" stroke="currentColor" stroke-width="1.7"/><path d="M7.5 11.5V6.2L12 3.5l4.5 2.7v5.3M12 7v4.5" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"/>',
    basket: '<path d="M4.5 10.5h15l-1.5 8.5H6L4.5 10.5Z" fill="currentColor" fill-opacity="0.16" stroke="currentColor" stroke-width="1.75" stroke-linejoin="round"/><path d="M8 10.5L10.2 5h3.6L16 10.5M9.5 14v2.5M14.5 14v2.5" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/>',
    lock: '<rect x="5.5" y="10.5" width="13" height="9.5" rx="2" fill="currentColor" fill-opacity="0.14" stroke="currentColor" stroke-width="1.75"/><path d="M8.5 10.5V7.8a3.5 3.5 0 0 1 7 0v2.7" stroke="currentColor" stroke-width="1.75"/>',
    sparkle: '<path d="M12 3l2.2 6.3L20.5 12l-6.3 2.2L12 20.5l-2.2-6.3L3.5 12l6.3-2.7L12 3Z" fill="currentColor" fill-opacity="0.22" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"/>',
    shovel: '<path d="M14.5 4.5l5 5M17 7l-6.5 6.5M5.2 14.2l4.6 4.6a2.4 2.4 0 0 1-3.4 0l-1.2-1.2a2.4 2.4 0 0 1 0-3.4Z" fill="currentColor" fill-opacity="0.18" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"/>',
    hook: '<path d="M14 4v10.2a3.8 3.8 0 0 1-7.6 0c0-1.2.6-2.2 1.6-2.8l1.2 1.8" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/><circle cx="14" cy="4" r="1.4" fill="currentColor"/>',
    plug: '<path d="M9 3.5v4.5M15 3.5v4.5M6.5 8h11v3.2a5.5 5.5 0 0 1-11 0V8ZM12 16.7V21" fill="currentColor" fill-opacity="0.14" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"/>',
    dollar: '<path d="M12 3v18M15.8 7.5c0-1.7-1.6-2.8-3.8-2.8s-3.6 1.1-3.6 2.7c0 1.7 1.4 2.4 3.8 2.9 2.4.5 3.8 1.2 3.8 3 0 1.8-1.6 3-4 3s-4-1.2-4-3" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/>',
    order: '<rect x="5" y="4" width="14" height="16.5" rx="2" fill="currentColor" fill-opacity="0.12" stroke="currentColor" stroke-width="1.7"/><path d="M8.5 9h7M8.5 13h7M8.5 16.8h4.5" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/>',
    decor: '<path d="M12 3.5l7 5.5v10.5H5V9l7-5.5Z" fill="currentColor" fill-opacity="0.14" stroke="currentColor" stroke-width="1.75" stroke-linejoin="round"/><path d="M9.5 19.5v-5.5h5v5.5" stroke="currentColor" stroke-width="1.6"/>',
    plus: '<path d="M12 5v14M5 12h14" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>',
    check: '<path d="M5 12.5l4.5 4.5L19 7.5" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>',
    alert: '<circle cx="12" cy="12" r="8.5" fill="currentColor" fill-opacity="0.12" stroke="currentColor" stroke-width="1.75"/><path d="M12 8v5M12 16.2h.01" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>',
    land: '<path d="M3 16.5l9 4 9-4-9-4-9 4Z" fill="currentColor" fill-opacity="0.18" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round"/><path d="M3 12l9 4 9-4M3 7.5l9 4 9-4-9-4-9 4Z" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"/>',
    shield: '<path d="M12 3L4.5 6.2v5.4c0 4.6 3.2 8.2 7.5 9.6 4.3-1.4 7.5-5 7.5-9.6V6.2L12 3Z" fill="currentColor" fill-opacity="0.18" stroke="currentColor" stroke-width="1.75" stroke-linejoin="round"/><path d="M12 8v7M8.5 11.5h7" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/>',
    play: '<path d="M7.5 5.5L18.5 12L7.5 18.5V5.5Z" fill="currentColor" fill-opacity="0.22" stroke="currentColor" stroke-width="1.75" stroke-linejoin="round"/>',
    pause: '<rect x="6.5" y="5.5" width="3.8" height="13" rx="1" fill="currentColor" fill-opacity="0.22" stroke="currentColor" stroke-width="1.7"/><rect x="13.7" y="5.5" width="3.8" height="13" rx="1" fill="currentColor" fill-opacity="0.22" stroke="currentColor" stroke-width="1.7"/>',
    fast: '<path d="M4.5 6.5L11.5 12L4.5 17.5V6.5ZM12.5 6.5L19.5 12L12.5 17.5V6.5Z" fill="currentColor" fill-opacity="0.2" stroke="currentColor" stroke-width="1.65" stroke-linejoin="round"/>',
    target: '<circle cx="12" cy="12" r="8" fill="currentColor" fill-opacity="0.1" stroke="currentColor" stroke-width="1.7"/><circle cx="12" cy="12" r="4" stroke="currentColor" stroke-width="1.6"/><circle cx="12" cy="12" r="1.4" fill="currentColor"/>',
    palette: '<path d="M12 3.5a8.5 8.5 0 1 0 0 17h1.4a2.4 2.4 0 0 0 1.7-4.1 1.6 1.6 0 0 1 1.1-2.7h1.3A3.5 3.5 0 0 0 21 10.2 6.8 6.8 0 0 0 12 3.5Z" fill="currentColor" fill-opacity="0.14" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round"/><circle cx="8" cy="10" r="1.2" fill="currentColor"/><circle cx="11.5" cy="7.5" r="1.2" fill="currentColor"/><circle cx="15.5" cy="9" r="1.2" fill="currentColor"/><circle cx="8.5" cy="14.5" r="1.2" fill="currentColor"/>',
    hand: '<path d="M9 11V5.5a1.3 1.3 0 0 1 2.6 0V10m0-3.5a1.3 1.3 0 0 1 2.6 0V10m0-2.5a1.3 1.3 0 0 1 2.6 0v5.5a5.5 5.5 0 0 1-5.5 5.5h-1A5.2 5.2 0 0 1 5.2 13.8l-1-3.2a1.3 1.3 0 0 1 2.3-1.1L9 11Z" fill="currentColor" fill-opacity="0.14" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/>',
    move: '<path d="M12 3v18M3 12h18M12 3l-2.5 2.5M12 3l2.5 2.5M12 21l-2.5-2.5M12 21l2.5-2.5M3 12l2.5-2.5M3 12l2.5 2.5M21 12l-2.5-2.5M21 12l-2.5 2.5" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"/>',
    box: '<path d="M4.5 8.5L12 4.5l7.5 4v7L12 19.5l-7.5-4v-7Z" fill="currentColor" fill-opacity="0.14" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round"/><path d="M4.5 8.5L12 12.5l7.5-4M12 12.5v7" stroke="currentColor" stroke-width="1.6"/>',
  };
  const body = paths[name] || paths.leaf;
  return `<svg class="ui-ico ${cls}" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" aria-hidden="true">${body}</svg>`;
}

// Bespoke multi-stage vector botanical illustrations for all 8 crops
export function cropSvg(cropId, stage = 'mature', ready = false, size = 54) {
  let inner = '';
  if (stage === 'empty') {
    inner = `
      <ellipse cx="32" cy="48" rx="22" ry="7" fill="rgba(54,34,18,0.28)" />
      <path d="M14 45 Q32 40 50 45" stroke="rgba(255,240,214,0.34)" stroke-width="2" fill="none" stroke-linecap="round"/>
      <path d="M18 50 Q32 46 46 50" stroke="rgba(255,240,214,0.26)" stroke-width="1.8" fill="none" stroke-linecap="round"/>
      <circle cx="32" cy="36" r="2.2" fill="rgba(255,244,218,0.55)" />
      <path d="M32 25v7M28.5 28.5h7" stroke="rgba(255,244,218,0.65)" stroke-width="1.8" stroke-linecap="round"/>
    `;
  } else if (stage === 'seed') {
    inner = `
      <ellipse cx="32" cy="50" rx="18" ry="6" fill="rgba(42,26,12,0.36)" />
      <path d="M21 50 Q32 40 43 50 Z" fill="#6b4a2e" />
      <path d="M32 44 Q32 37 32 34" stroke="#8fd674" stroke-width="2.5" stroke-linecap="round"/>
      <path d="M32 36 C26 35 24 29 29 29 C32 29 33 33 32 36Z" fill="#a8e688"/>
      <path d="M32 36 C38 35 40 29 35 29 C32 29 31 33 32 36Z" fill="#7bc45f"/>
    `;
  } else if (stage === 'sprout') {
    inner = `
      <ellipse cx="32" cy="51" rx="17" ry="5.5" fill="rgba(34,20,10,0.34)" />
      <path d="M32 50 C32 40 31 32 32 24" stroke="#63b559" stroke-width="3" stroke-linecap="round"/>
      <path d="M31.5 36 C21 34 17 24 25 22 C31 20 33 29 31.5 36Z" fill="#82cf6a"/>
      <path d="M32.5 32 C43 30 47 20 39 18 C33 17 31 25 32.5 32Z" fill="#a8e688"/>
      <path d="M32 25 C28 19 31 14 34 16 C36 18 34 22 32 25Z" fill="#c7f2a4"/>
    `;
  } else {
    const matureBody = {
      bokchoy: `
        <ellipse cx="32" cy="52" rx="18" ry="5.5" fill="rgba(26,18,10,0.32)" />
        <path d="M23 50 C14 40 12 24 22 18 C28 15 31 28 30 48Z" fill="#4da45c"/>
        <path d="M41 50 C50 40 52 24 42 18 C36 15 33 28 34 48Z" fill="#439652"/>
        <path d="M26 51 C21 38 22 18 32 13 C42 18 43 38 38 51Z" fill="#78cc6f"/>
        <path d="M28 51 C27 42 29 31 32 27 C35 31 37 42 36 51Z" fill="#eef5df"/>
        <path d="M24 49 C22 42 21 36 23 32 C26 36 27 43 27 49Z" fill="#e6f0d5"/>
        <path d="M40 49 C42 42 43 36 41 32 C38 36 37 43 37 49Z" fill="#e6f0d5"/>
      `,
      radish: `
        <ellipse cx="32" cy="52" rx="18" ry="5.5" fill="rgba(26,18,10,0.34)" />
        <path d="M32 30 C23 23 18 14 25 11 C30 9 32 20 32 30Z" fill="#5db462"/>
        <path d="M32 30 C41 23 46 14 39 11 C34 9 32 20 32 30Z" fill="#4a9e52"/>
        <path d="M32 29 C28 18 32 8 36 12 C38 15 35 23 32 29Z" fill="#8ad476"/>
        <path d="M22 33 C22 27 42 27 42 33 C42 43 35 51 32 53 C29 51 22 43 22 33Z" fill="#e6733b"/>
        <path d="M26 35 h5 M33 40 h4 M28 44 h4" stroke="#ffd2a6" stroke-width="1.6" stroke-linecap="round"/>
      `,
      rice: `
        <ellipse cx="32" cy="52" rx="19" ry="5.5" fill="rgba(26,18,10,0.32)" />
        <path d="M30 51 C28 38 22 26 16 19" stroke="#78a649" stroke-width="2.5" fill="none" stroke-linecap="round"/>
        <path d="M32 51 C32 36 33 24 38 14" stroke="#85b553" stroke-width="2.6" fill="none" stroke-linecap="round"/>
        <path d="M34 51 C38 38 43 28 49 21" stroke="#6d9c40" stroke-width="2.4" fill="none" stroke-linecap="round"/>
        <g fill="#f0c044" stroke="#b88418" stroke-width="0.9">
          <ellipse cx="17" cy="20" rx="3.2" ry="1.8" transform="rotate(-35 17 20)"/>
          <ellipse cx="21" cy="24" rx="3.2" ry="1.8" transform="rotate(-25 21 24)"/>
          <ellipse cx="38" cy="14" rx="3.4" ry="1.9" transform="rotate(28 38 14)"/>
          <ellipse cx="35" cy="19" rx="3.4" ry="1.9" transform="rotate(22 35 19)"/>
          <ellipse cx="33" cy="25" rx="3.2" ry="1.8" transform="rotate(15 33 25)"/>
          <ellipse cx="48" cy="21" rx="3.2" ry="1.8" transform="rotate(40 48 21)"/>
          <ellipse cx="44" cy="26" rx="3.2" ry="1.8" transform="rotate(32 44 26)"/>
        </g>
      `,
      strawberry: `
        <ellipse cx="32" cy="52" rx="18" ry="5.5" fill="rgba(26,18,10,0.32)" />
        <path d="M26 48 C15 41 14 26 24 23 C28 22 31 32 31 46Z" fill="#4da65a"/>
        <path d="M38 48 C49 41 50 26 40 23 C36 22 33 32 33 46Z" fill="#439650"/>
        <path d="M24 31 C24 25 40 25 40 31 C40 41 35 49 32 50 C29 49 24 41 24 31Z" fill="#e04860"/>
        <path d="M26 28 L32 23 L38 28 L35 29 L32 27 L29 29 Z" fill="#63bd67"/>
        <g fill="#ffe29c">
          <circle cx="29" cy="34" r="1"/><circle cx="35" cy="34" r="1"/>
          <circle cx="32" cy="38" r="1"/><circle cx="29" cy="42" r="1"/><circle cx="35" cy="42" r="1"/>
        </g>
        <circle cx="44" cy="22" r="4" fill="#fff7f0"/>
        <circle cx="44" cy="22" r="1.5" fill="#f0b83a"/>
      `,
      tomato: `
        <ellipse cx="32" cy="52" rx="18" ry="5.5" fill="rgba(26,18,10,0.32)" />
        <path d="M32 51 V16 M32 34 L22 28 M32 28 L42 22" stroke="#4f9952" stroke-width="2.8" stroke-linecap="round"/>
        <path d="M20 26 C15 21 20 15 26 20Z" fill="#6dc265"/>
        <path d="M44 21 C49 16 44 10 38 15Z" fill="#6dc265"/>
        <circle cx="23" cy="36" r="7.5" fill="#df483a"/>
        <circle cx="40" cy="33" r="6.8" fill="#e85846"/>
        <circle cx="32" cy="44" r="7" fill="#d13b2e"/>
        <circle cx="21" cy="33.5" r="1.8" fill="#ffb8a8" opacity="0.8"/>
        <circle cx="38" cy="30.5" r="1.5" fill="#ffb8a8" opacity="0.8"/>
        <circle cx="30" cy="41.5" r="1.6" fill="#ffb8a8" opacity="0.8"/>
      `,
      corn: `
        <ellipse cx="32" cy="52" rx="18" ry="5.5" fill="rgba(26,18,10,0.32)" />
        <path d="M32 13 C26 13 24 26 25 46 L39 46 C40 26 38 13 32 13Z" fill="#f0be35"/>
        <path d="M27 21 h10 M26.5 27 h11 M26.5 33 h11 M27 39 h10 M32 15 v30" stroke="#c98e14" stroke-width="1.2" opacity="0.6"/>
        <path d="M25 49 C16 42 15 27 24 22 C24 32 26 42 30 50Z" fill="#52a858"/>
        <path d="M39 49 C48 42 49 27 40 22 C40 32 38 42 34 50Z" fill="#46964d"/>
        <path d="M29 14 Q32 7 35 14 M32 13 V8" stroke="#f7e094" stroke-width="1.5" fill="none" stroke-linecap="round"/>
      `,
      lotus: `
        <ellipse cx="32" cy="49" rx="22" ry="7.5" fill="#3a989e" opacity="0.45"/>
        <ellipse cx="32" cy="47" rx="19" ry="6.5" fill="#489e64"/>
        <path d="M32 47 L51 45 L48 51 Z" fill="#2c7f88" opacity="0.6"/>
        <path d="M32 44 C20 40 16 28 24 22 C28 26 30 34 32 44Z" fill="#de76ab"/>
        <path d="M32 44 C44 40 48 28 40 22 C36 26 34 34 32 44Z" fill="#de76ab"/>
        <path d="M32 44 C23 34 25 18 32 13 C39 18 41 34 32 44Z" fill="#f7b3d5"/>
        <circle cx="32" cy="34" r="3" fill="#f5cc52"/>
      `,
      tea: `
        <ellipse cx="32" cy="52" rx="18" ry="5.5" fill="rgba(26,18,10,0.32)" />
        <path d="M32 51 C31 39 32 28 32 18" stroke="#6c5236" stroke-width="2.6" stroke-linecap="round"/>
        <path d="M32 40 C20 39 14 29 22 25 C28 22 32 32 32 40Z" fill="#398d64"/>
        <path d="M32 35 C44 34 50 24 42 20 C36 17 32 27 32 35Z" fill="#4ca877"/>
        <path d="M32 26 C24 21 25 12 31 12 C34 12 34 20 32 26Z" fill="#7fd19d"/>
        <path d="M32 24 C36 17 41 12 38 9 C35 8 32 16 32 24Z" fill="#c2f0cb"/>
      `,
    };
    const scale = stage === 'growing' ? 'transform="translate(32 50) scale(0.74) translate(-32 -50)"' : '';
    inner = `<g ${scale}>${matureBody[cropId] || matureBody.bokchoy}</g>`;
  }

  const halo = ready
    ? '<circle cx="32" cy="32" r="27" fill="none" stroke="#f5cb5c" stroke-width="1.8" stroke-dasharray="4 4" opacity="0.9"/>'
    : '';

  return `<svg class="crop-art" width="${size}" height="${size}" viewBox="0 0 64 64" fill="none" aria-hidden="true">${halo}${inner}</svg>`;
}

// Bespoke vector fish inner SVG groups (centered around 0,0 in ~56x32 box)
export function fishInnerGroup(fishId) {
  switch (fishId) {
    case 'shrimp':
      return `
        <path d="M-16 2 C-12 -10 8 -10 16 -2 C12 2 10 8 4 8 C-2 8 -6 4 -10 7 Z" fill="#f08365" stroke="#fff0e6" stroke-width="1.2"/>
        <path d="M-4 -6 L-2 5 M4 -5 L4 6 M10 -3 L9 4" stroke="#c84c2e" stroke-width="1.1"/>
        <path d="M-15 0 L-24 -7 M-15 2 L-23 6" stroke="#ffd2bf" stroke-width="1.2" stroke-linecap="round"/>
        <circle cx="-11" cy="-2" r="1.5" fill="#1d2224"/>
      `;
    case 'crucian':
      return `
        <path d="M13 0 L23 -8 L20 0 L23 8 Z" fill="#77bce8"/>
        <ellipse cx="0" cy="0" rx="16" ry="9" fill="#5da3d4" stroke="#dff3ff" stroke-width="1.2"/>
        <path d="M-5 -8 Q2 -15 9 -7" fill="#7fc2eb"/>
        <path d="M-12 3 Q0 7 11 2" stroke="#d9f1ff" stroke-width="1.5" fill="none" opacity="0.7"/>
        <circle cx="-9" cy="-2" r="1.8" fill="#13222e"/>
        <circle cx="-9.6" cy="-2.6" r="0.6" fill="#fff"/>
      `;
    case 'puffer':
      return `
        <path d="M12 0 L20 -5 L18 0 L20 5 Z" fill="#e5a93c"/>
        <circle cx="-1" cy="0" r="12" fill="#f2bd52" stroke="#fff3cf" stroke-width="1.2"/>
        <ellipse cx="-2" cy="5.5" rx="9" ry="5.5" fill="#fff4d6"/>
        <circle cx="4" cy="-5" r="1.8" fill="#c7831c" opacity="0.65"/>
        <circle cx="8" cy="-1" r="1.5" fill="#c7831c" opacity="0.65"/>
        <circle cx="-7" cy="-2.5" r="2" fill="#1c2022"/>
        <circle cx="-4" cy="2" r="1.8" fill="#eb7c68" opacity="0.55"/>
      `;
    case 'koi':
      return `
        <path d="M14 0 C22 -10 25 -6 21 0 C25 6 22 10 14 0Z" fill="#fff5eb" stroke="#f05a3c" stroke-width="1.1"/>
        <ellipse cx="0" cy="0" rx="16" ry="8.5" fill="#fff8f0" stroke="#e8ddd0" stroke-width="1.1"/>
        <path d="M-10 -6 C-4 -9 4 -8 7 -3 C2 1 -6 1 -10 -6Z" fill="#eb5334"/>
        <ellipse cx="7" cy="3" rx="4.5" ry="2.8" fill="#eb5334"/>
        <circle cx="1" cy="2" r="2" fill="#2c3035"/>
        <circle cx="-10" cy="-1.5" r="1.7" fill="#1d2226"/>
      `;
    case 'crab':
      return `
        <path d="M-14 -4 C-20 -11 -14 -16 -9 -10 M14 -4 C20 -11 14 -16 9 -10" stroke="#d95240" stroke-width="3" fill="none" stroke-linecap="round"/>
        <path d="M-12 5 L-18 10 M-8 7 L-12 12 M12 5 L18 10 M8 7 L12 12" stroke="#c44130" stroke-width="1.8" stroke-linecap="round"/>
        <ellipse cx="0" cy="1" rx="13" ry="8.5" fill="#e05c48" stroke="#ffd8cc" stroke-width="1.2"/>
        <circle cx="-4.5" cy="-4.5" r="1.7" fill="#1a1f22"/>
        <circle cx="4.5" cy="-4.5" r="1.7" fill="#1a1f22"/>
      `;
    case 'turtle':
      return `
        <ellipse cx="-14" cy="-1" rx="4.5" ry="3.5" fill="#63b584"/>
        <circle cx="-15.5" cy="-2" r="1.1" fill="#16241c"/>
        <ellipse cx="-7" cy="8" rx="4" ry="2.2" fill="#54a374"/>
        <ellipse cx="7" cy="8" rx="4" ry="2.2" fill="#54a374"/>
        <path d="M-11 4 C-11 -9 11 -9 11 4 Z" fill="#3a8c60" stroke="#b5ebd0" stroke-width="1.2"/>
        <polygon points="0,-6 5,-2 3,3 -3,3 -5,-2" fill="#5ab885" stroke="#286646" stroke-width="1"/>
      `;
    default:
      return `<ellipse cx="0" cy="0" rx="14" ry="8" fill="#5da3d4"/>`;
  }
}

export function fishSvg(fishId, size = 40) {
  return `<svg class="fish-art" width="${size}" height="${Math.round(size * 0.72)}" viewBox="-26 -18 52 36" fill="none" aria-hidden="true">${fishInnerGroup(fishId)}</svg>`;
}

export function eventSvg(type, size = 18) {
  if (type === 'ladybug') {
    return `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none"><ellipse cx="12" cy="13" rx="6" ry="7" fill="#d9453a"/><path d="M12 6v14" stroke="#2b1b18" stroke-width="1.5"/><circle cx="12" cy="6.5" r="3" fill="#2b1b18"/><circle cx="9.2" cy="11.5" r="1.2" fill="#2b1b18"/><circle cx="14.8" cy="11.5" r="1.2" fill="#2b1b18"/><circle cx="9.6" cy="16" r="1.1" fill="#2b1b18"/><circle cx="14.4" cy="16" r="1.1" fill="#2b1b18"/></svg>`;
  }
  if (type === 'weed') {
    return `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none"><path d="M12 20V9M12 18L6 11M12 18L18 11" stroke="#538f48" stroke-width="2" stroke-linecap="round"/><circle cx="12" cy="7" r="2.8" fill="#e8c84a"/></svg>`;
  }
  return `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none"><path d="M12 3C12 3 6 10 6 14.5a6 6 0 1 0 12 0C18 10 12 3 12 3Z" fill="#52b8e8"/><circle cx="10" cy="13.5" r="1.6" fill="#e8f9ff"/></svg>`;
}

export function decorSvg(decorId, size = 20) {
  const map = {
    scarecrow: '<path d="M12 5v15M6 12h12" stroke="#9e6d3e" stroke-width="2" stroke-linecap="round"/><path d="M7 9l5-4 5 4H7Z" fill="#d9a848"/><circle cx="12" cy="11" r="2.3" fill="#f0d7a8"/>',
    windchime: '<path d="M6 6h12M9 6v8M12 6v10M15 6v7" stroke="#5da37a" stroke-width="1.8" stroke-linecap="round"/><rect x="10.5" y="16" width="3" height="4.5" rx="0.8" fill="#e06c58"/>',
    lantern: '<path d="M6 9l6-4 6 4H6Z" fill="#707d73"/><rect x="8" y="9" width="8" height="7" rx="1" fill="#f2c464" stroke="#606d63" stroke-width="1.4"/><path d="M7 19h10M10 16v3M14 16v3" stroke="#606d63" stroke-width="1.8"/>',
    bridge: '<path d="M3 16 Q12 8 21 16" stroke="#b87e48" stroke-width="3" fill="none" stroke-linecap="round"/><path d="M6 14v5M12 12v7M18 14v5" stroke="#8f5d32" stroke-width="1.6"/>',
    koinobori: '<path d="M6 4v16" stroke="#7d8a7e" stroke-width="1.8" stroke-linecap="round"/><path d="M6 7h11l-2.5 2.5L17 12H6V7Z" fill="#e55a44"/><path d="M6 13h9l-2 2 2 2H6v-4Z" fill="#4aa0cc"/>',
    pavilion: '<path d="M4 10l8-5 8 5H4Z" fill="#5e876c"/><path d="M7 10v9M17 10v9M5 19h14" stroke="#8c633c" stroke-width="1.8" stroke-linecap="round"/>',
    mailbox: '<path d="M12 13v7" stroke="#8a603a" stroke-width="2.2" stroke-linecap="round"/><path d="M6 9.5A3.5 3.5 0 0 1 9.5 6h5A3.5 3.5 0 0 1 18 9.5V13H6V9.5Z" fill="#d94e42" stroke="#8f2920" stroke-width="1.3"/><path d="M16 9V5.5h3" stroke="#f0c446" stroke-width="1.6" stroke-linecap="round"/>',
    flowerbed: '<ellipse cx="12" cy="16" rx="8" ry="4" fill="#9ea398" stroke="#6d7369" stroke-width="1.2"/><circle cx="9" cy="13" r="3" fill="#7aa6eb"/><circle cx="15" cy="13" r="3" fill="#e68ab6"/><circle cx="12" cy="10.5" r="3.2" fill="#a28be8"/><circle cx="12" cy="10.5" r="1" fill="#fff5cc"/>',
    haystack: '<path d="M4 18c0-6 3.5-10 8-10s8 4 8 10H4Z" fill="#e5b84b" stroke="#b0821e" stroke-width="1.3"/><path d="M7 14h10M6 17h12" stroke="#c79528" stroke-width="1.3" stroke-linecap="round"/><path d="M17 17l3-9" stroke="#8f5d32" stroke-width="1.6" stroke-linecap="round"/>',
    doghouse: '<path d="M4 11l8-6 8 6v8H4v-8Z" fill="#c7884a" stroke="#7d4f22" stroke-width="1.4" stroke-linejoin="round"/><path d="M9 19v-5a3 3 0 0 1 6 0v5" fill="#4f331b"/><circle cx="12" cy="15" r="2.2" fill="#f0b660"/><circle cx="11.3" cy="14.7" r="0.6" fill="#21160d"/><circle cx="12.7" cy="14.7" r="0.6" fill="#21160d"/>',
    swing: '<path d="M5 19L8 6h8l3 13" stroke="#99673a" stroke-width="1.8" fill="none" stroke-linecap="round" stroke-linejoin="round"/><path d="M10 6v9M14 6v9" stroke="#c9b08e" stroke-width="1.3"/><rect x="8.8" y="14.5" width="6.4" height="2" rx="0.8" fill="#c98040"/>',
    windmill: '<path d="M9 19l1.5-9h3L15 19H9Z" fill="#e6dac3" stroke="#8c7a5e" stroke-width="1.3"/><path d="M12 10L5 5M12 10L19 5M12 10L5 15M12 10L19 15" stroke="#b56436" stroke-width="1.9" stroke-linecap="round"/><circle cx="12" cy="10" r="1.6" fill="#d94e3b"/>',
  };
  return `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" aria-hidden="true">${map[decorId] || map.pavilion}</svg>`;
}

export function skinPreviewSvg(slot, skinId, size = 34) {
  let inner = '';
  if (slot === 'house') {
    if (skinId === 'redbrick') {
      inner = '<polygon points="4,15 18,5 32,15" fill="#cc4c3b"/><rect x="7" y="15" width="22" height="14" rx="1.5" fill="#f3dfc1" stroke="#9c6a43" stroke-width="1.2"/><rect x="14" y="20" width="6" height="9" fill="#8f5430"/><rect x="22" y="18" width="4.5" height="4.5" fill="#ffe082"/>';
    } else if (skinId === 'courtyard') {
      inner = '<path d="M4 15L18 6l14 9H4Z" fill="#465866"/><rect x="7" y="15" width="22" height="14" fill="#edf0ec" stroke="#5b6973" stroke-width="1.2"/><circle cx="22" cy="21" r="3.2" fill="#d9a65b" stroke="#5b6973" stroke-width="1.1"/><rect x="10" y="20" width="5" height="9" fill="#6b513b"/>';
    } else if (skinId === 'greenhouse') {
      inner = '<path d="M6 16a12 10 0 0 1 24 0v13H6V16Z" fill="#bce6ea" stroke="#3c7d78" stroke-width="1.5"/><path d="M18 6v23M11 9v20M25 9v20M6 16h24" stroke="#4d9992" stroke-width="1.1"/><circle cx="13" cy="24" r="3" fill="#59b56a"/><circle cx="23" cy="23" r="3.4" fill="#4ca35d"/>';
    } else {
      inner = '<polygon points="4,16 18,6 32,16" fill="#c99a4a"/><rect x="8" y="16" width="20" height="13" rx="1.5" fill="#d9b27c" stroke="#8c6339" stroke-width="1.2"/><rect x="15" y="20" width="6" height="9" fill="#7d4f28"/><rect x="22" y="19" width="4" height="4" fill="#ffdf7d"/>';
    }
  } else if (slot === 'fence') {
    if (skinId === 'white') {
      inner = '<path d="M4 20h28M4 25h28" stroke="#d9e0dc" stroke-width="2.2"/><path d="M7 12l2-3 2 3v16H7V12ZM16 12l2-3 2 3v16h-4V12ZM25 12l2-3 2 3v16h-4V12Z" fill="#fbfcf9" stroke="#a6b3ab" stroke-width="1.1"/>';
    } else if (skinId === 'bamboo') {
      inner = '<path d="M4 18h28M4 24h28" stroke="#5ea86b" stroke-width="2.5"/><path d="M8 10v18M15 10v18M21 10v18M28 10v18" stroke="#3f874e" stroke-width="2.8" stroke-linecap="round"/><path d="M7 18h2M14 18h2M20 18h2M27 18h2" stroke="#d9b66c" stroke-width="2"/>';
    } else if (skinId === 'wrought') {
      inner = '<path d="M4 16h28M4 26h28" stroke="#3f474d" stroke-width="2"/><path d="M8 12v16M14 12v16M22 12v16M28 12v16" stroke="#3f474d" stroke-width="1.8"/><circle cx="8" cy="11" r="1.6" fill="#d9a841"/><circle cx="18" cy="14" r="2.2" fill="none" stroke="#d9a841" stroke-width="1.4"/><circle cx="28" cy="11" r="1.6" fill="#d9a841"/>';
    } else {
      inner = '<path d="M4 18h28M4 24h28" stroke="#b07c48" stroke-width="2.4"/><rect x="7" y="12" width="4" height="16" rx="1" fill="#9c693a"/><rect x="16" y="12" width="4" height="16" rx="1" fill="#9c693a"/><rect x="25" y="12" width="4" height="16" rx="1" fill="#9c693a"/>';
    }
  } else if (slot === 'backdrop') {
    if (skinId === 'sakura') {
      inner = '<rect x="3" y="4" width="30" height="28" rx="6" fill="#fde3ea"/><path d="M3 22 Q12 14 21 20 T33 18 V32 H3 Z" fill="#88c47a"/><circle cx="11" cy="14" r="5" fill="#f59ab6"/><circle cx="25" cy="13" r="4.5" fill="#f8b4c9"/>';
    } else if (skinId === 'jiangnan') {
      inner = '<rect x="3" y="4" width="30" height="28" rx="6" fill="#d8eaeb"/><path d="M3 20 Q11 10 19 18 T33 16 V32 H3 Z" fill="#6d9ea3"/><path d="M3 24 Q14 18 24 23 T33 22 V32 H3 Z" fill="#528a74"/>';
    } else if (skinId === 'autumn') {
      inner = '<rect x="3" y="4" width="30" height="28" rx="6" fill="#fce8c7"/><path d="M3 21 Q13 13 22 19 T33 17 V32 H3 Z" fill="#d68b38"/><path d="M3 25 Q16 20 33 24 V32 H3 Z" fill="#b39a44"/>';
    } else {
      inner = '<rect x="3" y="4" width="30" height="28" rx="6" fill="#cdebfa"/><path d="M3 21 Q12 13 21 19 T33 17 V32 H3 Z" fill="#6cb868"/><path d="M3 25 Q16 21 33 25 V32 H3 Z" fill="#539e55"/><circle cx="26" cy="10" r="3" fill="#ffd666"/>';
    }
  } else {
    if (skinId === 'stone') {
      inner = '<polygon points="8,12 18,6 28,12" fill="#5b6d6b"/><path d="M11 12v8M25 12v8" stroke="#7c5d3e" stroke-width="2"/><ellipse cx="18" cy="23" rx="9" ry="5" fill="#8f9c96" stroke="#5b6661" stroke-width="1.3"/><ellipse cx="18" cy="22" rx="6" ry="2.6" fill="#3a92b8"/>';
    } else if (skinId === 'waterwheel') {
      inner = '<circle cx="18" cy="18" r="9" fill="none" stroke="#8f6034" stroke-width="2.2"/><path d="M18 9v18M9 18h18M12 12l12 12M24 12L12 24" stroke="#6ea868" stroke-width="1.6"/><ellipse cx="18" cy="28" rx="10" ry="3" fill="#46a3cc"/>';
    } else if (skinId === 'fountain') {
      inner = '<ellipse cx="18" cy="27" rx="11" ry="4" fill="#d9e2df" stroke="#8a9995" stroke-width="1.3"/><ellipse cx="18" cy="26" rx="8" ry="2.4" fill="#4cb5e0"/><rect x="16" y="15" width="4" height="10" fill="#e6ecea"/><path d="M18 14 Q12 8 10 22M18 14 Q24 8 26 22" stroke="#8ce3ff" stroke-width="1.8" fill="none" stroke-linecap="round"/>';
    } else {
      inner = '<rect x="10" y="18" width="16" height="10" rx="2" fill="#b57e4a" stroke="#734b26" stroke-width="1.3"/><path d="M13 18V10l5-3 5 3v8" stroke="#855830" stroke-width="1.8" fill="none"/><ellipse cx="18" cy="19" rx="6.5" ry="2.2" fill="#46a3cc"/>';
    }
  }
  return `<svg class="skin-thumb" width="${size}" height="${size}" viewBox="0 0 36 36" fill="none" aria-hidden="true">${inner}</svg>`;
}

// Bespoke vector icons for Lawn Defense (PvZ) plant cards & zombie codex (ZERO emojis)
export function defensePlantSvg(plantId, size = 34) {
  const map = {
    peashooter: `
      <ellipse cx="20" cy="33" rx="11" ry="3.2" fill="rgba(26,56,28,0.22)"/>
      <path d="M14 32 Q19 25 25 32" fill="#469e54"/>
      <path d="M20 32 Q19 24 19 18" stroke="#3c8d4a" stroke-width="3.2" stroke-linecap="round"/>
      <circle cx="18" cy="15.5" r="7.5" fill="#5cc46a" stroke="#2d7239" stroke-width="1.4"/>
      <rect x="23" y="12.2" width="8.5" height="6.6" rx="3" fill="#4ab359" stroke="#2d7239" stroke-width="1.3"/>
      <ellipse cx="30.5" cy="15.5" rx="1.8" ry="2.6" fill="#1e4b26"/>
      <circle cx="16.5" cy="13.5" r="1.5" fill="#182b1c"/>
      <circle cx="16.1" cy="13" r="0.5" fill="#fff"/>
      <path d="M12 10 Q15 6 19 9" fill="#7ce084"/>
    `,
    sunbloom: `
      <ellipse cx="20" cy="33" rx="11" ry="3.2" fill="rgba(54,40,12,0.2)"/>
      <path d="M20 32 V22" stroke="#47964d" stroke-width="3" stroke-linecap="round"/>
      <path d="M20 29 C14 28 12 24 16 23 C18 23 20 26 20 29Z" fill="#5cb860"/>
      <path d="M20 29 C26 28 28 24 24 23 C22 23 20 26 20 29Z" fill="#4ca651"/>
      <g fill="#f5c43d" stroke="#c98d12" stroke-width="0.9">
        <ellipse cx="20" cy="7.5" rx="3" ry="4.5"/>
        <ellipse cx="20" cy="22.5" rx="3" ry="4.5"/>
        <ellipse cx="12.5" cy="15" rx="4.5" ry="3"/>
        <ellipse cx="27.5" cy="15" rx="4.5" ry="3"/>
        <ellipse cx="14.7" cy="9.7" rx="3" ry="4" transform="rotate(-45 14.7 9.7)"/>
        <ellipse cx="25.3" cy="20.3" rx="3" ry="4" transform="rotate(-45 25.3 20.3)"/>
        <ellipse cx="25.3" cy="9.7" rx="3" ry="4" transform="rotate(45 25.3 9.7)"/>
        <ellipse cx="14.7" cy="20.3" rx="3" ry="4" transform="rotate(45 14.7 20.3)"/>
      </g>
      <circle cx="20" cy="15" r="5.5" fill="#9c6224" stroke="#6e4114" stroke-width="1.2"/>
      <circle cx="18.2" cy="14" r="1" fill="#fff3c4"/>
      <circle cx="21.8" cy="14" r="1" fill="#fff3c4"/>
      <path d="M18 17 Q20 18.8 22 17" stroke="#fff3c4" stroke-width="1.2" fill="none" stroke-linecap="round"/>
    `,
    wallnut: `
      <ellipse cx="20" cy="33" rx="12" ry="3.4" fill="rgba(48,30,14,0.25)"/>
      <path d="M10.5 22 C10.5 11.5 14.5 7 20 7 C25.5 7 29.5 11.5 29.5 22 C29.5 29.5 25.5 32.5 20 32.5 C14.5 32.5 10.5 29.5 10.5 22Z" fill="#c98e50" stroke="#7d5024" stroke-width="1.5"/>
      <path d="M14 12 Q20 9.5 25 13" stroke="#e8b87d" stroke-width="1.6" fill="none" stroke-linecap="round"/>
      <circle cx="16.5" cy="18.5" r="1.6" fill="#2b1b0e"/>
      <circle cx="23.5" cy="18.5" r="1.6" fill="#2b1b0e"/>
      <path d="M17.5 24 Q20 25.5 22.5 24" stroke="#5e3a18" stroke-width="1.5" fill="none" stroke-linecap="round"/>
    `,
    snowpea: `
      <ellipse cx="20" cy="33" rx="11" ry="3.2" fill="rgba(22,68,92,0.22)"/>
      <path d="M14 32 Q19 25 25 32" fill="#3a96b8"/>
      <path d="M20 32 Q19 24 19 18" stroke="#2d7f9e" stroke-width="3.2" stroke-linecap="round"/>
      <polygon points="10,12 14,7 17,11" fill="#a8ebff"/>
      <polygon points="14,9 18,5 21,10" fill="#d9f7ff"/>
      <circle cx="18" cy="15.5" r="7.5" fill="#52bce0" stroke="#256f8c" stroke-width="1.4"/>
      <rect x="23" y="12.2" width="8.5" height="6.6" rx="3" fill="#46add1" stroke="#256f8c" stroke-width="1.3"/>
      <ellipse cx="30.5" cy="15.5" rx="1.8" ry="2.6" fill="#16465c"/>
      <circle cx="16.5" cy="13.5" r="1.5" fill="#102936"/>
      <circle cx="16.1" cy="13" r="0.5" fill="#fff"/>
    `,
    repeater: `
      <ellipse cx="20" cy="33" rx="11" ry="3.2" fill="rgba(20,50,24,0.25)"/>
      <path d="M13 32 Q19 24 26 32" fill="#2f8242"/>
      <path d="M20 32 Q19 24 19 18" stroke="#266e37" stroke-width="3.4" stroke-linecap="round"/>
      <path d="M9 12 L15 9 L13 15 Z" fill="#3fa355"/>
      <path d="M11 8 L18 7 L15 12 Z" fill="#5ec470"/>
      <circle cx="18" cy="15.5" r="7.8" fill="#3c9e52" stroke="#1e572b" stroke-width="1.4"/>
      <rect x="23.5" y="11.6" width="9" height="7.8" rx="3.2" fill="#328a46" stroke="#1e572b" stroke-width="1.3"/>
      <ellipse cx="31.5" cy="15.5" rx="2" ry="3" fill="#12381b"/>
      <path d="M14 11.8 L19.5 13.3" stroke="#142b18" stroke-width="1.6" stroke-linecap="round"/>
      <circle cx="16.8" cy="14.2" r="1.4" fill="#142b18"/>
    `,
    cherrybomb: `
      <ellipse cx="20" cy="33" rx="12" ry="3.2" fill="rgba(80,18,18,0.24)"/>
      <path d="M14 20 Q18 9 22 9 Q24 13 26 21" stroke="#47964d" stroke-width="2.4" fill="none" stroke-linecap="round"/>
      <path d="M20 9 C24 6 28 7 27 11 C24 12 21 11 20 9Z" fill="#63bd67"/>
      <circle cx="14" cy="24" r="7.2" fill="#d93b3b" stroke="#851c1c" stroke-width="1.4"/>
      <circle cx="25.5" cy="25" r="6.8" fill="#c73232" stroke="#851c1c" stroke-width="1.4"/>
      <path d="M11.5 22 L15.5 23.5 M23 23.5 L27 22" stroke="#360b0b" stroke-width="1.5" stroke-linecap="round"/>
      <circle cx="12.5" cy="20.5" r="1.3" fill="#ff9e9e" opacity="0.7"/>
      <circle cx="24" cy="21.5" r="1.2" fill="#ff9e9e" opacity="0.7"/>
    `,
  };
  return `<svg class="def-art" width="${size}" height="${size}" viewBox="0 0 40 38" fill="none" aria-hidden="true">${map[plantId] || map.peashooter}</svg>`;
}

export function defenseZombieSvg(zombieId, size = 28) {
  const headgear = {
    walker: '',
    conehead: '<polygon points="11,11 18,1 25,11" fill="#eb7c28" stroke="#994810" stroke-width="1.2"/><path d="M13 8.5h10" stroke="#fff2e6" stroke-width="1.8"/>',
    runner: '<rect x="11" y="9" width="14" height="3.2" rx="1" fill="#d63e3e"/><path d="M25 10.5 L31 8.5 L29 12.5 Z" fill="#d63e3e"/>',
    buckethead: '<path d="M11 12 L12.5 3 L23.5 3 L25 12 Z" fill="#7c96ad" stroke="#3f5569" stroke-width="1.3"/><path d="M13 6.5h10" stroke="#c8dce8" stroke-width="1.4"/>',
    juggernaut: '<path d="M10 13 C10 5 26 5 26 13 Z" fill="#a82c38" stroke="#5e141c" stroke-width="1.4"/><path d="M11 12h14" stroke="#f0d978" stroke-width="1.8"/>',
  };
  return `<svg class="def-art" width="${size}" height="${size}" viewBox="0 0 36 36" fill="none" aria-hidden="true">
    <ellipse cx="18" cy="33" rx="9" ry="2.6" fill="rgba(24,32,24,0.22)"/>
    <rect x="12.5" y="19" width="11" height="11" rx="2.5" fill="#5e6d78" stroke="#354047" stroke-width="1.2"/>
    <path d="M18 20v6" stroke="#c94c40" stroke-width="2" stroke-linecap="round"/>
    <circle cx="18" cy="14" r="6.2" fill="#9db394" stroke="#56694f" stroke-width="1.3"/>
    <circle cx="15.5" cy="13.5" r="1.4" fill="#232924"/>
    <circle cx="20.5" cy="13.5" r="1.4" fill="#232924"/>
    <path d="M15.5 17h5" stroke="#455440" stroke-width="1.3" stroke-linecap="round"/>
    ${headgear[zombieId] || ''}
  </svg>`;
}
