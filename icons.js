const shapes={
  wifi:'<path d="M2.5 8a15 15 0 0 1 19 0M6 12a9.6 9.6 0 0 1 12 0M9 15.6a4.9 4.9 0 0 1 6 0"/><circle cx="12" cy="19" r="1" fill="currentColor"/>',
  copy:'<rect x="8" y="8" width="12" height="13" rx="2"/><path d="M16 5a2 2 0 0 0-2-2H5a2 2 0 0 0-2 2v10a2 2 0 0 0 2 2"/>',
  fuel:'<path d="M4 21V4a1 1 0 0 1 1-1h8a1 1 0 0 1 1 1v17m-12 0h14M5 10h8m1 2h1a2 2 0 0 1 2 2v3a2 2 0 0 0 4 0V9l-4-5m2 3-1 2 3 2"/>',
  package:'<path d="m3 7 9-5 9 5v10l-9 5-9-5V7zm0 0 9 5 9-5m-9 5v10M8 4.5l9 5"/>',
  star:'<path d="m12 2 3 6.6 7 .7-5.2 4.9L18.3 21 12 17.5 5.7 21l1.5-6.8L2 9.3l7-.7Z"/>',
  plus:'<path d="M3 12h18M12 3v18"/>',minus:'<path d="M3 12h18"/>',
  lock:'<rect x="5" y="10" width="14" height="11" rx="2"/><path d="M8 10V7a4 4 0 1 1 8 0v3m-4 4v3"/>',
  music:'<path d="M9 18V6l11-3v13M9 10l11-3"/><ellipse cx="6" cy="18" rx="3" ry="2.5"/><ellipse cx="17" cy="16" rx="3" ry="2.5"/>',
  flag:'<path d="M5 21V3m0 1c5-4 9 4 16 0v10c-7 4-11-4-16 0"/> <path d="M5 9c5-4 9 4 16 0M10 3.3v10m5-8.1v10"/>',
  home:'<path d="M3 11 12 3l9 8v10h-6v-7H9v7H3Z"/>',
  wrench:'<path d="M14 6a6 6 0 0 0-1.6 6L4 20a1.9 1.9 0 0 1-2-2l8-8a6 6 0 0 1 7-7l-4 4 4 4 4-4a6 6 0 0 1-7 7"/>',
  garage:'<path d="M2 21V7l10-4 10 4v14M5 21V10h14v11M5 13h14M5 16h14M5 19h14"/>',
  wheel:'<circle cx="12" cy="12" r="9.5"/><circle cx="12" cy="12" r="2.4"/><path d="m2.6 10 7 2m11.8-2-7 2M12 14.5V21"/>',
  drift:'<path d="m3 8 2-4h11l2 4m-14 6H2V9l2-1.5h13L20 9v5h-2M4 13h14M5 10.3h2m8 0h2m-11 5c-5 3 7 2 1 6m9-6c-5 3 7 2 1 6"/>',
  city:'<path d="M2 21V8h6V3h8v9h6v9H2ZM8 8v13m8 0v-9M11 6h2m-2 3h2m-2 3h2m-2 3h2m5 0h1m-1 3h1M4.5 11h1m-1 4h1"/>',
  pin:'<path d="M20 10c0 5-8 12-8 12S4 15 4 10a8 8 0 1 1 16 0Z"/><circle cx="12" cy="10" r="2.8"/>',
  up:'<path d="m6 14 6-6 6 6"/>',down:'<path d="m6 10 6 6 6-6"/>',
  next:'<path d="m8 5 7 7-7 7"/>',arrow:'<path d="M3 12h18m-7-7 7 7-7 7"/>',
  back:'<path d="M21 12H3m7-7-7 7 7 7"/>',
  close:'<path d="m5 5 14 14M19 5 5 19"/>',
  pause:'<path d="M8 5v14m8-14v14" stroke-width="4"/>',
  play:'<path fill="currentColor" d="M6 4v16l14-8Z"/>',
  sound:'<path d="M3 9h4l5-5v16l-5-5H3zM16 8a6 6 0 0 1 0 8m3-11a10 10 0 0 1 0 14"/>',
  mute:'<path d="M3 9h4l5-5v16l-5-5H3zM16 9l6 6m0-6-6 6"/>',
  expand:'<path d="M3 9V3h6m6 0h6v6m0 6v6h-6m-6 0H3v-6"/>',
  shrink:'<path d="M9 3v6H3m12-6v6h6m-6 12v-6h6M9 21v-6H3"/>',
  settings:'<circle cx="12" cy="12" r="3.25"/><path d="m10 2-.8 2.1-1.7.9-2.3-.4-2.1 3.6L4.7 10v3.4l-1.6 2 2.1 3.7 2.3-.4 1.7.9L10 22h4l.8-2.4 1.7-.9 2.3.4 2.1-3.7-1.6-2V10l1.6-1.8-2.1-3.6-2.3.4-1.7-.9L14 2Z"/>',
  keys:'<rect x="1.5" y="5" width="21" height="14" rx="2"/><path d="M5 9h.3m3.2 0h.3m3.1 0h.3m3.2 0h.3m3.2 0h.3M5 12h.3m3.2 0h.3m3.1 0h.3m3.2 0h.3m3.2 0h.3M8 15.4h8"/>',
  reset:'<path d="M4 11a8 8 0 1 1 2 7M4 4v7h7"/>',
  map:'<path d="m2 5 6-2 8 3 6-2v15l-6 2-8-3-6 2zm6-2v15m8-12v15"/>',
  check:'<path d="m4 12 5 5L20 6"/>',enter:'<path d="M20 5v10H4m6-6-6 6 6 6"/>',
  gear:'<path d="M5 5v14m7-14v14m7-14v7H5"/><path d="M3 4h4m3 0h4m3 0h4M3 20h4m3 0h4"/>',
  rain:'<path d="M6 14a4 4 0 0 1-.5-8A6.5 6.5 0 0 1 18 8a3 3 0 0 1 .3 6M8 13l-2 5m7-5-3 8m8-8-2 5"/>',
  timer:'<circle cx="12" cy="14" r="8"/><path d="M9 2h6m-3 0v4m6 1 2-2m-8 9 3-4"/>',
  record:'<path d="M8 3h8v6a4 4 0 0 1-8 0zm0 2H3c0 5 1 6 5 6m8-6h5q0 6-5 6m-4 2v5m-4 3h8m-6-3h4"/>',
  camera:'<path d="m3 7 4-.1L9 4h6l2 3h4v13H3Z"/><circle cx="12" cy="13" r="4"/>',
  mouse:'<rect x="5" y="2" width="14" height="20" rx="7"/><path d="M12 6v3"/>'
};
export const outline=id=>shapes[id];
export const icon=(id,cls='')=>'<svg viewBox="0 0 24 24" fill="none" aria-hidden="true" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="1.8" class="ico '+cls+'">'+shapes[id]+'</svg>';
export const logo=`<svg class="titleart" role="img" aria-label="Yoru Drive" viewBox="0 0 416 178" xmlns="http://www.w3.org/2000/svg">
  <defs>
    <linearGradient id="ivory" x2="0" y2="1"><stop stop-color="#fff"/><stop offset=".66" stop-color="#f6faff"/><stop offset="1" stop-color="#c3d4f2"/></linearGradient>
    <linearGradient id="berry" x2=".18" y2="1"><stop stop-color="#ff5969"/><stop offset=".58" stop-color="#ff265b"/><stop offset="1" stop-color="#f80759"/></linearGradient>
  </defs>
  <g transform="translate(49 3) skewX(-15)" fill-rule="evenodd">
    <g fill="url(#ivory)">
      <path d="M0 0H31L45 29 63 0H96L57 49V79H30V49Z"/>
      <path d="M107 0H164L178 14V64L164 79H104L91 65V15ZM123 20 117 26V54L122 59H146L152 54V25L147 20Z"/>
      <path d="M186 0H259L271 13V39L258 51 274 79H244L229 53H211V79H186ZM211 20V35H241L245 31V23L242 20Z"/>
      <path d="M279 0H305V54L310 59H332L338 53V0H364V64L349 79H293L279 65Z"/>
    </g>
    <g fill="url(#berry)" transform="translate(0 86)">
      <path d="M0 0H63L80 16V63L62 80H0V55H17L19 51H0V38H13L16 34H0V21H11L14 17H0ZM24 20V60H48L55 53V27L48 20Z"/>
      <path d="M88 0H151L165 13V40L152 51 168 80H141L125 54H112V80H88ZM112 20V36H137L141 32V24L137 20Z"/>
      <path d="M174 0H199V80H174Z"/>
      <path d="M205 0H231L246 53 267 0H294L259 80H230Z"/>
      <path d="M300 0H373L366 20H324V30H363L357 49H324V60H366L360 80H300Z"/>
    </g>
  </g>
</svg>`;
export const badge=`<svg class="badge" viewBox="0 0 54 24" fill="currentColor" aria-hidden="true"><path d="M0 24 13 0h9L9 24zm14 0L27 0h9L23 24zm14 0L41 0h13L41 24z"/></svg>`;
