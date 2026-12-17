(() => {
  'use strict';
  const $ = id => document.getElementById(id);
  const header = document.querySelector('header');
  const cards = [...document.querySelectorAll('.gallery a')];
  const slides = [
    ['perseus','NGC 1333','英仙座','Perseus','NGC-1333'],
    ['sho','NGC 3372','船底座','Carina','banner_eta'],
    ['sombrero','M 104','室女座','Virgo','M104']
  ];
  const words = [...document.querySelectorAll('[data-en]')];
  for (const el of words) el.dataset.zh = el.textContent;
  let lang = 'zh', slide = 0;
  function feature(step) {
    slide = (slide + step + slides.length) % slides.length;
    const [id,name,zh,en,file] = slides[slide];
    const photo = cards.find(c => c.dataset.id === id);
    $('cover').src = 'images/' + file + '.webp';
    $('cover').alt = name;
    $('cover').classList.toggle('wide', slide === 1);
    $('feature').href = photo.href;
    $('feature').querySelector('b').textContent = name;
    $('feature').querySelector('small').textContent = lang === 'en' ? en : zh;
    $('slide').textContent = String(slide+1).padStart(2,'0');
    document.querySelector('.bar').style.setProperty('--pos', (slide + 1) / slides.length * 100 + '%');
  }
  $('next').onclick = () => feature(1);
  $('prev').onclick = () => feature(-1);
  function menu(open) {
    header.classList.toggle('open', open);
    $('menu').setAttribute('aria-expanded', String(open));
  }
  $('menu').onclick = () => menu(!header.classList.contains('open'));
  document.addEventListener('click', e => { if (!e.target.closest('#menu')) menu(false); });
  $('language').onclick = () => {
    lang = lang === 'zh' ? 'en' : 'zh';
    document.documentElement.lang = lang === 'en' ? 'en' : 'zh-CN';
    document.title = lang === 'en' ? 'Fluorine Zhu — Astrophotography' : 'Fluorine Zhu — 天文摄影作品集';
    for (const el of words) el.textContent = el.dataset[lang];
    $('language').textContent = lang === 'en' ? '中文' : 'EN';
    $('language').setAttribute('aria-label',lang === 'en' ? '中文' : 'English');
    feature(0);
  };
  function bindFilters(group, entries, key) {
    const filters = group.querySelectorAll('button');
    for (const button of filters) button.onclick = () => {
      const value = button.dataset[key];
      for (const filter of filters) filter.setAttribute('aria-pressed', String(filter === button));
      for (const entry of entries) entry.hidden = value !== 'all' && value !== entry.dataset[key];
    };
    group.hidden = false;
  }
  bindFilters(document.querySelector('#Gallery .filters'), cards, 'kind');
  bindFilters($('project-filters'), document.querySelectorAll('.project'), 'access');
  const viewer = $('viewer');
  let list = [], index = 0;
  function show(step) {
    index = (index+step+list.length) % list.length;
    const item = list[index];
    const img = item.querySelector('img');
    $('title').textContent = item.querySelector('span').textContent + '  /  ' + item.querySelector('small').textContent;
    $('original').href = item.href;
    $('large').src = img.src;
    $('large').alt = img.alt;
    $('count').textContent = (index+1) + ' / ' + list.length;
    $('back').hidden = $('forward').hidden = list.length === 1;
  }
  for (const link of [...cards,$('feature')]) link.onclick = e => {
    if (!viewer.showModal || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    e.preventDefault();
    const fromCover = link === $('feature');
    list = fromCover ? cards : cards.filter(c => !c.hidden);
    index = list.findIndex(c => c.href === link.href);
    show(0);
    viewer.showModal();
  };
  $('exit').onclick = () => viewer.close();
  $('back').onclick = () => show(-1);
  $('forward').onclick = () => show(1);
  document.addEventListener('keydown', e => {
    if (e.key === 'Escape') menu(false);
    if (!viewer.open) return;
    if (e.key === 'ArrowLeft') show(-1);
    if (e.key === 'ArrowRight') show(1);
  });
})();
