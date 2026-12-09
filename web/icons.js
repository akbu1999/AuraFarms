const paths={
 mushroom:'<path d="M2 13c0-5.5 4.4-9 10-9s10 3.5 10 9c0 1.5-5 2.5-10 2.5S2 14.5 2 13Z"/><path d="M9.5 15.5 9 20c1.5 1 4.5 1 6 0l-.5-4.5M5.3 12.2c1.4.7 4.3 1 6.7 1 2.9 0 5.5-.4 6.8-1M7 9l1-.7m5.8-.8.8.3"/>',
 overview:'<rect x="3" y="3" width="7" height="7" rx="1.6"/><rect x="14" y="3" width="7" height="7" rx="1.6"/><rect x="3" y="14" width="7" height="7" rx="1.6"/><rect x="14" y="14" width="7" height="7" rx="1.6"/>',
 log:'<rect x="5" y="4" width="15" height="17" rx="2"/><path d="M9 4V2m7 2V2M9 10h7m-7 4h7"/>',
 inventory:'<path d="m3 7 9-4 9 4v10l-9 4-9-4Zm0 0 9 4 9-4M12 11v10M7.5 5l9 4"/>',
 buyers:'<path d="M3 10h18l-2-6H5Zm1 0v10h16V10M8 20v-6h5v6M2.5 10c1 3 3 3 4.5 0 1.8 3 3.5 3 5 0 1.7 3 3.5 3 5 0 1.7 3 3 3 4.6 0"/>',
 calendar:'<rect x="3" y="5" width="18" height="16" rx="3"/><path d="M7.5 3v4m9-4v4M3 10h18M8 15h2"/>',
 chart:'<path d="M3 3v18h18M7 16v-4m5 4V7m5 9v-6"/>',
 team:'<circle cx="9" cy="8" r="3"/><path d="M2 20v-2a7 7 0 0 1 14 0v2m1-15a3 3 0 0 1 0 6m2 4c2 1 3 2 3 5"/>',
 leaf:'<path d="M20 3C9 3 3 6 4 14c.7 5 7 6 11 3 4-3 4-8 5-14ZM3 21c4-5 8-9 12-12"/>',
 pin:'<path d="M19 10c0 5-7 11-7 11S5 15 5 10a7 7 0 1 1 14 0Z"/><circle cx="12" cy="10" r="2"/>',
 bell:'<path d="M4 17h16l-2-4V9a6 6 0 0 0-12 0v4Zm5 3a3 3 0 0 0 6 0"/>',
 sun:'<circle cx="12" cy="12" r="4"/><path d="M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.5 1.5m11 11L19 19M5 19l1.5-1.5m11-11L19 5"/>',
 chevron:'<path d="m8 10 4 4 4-4"/>',next:'<path d="m9 6 6 6-6 6"/>',prev:'<path d="m15 6-6 6 6 6"/>',plus:'<path d="M12 5v14M5 12h14"/>',menu:'<path d="M3 6h18M3 12h18M3 18h18"/>',close:'<path d="m6 6 12 12M18 6 6 18"/>',
 bag:'<path d="m8 3 1.5 5h5L16 3Zm1 5C6 10 3.5 15 4 18c.5 4 15.5 4 16 0 .5-3-2-8-5-10Zm0 3h6"/>',
 wallet:'<path d="M4 7V5l13-3v5M3 7h17v13H3z"/><path d="M21 11h-6v5h6Z"/>',
 rupee:'<path d="M5 5h14M5 9h14M8 5c7 0 8 9-2 9l8 7"/>',
 scale:'<path d="M5 10h14l2 10H3Zm1-6h12l-2 4H8z"/><circle cx="12" cy="15" r="2"/>',
 flag:'<path d="M5 21V4c5-3 9 3 14 0l-1 9c-5 3-8-3-13 0"/>',
 clock:'<circle cx="12" cy="12" r="9"/><path d="M12 6v6l4 2"/>',check:'<path d="m4 12 5 5L20 6"/>',settings:'<path d="M4 7h16M4 17h16"/><circle cx="9" cy="7" r="2.5"/><circle cx="15" cy="17" r="2.5"/>',receipt:'<path d="M5 3l3 2 4-2 4 2 3-2v18l-3-2-4 2-4-2-3 2zM8 9h8m-8 4h6"/>',download:'<path d="M12 3v12l-5-5m5 5 5-5M4 16v5h16v-5"/>',edit:'<path d="m4 16 12-12 4 4L8 20l-5 1zM14 6l4 4"/>',box:'<path d="M4 8h16v12H4zM3 4h18v4H3zM9 12h6"/>',search:'<circle cx="10" cy="10" r="6"/><path d="m15 15 5 5"/>',water:'<path d="M12 2c2 5 7 9 7 13a7 7 0 1 1-14 0c0-4 5-8 7-13Z"/>',chat:'<path d="M21 11a9 9 0 0 1-14 8l-5 2 2-5A9 9 0 1 1 21 11Z"/>'
};
export function icon(name,size=20){return '<svg aria-hidden="true" width="'+size+'" height="'+size+'" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round">'+(paths[name]||paths.leaf)+'</svg>';}
