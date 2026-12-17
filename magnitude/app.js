(() => {
  'use strict';
  const $ = id => document.getElementById(id);
  const {estimate, pupilFromAge, nelmFromSqm} = VisualLimit;
  const form = $('inputs');
  let sky = 'nelm', eye = 'pupil', unit = 'inch', apertureMM = 254;
  const clampDigits = x => Number(x.toFixed(6));
  const number = id => {
    const s = $(id).value.trim().normalize('NFKC').replace('−','-').replace(',', '.');
    return /^[+-]?(?:\d+\.?\d*|\.\d+)$/.test(s) ? Number(s) : NaN;
  };
  const rules = {
    power: [1,10000,'放大倍数'], nelm: [-5,10,'肉眼极限星等'], sqm: [10,25,'SQM 读数'],
    seeing: [0.01,60,'视宁度'], altitude: [1,90,'地平高度'], extinction: [0,3,'大气消光系数'],
    color: [-1,5,'色指数 B−V'], pupil: [1,10,'瞳孔直径'], age: [1,120,'年龄']
  };
  function updateMode() {
    for (const button of form.querySelectorAll('[data-mode]')) {
      const id = button.dataset.mode;
      const active = id === sky || id === eye;
      button.setAttribute('aria-pressed',String(active));
      $(id + '-row').hidden = !active;
      $(id).disabled = !active;
    }
    $('coating-row').hidden = $('type').value === 'refractor';
    $('coating').disabled = $('coating-row').hidden;
  }
  function note(id, text) {
    $(id).textContent = text;
    $(id).hidden = !text;
  }
  function read() {
    const problems = [];
    const params = {type:$('type').value};
    for (const id of ['coating','loss','experience']) params[id] = number(id);
    const scale = unit === 'inch' ? 25.4 : 1;
    const limits = {aperture: [1/scale,5000/scale,'口径'], ...rules};
    for (const [id,[min,max,name]] of Object.entries(limits)) {
      const field = $(id);
      field.removeAttribute('aria-invalid');
      if (field.disabled) continue;
      const value = id === 'aperture' ? apertureMM / scale : number(id);
      if (!Number.isFinite(value) || value < min || value > max) {
        field.setAttribute('aria-invalid','true');
        problems.push(id === 'aperture' ? '口径须在 1–5,000 mm 范围内' : name+'：请填写 '+min+' 至 '+max);
      } else params[id] = value;
    }
    if (params.aperture !== undefined) params.aperture = apertureMM;
    $('zenith').textContent = params.altitude == null ? '—' : clampDigits(90-params.altitude)+'°';
    if (sky === 'sqm' && params.sqm != null) params.nelm = nelmFromSqm(params.sqm);
    if (eye === 'age' && params.age != null) params.pupil = pupilFromAge(params.age);
    note('sky-hint',sky === 'sqm' && params.nelm != null ? '天顶附近的肉眼极限约为 '+params.nelm.toFixed(1)+' 等' : '');
    note('eye-hint',eye === 'age' && params.pupil != null ? '暗适应后的瞳孔直径约为 '+params.pupil.toFixed(1)+' mm' : '');
    note('problems',problems.join('；'));
    return problems.length ? null : params;
  }
  const range = $('power-range');
  function plot(data, limit) {
    const low = Number(range.min), high = Number(range.max);
    const samples = Array.from({length:101}, (_,i) => {
      const power = low + i/100 * (high-low);
      return estimate({...data,power}).limit;
    });
    const upper = Math.ceil(Math.max(...samples,limit)*2 + .12)/2;
    const lower = Math.floor(Math.min(...samples,limit)*2 - .12)/2;
    const y = v => 12 + 125*(upper-v)/(upper-lower);
    const x = fraction => 39 + fraction*313;
    const coords = samples.map((v,i)=>x(i/100).toFixed(2)+','+y(v).toFixed(2)).join(' L');
    const mid = (upper+lower)/2;
    const ticks = [upper,mid,lower].map(v =>
      '<path d="M39 '+y(v)+' H352" stroke="#35373b"/><text x="0" y="'+(y(v)+4)+'">'+v.toFixed(Number.isInteger(v*10)?1:2)+'</text>'
    ).join('');
    const frac = (data.power-low)/(high-low);
    const mx=x(frac), my=y(limit);
    $('curve').innerHTML = '<defs><linearGradient id="area" x2="0" y2="1"><stop stop-color="#edc892" stop-opacity=".20"/><stop offset="1" stop-color="#edc892" stop-opacity="0"/></linearGradient></defs>'
      +ticks+'<path d="M'+coords+' V138 H39 Z" fill="url(#area)"/>'
      +'<path d="M'+coords+'" stroke="#edc892" stroke-width="2" fill="none"/>'
      +'<path d="M'+mx+' '+my+' V140" stroke="#eec895" stroke-dasharray="3 3"/>'
      +'<circle cx="'+mx+'" cy="'+my+'" r="8" fill="#edc892" opacity=".19"/>'
      +'<circle cx="'+mx+'" cy="'+my+'" r="4" fill="#ffe1b5" stroke="#1c1916"/>';
    $('curve').setAttribute('aria-label','倍率从 '+low+' 到 '+high+' 倍的模型曲线，当前 '+data.power+' 倍，约 '+limit.toFixed(1)+' 等');
    $('current').textContent = data.power+'×';
    range.value = data.power;
    range.style.setProperty('--pos',frac*100+'%');
    $('lo').textContent = low+'×';
    $('hi').textContent = high+'×';
  }
  function refresh(keepScale=false) {
    updateMode();
    const data=read();
    range.disabled=!data;
    if (!data) {
      for (const id of ['limit','exit-pupil','efficiency','gain','current','lo','hi']) $(id).textContent='—';
      $('interpret').textContent=$('problems').textContent;
      $('mini-score').textContent='请检查输入';
      $('curve').replaceChildren();
      $('curve').setAttribute('aria-label','等待有效输入');
      note('advice','');
      return;
    }
    const result=estimate(data);
    const score=result.limit.toFixed(1);
    const gain=result.limit-data.nelm;
    $('limit').textContent=score;
    $('mini-score').textContent=score+' 等';
    $('interpret').textContent='极限星等越大，能看见的恒星就越暗。';
    $('exit-pupil').textContent=result.exitPupil.toFixed(2)+' mm';
    $('efficiency').textContent=(100*result.transmission).toFixed(1)+'%';
    $('gain').textContent=(gain>0?'+':'')+gain.toFixed(1)+' 等';
    const hints=[];
    if (result.exitPupil>data.pupil+1e-8) hints.push('出瞳比瞳孔大，部分光进不了眼睛。有效口径约为 '+clampDigits(Number(result.workingAperture.toFixed(1)))+' mm。');
    if (data.altitude<15) hints.push('目标接近地平线，消光估算误差较大。');
    if (data.power*data.seeing>900) hints.push('在这个倍率下，大气扰动使星点看起来更分散，暗星更难辨认。');
    note('advice',hints.join(''));
    if (!keepScale) {
      range.min=Math.max(1,Math.min(Math.floor(data.power),Math.round(data.aperture/10)));
      range.max=Math.min(10000,Math.max(Math.ceil(data.power),Math.ceil(2*data.aperture/50)*50,Number(range.min)+10));
    }
    plot(data,result.limit);
  }
  form.addEventListener('input', e=>{
    if (e.target.id==='units') return;
    if (e.target.id==='aperture') apertureMM=number('aperture')*(unit==='inch'?25.4:1);
    refresh();
  });
  form.addEventListener('change',e=>{
    if (e.target.id==='units') {
      unit=$('units').value;
      $('aperture').value=Number.isFinite(apertureMM)?clampDigits(apertureMM/(unit==='inch'?25.4:1)):'';
    }
    refresh();
  });
  form.querySelectorAll('[data-mode]').forEach(b=>b.onclick=()=>{
    const id=b.dataset.mode;
    if (id==='nelm'||id==='sqm') sky=id;
    else eye=id;
    refresh();
  });
  form.onsubmit=e=>e.preventDefault();
  form.addEventListener('reset',()=>{
    sky='nelm';eye='pupil';unit='inch';apertureMM=254;
    requestAnimationFrame(()=>refresh());
  });
  range.oninput=()=>{
    $('power').value=range.value;
    refresh(true);
  };
  if ('IntersectionObserver' in window) {
    const summary=document.querySelector('.summary');
    let editing=false, readingScore=true;
    const observer=new IntersectionObserver(entries=>{
      for (const item of entries) {
        if (item.target===form) editing=item.isIntersecting;
        if (item.target===summary) readingScore=item.isIntersecting;
      }
      $('mini').hidden=!editing || readingScore;
    });
    observer.observe(form);
    observer.observe(summary);
  }
  refresh();
})();
