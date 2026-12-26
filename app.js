'use strict';

const $ = selector => document.querySelector(selector);
const all = selector => [...document.querySelectorAll(selector)];

const menu = $('#menu');
const burger = $('.burger');
function setMenu(open) {
  menu.classList.toggle('open', open);
  burger.setAttribute('aria-expanded', String(open));
  burger.setAttribute('aria-label', open ? 'Закрыть меню' : 'Открыть меню');
}
burger.addEventListener('click', () => setMenu(!menu.classList.contains('open')));
document.addEventListener('click', event => {
  if (!burger.contains(event.target)) setMenu(false);
});
document.addEventListener('focusin', event => {
  if (!event.target.closest('.mast')) setMenu(false);
});
matchMedia('(max-width:760px)').addEventListener('change', () => setMenu(false));

const slides = all('.slides img');
const dialog = $('dialog');
let position = 0;
function showSlide(index) {
  position = (index + slides.length) % slides.length;
  slides.forEach((image, i) => {
    image.classList.toggle('current', i === position);
    image.setAttribute('aria-hidden', String(i !== position));
  });
  const image = slides[position];
  $('#index').textContent = String(position + 1).padStart(2, '0');
  $('.track').style.setProperty('--offset', position * 100 + '%');
  $('#status').textContent = image.alt;
  if (dialog.open) {
    $('dialog img').removeAttribute('srcset');
    $('dialog img').src = image.src;
    $('dialog img').alt = image.alt;
    $('.viewer p').textContent = image.alt;
  }
}
all('.prev').forEach(button => button.onclick = () => showSlide(position - 1));
all('.next').forEach(button => button.onclick = () => showSlide(position + 1));
$('.zoom').onclick = () => {
  dialog.showModal();
  showSlide(position);
};
$('.close').onclick = () => dialog.close();
dialog.addEventListener('click', event => {
  if (event.target === dialog) dialog.close();
});
document.addEventListener('keydown', event => {
  if (event.key === 'Escape' && menu.classList.contains('open')) {
    setMenu(false);
    burger.focus();
  }
  if (!dialog.open && !event.target.closest('.hero')) return;
  if (event.key === 'ArrowLeft') showSlide(position - 1);
  if (event.key === 'ArrowRight') showSlide(position + 1);
});
for (const area of [$('.gallery'), dialog]) {
  let start;
  area.addEventListener('touchstart', event => {
    start = event.touches.length === 1 ? event.touches[0] : null;
  }, {passive:true});
  area.addEventListener('touchend', event => {
    if (!start) return;
    const dx = event.changedTouches[0].clientX - start.clientX;
    const dy = event.changedTouches[0].clientY - start.clientY;
    if (Math.abs(dx) > Math.max(45, Math.abs(dy) * 1.4)) showSlide(position - Math.sign(dx));
    start = null;
  });
}

if ('IntersectionObserver' in window && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
  const observer = new IntersectionObserver(entries => {
    for (const entry of entries) {
      if (!entry.isIntersecting) continue;
      entry.target.classList.add('reveal');
      observer.unobserve(entry.target);
    }
  }, {threshold:0.08});
  all('.photo').forEach(photo => observer.observe(photo));
}

// Условные значения только для демонстрации интерфейса.
const presets = [
  { width:400, height:240, profile:1, rate:10000 },
  { width:140, height:140, profile:0, rate:8500 },
  { width:300, height:150, profile:0, rate:7500 }
];
const kind = $('#kind');
const profiles = all('[name=material]');
const width = $('#width');
const height = $('#height');
const plan = $('.plan');
const frame = $('#frame');
const summary = $('.summary');
const rubles = new Intl.NumberFormat('ru-RU', { style:'currency', currency:'RUB', maximumFractionDigits:0 });

function drawFrame() {
  const w = width.valueAsNumber, h = height.valueAsNumber;
  const scale = Math.min(plan.clientWidth * .92 / w, plan.clientHeight / h);
  frame.style.width = Math.round(w * scale) + 'px';
  frame.style.height = Math.round(h * scale) + 'px';
  const panes = Math.min(5, Math.max(1, Math.ceil(w / 105)));
  if (frame.childElementCount !== panes) {
    frame.replaceChildren(...Array.from({length:panes}, () => document.createElement('span')));
  }
}
function calculate() {
  for (const range of [width, height]) {
    const value = range.value + ' см';
    $('#' + range.id + '-value').value = value;
    range.setAttribute('aria-valuetext', value);
    range.style.setProperty('--progress', (range.value - range.min) / (range.max - range.min) * 100 + '%');
  }
  drawFrame();
  const area = width.value * height.value / 10000;
  const rate = presets[kind.value].rate * (profiles[1].checked ? 1.3 : 1);
  $('#cost').value = rubles.format(Math.round(area * rate / 100) * 100);
  $('.summary span').textContent = kind.selectedOptions[0].text + ', ' +
    profiles.find(profile => profile.checked).value + ', ' + width.value + ' × ' + height.value + ' см';
}
function selectKind(index) {
  const preset = presets[index];
  kind.value = index;
  width.value = preset.width;
  height.value = preset.height;
  profiles[preset.profile].checked = true;
  calculate();
}
kind.onchange = () => selectKind(kind.value);
all('[data-kind]').forEach(link => link.onclick = () => selectKind(link.dataset.kind));
for (const control of [width, height, ...profiles]) control.oninput = calculate;
new ResizeObserver(drawFrame).observe(plan);
calculate();

const form = $('#form');
const success = $('.success');
const visitor = $('#name');
const phone = $('#phone');
function showForm() {
  form.hidden = false;
  success.hidden = true;
}
$('#transfer').onclick = () => {
  showForm();
  summary.hidden = false;
};
$('.summary button').onclick = () => {
  summary.hidden = true;
  visitor.focus();
};
all('a[href="#request"]:not(#transfer)').forEach(link => link.onclick = () => {
  showForm();
  summary.hidden = true;
});
function setError(field, error) {
  field.setAttribute('aria-invalid', String(Boolean(error)));
  $('#' + field.id + '-error').textContent = error;
}
for (const field of [visitor, phone]) field.oninput = () => setError(field, '');

// Локальная проверка. Нет сетевого запроса и записи в хранилище.
form.addEventListener('submit', event => {
  event.preventDefault();
  const number = phone.value.trim().replace(/[\s()\-]/g, '');
  setError(visitor, visitor.value.trim() ? '' : 'Введите имя.');
  setError(phone, /^(?:\+7|7|8)?\d{10}$/.test(number) ? '' : 'Введите 10 цифр номера с кодом города или оператора.');
  const invalid = form.querySelector('[aria-invalid=true]');
  if (invalid) {
    invalid.focus();
    return;
  }
  form.reset();
  summary.hidden = true;
  form.hidden = true;
  success.hidden = false;
  success.focus({preventScroll:true});
  success.scrollIntoView({block:'nearest'});
});
$('.success button').onclick = () => {
  showForm();
  visitor.focus();
};
