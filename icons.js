const icons={
photo:'<rect x="3" y="4" width="18" height="16" rx="2"/><path d="m4 17 5-6 4 4 3-4 5 6"/><circle cx="16" cy="8" r="1"/>',
sun:'<circle cx="12" cy="12" r="4"/><path d="M12 2v3m0 14v3M2 12h3m14 0h3M5 5l2 2m10 10 2 2M5 19l2-2M17 7l2-2"/>',
mark:'<path d="m3 12 9-6 9 6-9 6-9-6Zm0 4 9 6 9-6M12 2l6 4"/>',
book:'<path d="M3 4.5c3-1 6-1 9 1.3 3-2.3 6-2.3 9-1.3v14c-3-1-6-1-9 1.3-3-2.3-6-2.3-9-1.3zM12 6v14"/>',
download:'<path d="M12 3v12m-5-5 5 5 5-5M4 16v4h16v-4"/>',
cut:'<path d="m3 10 9-5 9 5-9 5zM3 10v5l9 5 9-5v-5M12 15v5"/>',
house:'<path d="m2 11 10-8 10 8M5 9v12h14V9M10 21v-7h4v7"/>',
plan:'<path d="M3 3h18v18H3zM11 3v9h10M3 15h8v6"/>',
orbit:'<ellipse cx="12" cy="12" rx="10" ry="5" transform="rotate(-28 12 12)"/><circle cx="12" cy="12" r="3"/>',
walk:'<circle cx="14" cy="4" r="2"/><path d="m6 13 3-5 4-1 3 5 4 1m-7-5-2 7 4 3 2 4m-6-8-2 5-4 3"/>',
minus:'<path d="M5 12h14"/>',plus:'<path d="M5 12h14M12 5v14"/>',fit:'<path d="M9 4H4v5m11-5h5v5M4 15v5h5m6 0h5v-5"/>',
room:'<path d="M3 4h18v16H3v-7h5V4m6 16v-6h7"/>',chevron:'<path d="m6 9 6 6 6-6"/>',
roof:'<path d="m2 14 8-9h5l7 9H2zm8-9 4 9"/>',wall:'<path d="M3 5h18v14H3zM3 12h18M9 5v7m6 0v7"/>',
sofa:'<path d="M5 11V7q0-2 3-2h8q3 0 3 2v4M5 15v-4H2v8h20v-8h-3v4H5zm0 4v2m14-2v2"/>',
tag:'<path d="m3 4 9 0 9 9-8 8-10-10z"/><circle cx="7.5" cy="8" r="1"/>',
layers:'<path d="m3 8 9-5 9 5-9 5zM3 12l9 5 9-5M3 16l9 5 9-5"/>',cube:'<path d="m3 7 9-5 9 5v10l-9 5-9-5zM3 7l9 5 9-5m-9 5v10"/>',
sliders:'<path d="M3 6h7m4 0h7M3 12h12m4 0h2M3 18h2m4 0h12M10 3v6m5 0v6M6 15v6"/>',x:'<path d="m6 6 12 12M18 6 6 18"/>'};
export function installIcons(){
 document.querySelectorAll('[data-icon]').forEach(el=>{el.innerHTML='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+icons[el.dataset.icon]+'</svg>'});
}
