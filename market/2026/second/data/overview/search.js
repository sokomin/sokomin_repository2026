"use strict";
(()=>{
const $=s=>document.querySelector('#'+s), form=$('archiveForm'), list=$('sales'), state=$('notice');
const cache=new Map(), viewer=window.MarketItemDetail;
const servers={b:'Bridgehead',v:'Valutish',s:'Strasserad',g:'Gold Experience'};
const normalize=s=>s.normalize('NFKC').toLowerCase().replace(/\s/g,'');
const stamp=d=>d.replace(/^(....)(..)(..)$/, '$1/$2/$3');
let version=0, page=0, kind=0, matches=[], totals=[], dictionary;
function load(name){
  if(cache.has(name))return cache.get(name);
  const promise=fetch('data/'+name+'.json').then(r=>{
    if(!r.ok)throw Error();
    return r.json();
  }).catch(e=>{cache.delete(name);throw e});
  cache.set(name,promise);
  if(cache.size>128)cache.delete(cache.keys().next().value);
  return promise;
}
function offers(rows){
  for(const [date,server,item_key,id,name,amount,currency,quantity,item_id] of rows){
    const entry=document.createElement('details'), head=document.createElement('summary');
    for(const [tag,value] of [['small',stamp(date)+'　'+servers[server]],['strong',viewer.priceText({amount,currency})],['span',name+(quantity>1?' × '+quantity:'')]]){
      const node=document.createElement(tag); node.textContent=value; head.append(node);
    }
    const panel=document.createElement('div');
    entry.append(head,panel); list.append(entry);
    let ready=false;
    entry.ontoggle=async()=>{
      if(!entry.open||ready)return;
      ready=true;
      panel.textContent='明細を読み込んでいます';
      try{
        const response=await fetch('../../../market_info/'+server+'/'+date+'/items/'+id+'.json');
        if(!response.ok)throw Error();
        const x=await response.json();
        if(!viewer.verifyDetail(x,{item_key,id,item_id,price:{amount,currency},quantity},server,date))throw Error();
        panel.innerHTML=viewer.renderDetail(x);
      }catch{
        ready=false;panel.textContent='明細を取得できません。閉じて開き直してください。';
      }
    };
  }
}
const fmt=n=>n.toLocaleString('ja-JP'), memo=new Map();
function monthly(rows){
  for(const [name,[month,server,sell,ns,buy,nb,unit]] of rows){
    const row=document.createElement('div');
    row.className='monthly';
    for(const [tag,value] of [['small',Number(month.slice(-2))+'月　'+servers[server]],['b',name],
        ['div',ns?'売り '+sell+'（'+ns+'件）':''],['div',nb?'買い '+buy+'（'+nb+'件）':''],
        ['small',unit?'発言時の取引単位で表示しています。':'']]){
      if(value){const el=document.createElement(tag);el.textContent=value;row.append(el)}
    }
    list.append(row);
  }
}
function daily(rows){
  let previous;
  for(const [name,[day,server,price,n]] of rows){
    if(material && name===material[0]){
      if(day!==previous){
        const heading=document.createElement('div');
        heading.className='dayHeading';
        heading.textContent=page===0&&!previous?'最新日':day.replace('-','/');
        list.append(heading);
        previous=day;
      }
      const entry=document.createElement('div');
      entry.className='day quote';
      for(const [tag,value] of [['span',servers[server]+'　'+fmt(n)+'件'],['strong',price]]){
        const cell=document.createElement(tag);cell.textContent=value;entry.append(cell);
      }
      list.append(entry);continue;
    }
    const row=document.createElement('div');
    row.className='day';
    for(const [tag,value] of [['small',day.replace('-','/')+'　'+servers[server]+'　'+fmt(n)+'件'],['strong',price],['b',name]]){
      const el=document.createElement(tag);el.textContent=value;row.append(el);
    }
    list.append(row);
  }
}
const tabs=['shops','shouts','daily'], labels=['露店明細','月別の叫び','日別概要'];
const alias=s=>normalize(s).replace(/完全(?:封印)?開放道具箱|完全解放道具箱/g,'完全封印解放道具箱');
const commonNames=new Set([...document.querySelectorAll('#prices button')].map(b=>alias(b.value)));
// One daily series per world. Missing dates never contribute a zero price.
function plot(panel,name,rows){
  const days=[...new Set(rows.map(r=>r[0]))].sort();
  if(!days.length)return;
  const colors={b:'#1664ab',v:'#b33e17',s:'#087555'};
  const worlds=Object.keys(colors).filter(s=>rows.some(r=>r[1]===s));
  const time=d=>Date.parse('2026-'+d);
  const start=time(days[0]),span=time(days.at(-1))-start;
  const x=d=>span?58+406*(time(d)-start)/span:261;
  const prices=rows.map(r=>r[4]),high=Math.max(...prices),low=Math.min(...prices);
  const unit=high>=1e12?1e12:high>=1e8?1e8:high>=1e4?1e4:1;
  const scale={1:'G',10000:'万G',100000000:'本',1000000000000:'万本'}[unit];
  const y=g=>high===low?95:166-142*(g-low)/(high-low);
  const heading=document.createElement('h2');
  heading.textContent=name+'の価格推移（2026年下半期）';
  const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');
  svg.setAttribute('viewBox','0 0 480 202');
  svg.setAttribute('role','slider');
  svg.setAttribute('tabindex','0');
  svg.setAttribute('aria-label','日別の露店価格');
  svg.setAttribute('aria-valuemin',0);
  svg.setAttribute('aria-valuemax',days.length-1);
  function draw(tag,attrs,label){
    const node=document.createElementNS(svg.namespaceURI,tag);
    for(const [key,value] of Object.entries(attrs))node.setAttribute(key,value);
    if(label)node.textContent=label;
    svg.append(node);return node;
  }
  draw('text',{x:52,y:13,'text-anchor':'end'},scale);
  for(let i=0;i<(low===high?1:5);i++){
    const g=low+(high-low)*i/4;
    draw('line',{x1:58,x2:464,y1:y(g),y2:y(g),stroke:'#d9d5ca'});
    draw('text',{x:52,y:y(g)+4,'text-anchor':'end'},String(+(g/unit).toPrecision(4)));
  }
  let last=-Infinity;
  for(const d of days){
    if(x(d)-last<60||d!==days.at(-1)&&x(days.at(-1))-x(d)<60)continue;
    draw('text',{x:x(d),y:191,'text-anchor':d===days.at(-1)?'end':'middle'},d.replace('-','/'));
    last=x(d);
  }
  const cursor=draw('line',{y1:18,y2:172,stroke:'#736347','stroke-dasharray':'4 3'});
  const output=document.createElement('div'),date=document.createElement('strong');
  output.append(date);
  const filtered=$('world').value;
  function filterWorld(server){
    $('world').value=server;
    $('world').focus({preventScroll:true});
    form.requestSubmit();
  }
  function control(text,server){
    const button=document.createElement('button');
    button.type='button';button.textContent=text;
    button.onclick=()=>filterWorld(server);
    output.append(button);
    return button;
  }
  const series=worlds.map(s=>{
    const points=rows.filter(r=>r[1]===s);
    const coords=points.map(r=>[x(r[0]),y(r[4])]);
    draw('polyline',{points:coords.join(' '),stroke:colors[s],fill:'none','stroke-width':1.8});
    if(points.length===1)draw('circle',{cx:x(points[0][0]),cy:y(points[0][4]),r:3,fill:colors[s]});
    const mark=draw('circle',{r:4,fill:colors[s],stroke:'white'});
    const label=filtered?document.createElement('b'):control('',s);
    if(filtered)output.append(label);
    label.style.color=colors[s];
    return {s,mark,label,coords,byDay:new Map(points.map(r=>[r[0],r]))};
  });
  if(filtered)control('全鯖に戻す','');
  // Pick the closest segment in screen space even where two prices nearly overlap.
  if(!filtered)svg.onclick=e=>{
    const matrix=svg.getScreenCTM();
    const p=new DOMPoint(e.clientX,e.clientY).matrixTransform(matrix.inverse());
    let nearest='',distance=(8/matrix.a)**2;
    for(const {s,coords} of series){
      for(let i=0;i<coords.length;i++){
        const [a,b]=coords[i], [c,d]=coords[i+1]||coords[i];
        const dx=c-a,dy=d-b;
        const t=Math.max(0,Math.min(1,((p.x-a)*dx+(p.y-b)*dy)/(dx*dx+dy*dy||1)));
        const gap=(p.x-a-t*dx)**2+(p.y-b-t*dy)**2;
        if(gap<=distance){distance=gap;nearest=s}
      }
    }
    if(nearest)filterWorld(nearest);
  };
  let index;
  function select(i){
    if(index===i)return;
    index=i;
    const day=days[i];
    date.textContent=i===days.length-1?'最新日':day.replace('-','/');
    for(const attr of ['x1','x2'])cursor.setAttribute(attr,x(day));
    for(const {s,mark,label,byDay} of series){
      const row=byDay.get(day);
      mark.style.display=row?'':'none';
      if(row){mark.setAttribute('cx',x(day));mark.setAttribute('cy',y(row[4]))}
      label.textContent=s.toUpperCase()+'鯖 '+(row?row[2]:'—');
    }
    svg.setAttribute('aria-valuenow',i);
    svg.setAttribute('aria-valuetext',[...output.children].map(n=>n.textContent).join(' '));
  }
  svg.onpointerdown=svg.onpointermove=e=>{
    const at=new DOMPoint(e.clientX,e.clientY).matrixTransform(svg.getScreenCTM().inverse()).x;
    select(days.reduce((best,d,i)=>Math.abs(x(d)-at)<Math.abs(x(days[best])-at)?i:best,0));
  };
  svg.onkeydown=e=>{
    const i={ArrowLeft:index-1,ArrowRight:index+1,Home:0,End:days.length-1}[e.key];
    if(i===undefined)return;
    e.preventDefault();select(Math.max(0,Math.min(i,days.length-1)));
  };
  select(days.length-1);
  panel.append(heading,output,svg);panel.hidden=false;
}
let material;
const chart=$('trend');
function clearChart(){
  chart.hidden=true;chart.replaceChildren();
}
function reset(){
  material=null;clearChart();
  version++;page=0;matches=[];totals=[0,0,0];list.replaceChildren();
  $('sources').hidden=$('turn').hidden=true;state.textContent='';
}
function count(row,k,server){
  const i=3+k*3;
  return server?row[i+'bvs'.indexOf(server)]:row[i]+row[i+1]+row[i+2];
}
async function show(k,p){
  const ticket=++version, server=$('world').value;
  clearChart();kind=k;page=p;list.replaceChildren();$('turn').hidden=true;$('sources').hidden=false;
  tabs.forEach((id,i)=>{
    $(id).textContent=labels[i]+' '+fmt(totals[i])+(i===0?'件':'行');
    $(id).setAttribute('aria-pressed',String(k===i));
    $(id).disabled=!totals[i];
  });
  state.textContent='検索中…';
  let skip=p*20,left=20;
  const jobs=[];
  for(const row of matches){
    const n=count(row,k,server);
    if(skip>=n){skip-=n;continue}
    const take=Math.min(left,n-skip),offset=skip;
    const source=k===2?'overview/d'+row[12]:'p'+row[1];
    jobs.push(load(source).then(pack=>{
      const data=k===2?pack[row[13]]:pack[row[2]][k];
      const selected=data.filter(r=>!server||r[1]===server);
      if(selected.length!==n)throw Error();
      return selected.slice(offset,offset+take).map(r=>k?[row[0],r]:r);
    }));
    skip=0;left-=take;
    if(!left)break;
  }
  try{
    const result=(await Promise.all(jobs)).flat();
    if(ticket!==version)return;
    if(k===2&&material){
      const row=material;
      const pack=await load('overview/d'+row[12]);
      if(ticket!==version)return;
      plot(chart,row[0],pack[row[13]].filter(r=>!server||r[1]===server));
    }
    [offers,monthly,daily][k](result);
    state.textContent=(p*20+1)+'〜'+fmt(p*20+result.length)+'件目（品名別・新しい順）';
    $('turn').hidden=totals[k]<=20;
    $('older').disabled=(p+1)*20>=totals[k];$('newer').disabled=!p;
  }catch{if(ticket===version)state.textContent='一覧を取得できません。もう一度検索してください。'}
}
form.oninput=reset;
form.onsubmit=async e=>{
  e.preventDefault();reset();
  const ticket=version,term=alias($('term').value),server=$('world').value;
  state.textContent='検索中…';
  try{
    if(!memo.has(term)){
      let candidates=dictionary;
      if(!candidates){
        const common=commonNames.has(term);
        const data=await load(common?'overview/common':'overview/index');
        if(ticket!==version)return;
        candidates=data.map(r=>[alias(r[0]),r]);
        if(!common)dictionary=candidates;
      }
      const exact=[],partial=[];
      for(const [key,row] of candidates){
        if(key===term)exact.push(row);else if(key.includes(term))partial.push(row);
      }
      memo.set(term,[exact,exact.concat(partial)]);
      if(memo.size>24)memo.delete(memo.keys().next().value);
    }
    const [exact,all]=memo.get(term);
    matches=all;
    const focus=exact.length===1?exact[0]:all.length===1?all[0]:null;
    if(term&&focus?.[14]&&count(focus,2,server))material=focus;
    for(const row of matches)for(let k=0;k<3;k++)totals[k]+=count(row,k,server);
    if(!totals.some(Boolean)){state.textContent='該当する記録はありません。';return}
    const prefer=[2,0,1];
    const k=prefer.find(i=>exact.some(r=>count(r,i,server)))??prefer.find(i=>totals[i]);
    await show(k,0);
  }catch{if(ticket===version)state.textContent='品名を取得できません。もう一度検索してください。'}
};
tabs.forEach((id,k)=>$(id).onclick=()=>show(k,0));
$('older').onclick=()=>{show(kind,page+1);state.scrollIntoView()};
$('newer').onclick=()=>{show(kind,page-1);state.scrollIntoView()};
$('prices').querySelector('tbody').onclick=e=>{
  const button=e.target.closest('tr')?.querySelector('button');
  if(!button)return;
  $('term').value=button.value;form.requestSubmit();
  form.scrollIntoView({block:'center'});$('find').focus({preventScroll:true});
};
})();
