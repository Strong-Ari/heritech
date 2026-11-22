/**
 * The site map: a Leaflet page shown in a WebView (tablet) or an iframe (web preview).
 * Basemap: Esri World Imagery (satellite) or OpenStreetMap (plan).
 * The page receives data with window.__cmd(...) and answers with __post(...).
 */

export type MapStatus = 'valid' | 'sent' | 'local' | 'fix';

export interface MapPoint {
  id: string;
  lat: number;
  lon: number;
  kind: 'prelevement' | 'affleurement';
  status: MapStatus;
  ref: string;
  strike?: number | null;
  dip?: number | null;
}

export interface MapData {
  permitName: string;
  permit: [number, number][];
  stripped: [number, number][];
  lowland: [number, number][];
  planned: [number, number][];
  points: MapPoint[];
  me: { lat: number; lon: number; acc: number } | null;
  next: [number, number] | null;
  selectedId: string | null;
  showPlanned: boolean;
  showOutcrops: boolean;
  base: 'satellite' | 'plan';
  interactive: boolean;
  focus?: [number, number] | null; // single-record view
}

export type MapCommand = { type: 'data'; data: MapData } | { type: 'zoom'; d: 1 | -1 } | { type: 'locate' } | { type: 'fit' };
export type MapEvent = { type: 'ready' } | { type: 'select'; id: string | null };

export const MAP_HTML = `<!doctype html>
<html><head>
<meta charset="utf-8"/>
<meta name="viewport" content="width=device-width, initial-scale=1, maximum-scale=1, user-scalable=no"/>
<link rel="stylesheet" href="https://unpkg.com/leaflet@1.9.4/dist/leaflet.css"/>
<script src="https://unpkg.com/leaflet@1.9.4/dist/leaflet.js"></script>
<style>
  html,body,#m{margin:0;height:100%;width:100%;background:#1d2329;font-family:-apple-system,Roboto,'Segoe UI',sans-serif}
  .leaflet-control-attribution{font-size:9px;background:rgba(255,255,255,.7)!important}
  .lbl{background:transparent;border:0;box-shadow:none;color:#fff;font-weight:700;font-size:12px;
       text-shadow:0 0 3px #000,0 0 6px rgba(0,0,0,.8);padding:0;white-space:nowrap}
  .lbl:before{display:none}
  .lbl.permit{font-size:13px;letter-spacing:.2px}
  .plan .lbl{color:#063f70;text-shadow:0 0 3px #fff,0 0 6px #fff}
  .me{width:18px;height:18px;border-radius:50%;background:#1f7ae0;border:3px solid #fff;box-shadow:0 0 0 1px rgba(0,0,0,.25),0 2px 6px rgba(0,0,0,.4);box-sizing:border-box}
  .meh{position:absolute;left:-11px;top:-11px;width:40px;height:40px;border-radius:50%;background:rgba(31,122,224,.25);animation:p 2s infinite}
  @keyframes p{0%{transform:scale(.4);opacity:1}100%{transform:scale(1.4);opacity:0}}
  .oc svg{overflow:visible}
  .dip{position:absolute;left:16px;top:-2px;color:#fff;font:700 11px sans-serif;text-shadow:0 0 3px #000}
</style></head>
<body><div id="m"></div>
<script>
(function(){
  function post(m){ var s=JSON.stringify(m);
    if (window.ReactNativeWebView) window.ReactNativeWebView.postMessage(s); else parent.postMessage({__sitemap:true,payload:s},'*'); }
  var map=L.map('m',{zoomControl:false,attributionControl:true,preferCanvas:false,zoomSnap:0.25,zoomDelta:1,tap:true});
  map.attributionControl.setPrefix(''); window.__map=map;
  var sat=L.tileLayer('https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}',{maxNativeZoom:18,maxZoom:20,attribution:'Imagerie Esri'});
  var satLbl=L.tileLayer('https://server.arcgisonline.com/ArcGIS/rest/services/Reference/World_Boundaries_and_Places/MapServer/tile/{z}/{y}/{x}',{maxNativeZoom:18,maxZoom:20});
  var osm=L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png',{maxNativeZoom:19,maxZoom:20,attribution:'© OpenStreetMap'});
  var zones=L.layerGroup().addTo(map), grid=L.layerGroup().addTo(map), guide=L.layerGroup().addTo(map),
      pts=L.layerGroup().addTo(map), meL=L.layerGroup().addTo(map);
  var D=null, base=null, fitted=false, byId={}, lastFocus='';
  var COL={valid:['#0B63B6','#ffffff'],sent:['#ffffff','#0B63B6'],local:['#FFC800','#1b1b1b'],fix:['#C0392B','#ffffff']};

  function setBase(b){
    if(base===b) return; base=b;
    [sat,satLbl,osm].forEach(function(l){ if(map.hasLayer(l)) map.removeLayer(l); });
    if(b==='plan'){ osm.addTo(map); document.body.classList.add('plan'); }
    else { sat.addTo(map); satLbl.addTo(map); document.body.classList.remove('plan'); }
    osm.bringToBack(); sat.bringToBack();
  }
  function centre(r){ var a=0,b=0,n=r.length-1; for(var i=0;i<n;i++){a+=r[i][0];b+=r[i][1];} return [a/n,b/n]; }

  function outcropIcon(p, sel){
    var s=p.strike||0, z=map.getZoom();
    var px=z>=16.5?30:22; var svg='<svg width="'+px+'" height="'+px+'" viewBox="-15 -15 30 30" style="transform:rotate('+s+'deg)">'+
      (sel?'<circle r="14" fill="rgba(255,255,255,.25)" stroke="#fff" stroke-width="2"/>':'')+
      '<g stroke="#fff" stroke-width="6" stroke-linecap="round"><line x1="0" y1="-11" x2="0" y2="11"/><line x1="0" y1="0" x2="7" y2="0"/></g>'+
      '<g stroke="#111" stroke-width="2.6" stroke-linecap="round"><line x1="0" y1="-11" x2="0" y2="11"/><line x1="0" y1="0" x2="7" y2="0"/></g></svg>';
    var dip=(z>=17 && p.dip!=null)?'<span class="dip">'+p.dip+'°</span>':'';
    return L.divIcon({className:'oc',html:'<div style="position:relative">'+svg+dip+'</div>',iconSize:[px,px],iconAnchor:[px/2,px/2]});
  }

  function draw(){
    if(!D) return;
    setBase(D.base);
    zones.clearLayers(); grid.clearLayers(); guide.clearLayers(); pts.clearLayers(); meL.clearLayers(); byId={};
    var permit=L.polygon(D.permit,{color:'#ffffff',weight:4,opacity:.9,fill:false,interactive:false}).addTo(zones);
    L.polygon(D.permit,{color:'#0B63B6',weight:2.5,fillColor:'#0B63B6',fillOpacity:.06,interactive:false}).addTo(zones);
    L.polygon(D.stripped,{color:'#7CDB9A',weight:2,fillColor:'#2E9E5B',fillOpacity:.28,interactive:false}).addTo(zones)
      .bindTooltip('Zone décapée',{permanent:true,direction:'center',className:'lbl'});
    L.polygon(D.lowland,{color:'#F3C47A',weight:2,dashArray:'6 5',fillColor:'#B9853E',fillOpacity:.22,interactive:false}).addTo(zones)
      .bindTooltip('Bas-fond',{permanent:true,direction:'center',className:'lbl'});
    var nw=D.permit.reduce(function(a,p){return (p[0]-p[1]>a[0]-a[1])?p:a;},D.permit[0]);
    L.marker(nw,{opacity:0,interactive:false}).addTo(zones).bindTooltip('Permis '+D.permitName,{permanent:true,direction:'right',offset:[6,14],className:'lbl permit'});

    if(D.showPlanned) D.planned.forEach(function(c){ L.circleMarker(c,{radius:map.getZoom()>=16.5?3.5:2.2,color:'#ffffff',weight:1.3,opacity:.85,fill:false,interactive:false}).addTo(grid); });

    if(D.me && D.next){
      L.polyline([[D.me.lat,D.me.lon],D.next],{color:'#ffffff',weight:3,dashArray:'2 7',lineCap:'round',interactive:false}).addTo(guide);
      L.circleMarker(D.next,{radius:9,color:'#ffffff',weight:3,fill:false,interactive:false}).addTo(guide);
      L.circleMarker(D.next,{radius:3,color:'#ffffff',fillColor:'#ffffff',fillOpacity:1,interactive:false}).addTo(guide);
    }

    D.points.forEach(function(p){
      var sel=p.id===D.selectedId, m;
      if(p.kind==='affleurement'){
        if(!D.showOutcrops) return;
        m=L.marker([p.lat,p.lon],{icon:outcropIcon(p,sel),zIndexOffset:sel?1000:0});
      } else {
        var c=COL[p.status];
        var z=map.getZoom(), r=z>=17.5?8:z>=16.5?6.5:z>=15.5?5:4;
        m=L.circleMarker([p.lat,p.lon],{radius:sel?r+3:r,color:c[1],weight:sel?3:(r>5?2.5:1.8),fillColor:c[0],fillOpacity:1});
      }
      if(D.interactive) m.on('click',function(e){ L.DomEvent.stopPropagation(e); post({type:'select',id:p.id}); });
      m.addTo(pts); byId[p.id]=m;
    });

    if(D.me){
      L.circle([D.me.lat,D.me.lon],{radius:Math.max(D.me.acc,3),color:'#1f7ae0',weight:1,fillColor:'#1f7ae0',fillOpacity:.15,interactive:false}).addTo(meL);
      L.marker([D.me.lat,D.me.lon],{interactive:false,icon:L.divIcon({className:'',html:'<div style="position:relative"><div class="meh"></div><div class="me"></div></div>',iconSize:[18,18],iconAnchor:[9,9]})}).addTo(meL);
    }

    var fk=D.focus?D.focus.join(','):'';
    if(D.focus && fk!==lastFocus){ lastFocus=fk; fitted=true; applyFocus(); setTimeout(applyFocus,250); setTimeout(applyFocus,900); }
    if(!fitted){ fitted=true; map.invalidateSize(); var w=map.getSize().x; map.fitBounds(permit.getBounds(),w<600?{paddingTopLeft:[8,90],paddingBottomRight:[60,150]}:{paddingTopLeft:[24,110],paddingBottomRight:[80,170]}); }
  }

  map.on('click',function(){ if(D&&D.interactive) post({type:'select',id:null}); });
  map.on('zoomend',function(){ if(D) draw(); });
  window.addEventListener('resize',function(){ map.invalidateSize(); if(D&&D.focus) applyFocus(); });
  function applyFocus(){ if(!D||!D.focus) return; map.invalidateSize(); if(map.getSize().x>0) map.setView(D.focus,16.5,{animate:false}); }

  window.__cmd=function(c){
    if(typeof c==='string') c=JSON.parse(c);
    if(c.type==='data'){ D=c.data;
      if(!D.interactive){ map.dragging.disable(); map.touchZoom.disable(); map.doubleClickZoom.disable(); map.scrollWheelZoom.disable(); }
      draw(); }
    else if(c.type==='zoom'){ c.d>0?map.zoomIn():map.zoomOut(); }
    else if(c.type==='locate'){ if(D&&D.me) map.setView([D.me.lat,D.me.lon],Math.max(map.getZoom(),18)); }
    else if(c.type==='fit'){ if(D) map.fitBounds(L.polygon(D.permit).getBounds(),{paddingTopLeft:[16,96],paddingBottomRight:[72,150]}); }
  };
  window.addEventListener('message',function(e){ if(e.data&&e.data.__sitemapCmd) window.__cmd(e.data.cmd); });
  post({type:'ready'});
})();
</script></body></html>`;
