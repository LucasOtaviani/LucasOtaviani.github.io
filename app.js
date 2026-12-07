import { initializeApp } from 'https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js';
import { getAuth, onAuthStateChanged, signInAnonymously, signInWithPopup, GoogleAuthProvider, signOut } from 'https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js';
import { getFirestore, collection, doc, onSnapshot, getDoc, setDoc, updateDoc, deleteDoc } from 'https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js';
import { firebaseConfig, ownerEmail } from './firebase-config.js';

const $ = s => document.querySelector(s);
const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const ROOMS = ['Cozinha', 'Sala', 'Quarto', 'Banheiro', 'Lavanderia', 'Escritório', 'Área externa', 'Outros'];
const STORES = [['amazon', 'Amazon'], ['mercadoli', 'Mercado Livre'], ['mercadolibre', 'Mercado Livre'], ['magazineluiza', 'Magalu'], ['magalu', 'Magalu'], ['shopee', 'Shopee'], ['casasbahia', 'Casas Bahia'], ['americanas', 'Americanas'], ['leroymerlin', 'Leroy Merlin'], ['tokstok', 'Tok&Stok'], ['aliexpress', 'AliExpress'], ['shein', 'Shein'], ['kabum', 'KaBuM!'], ['camicado', 'Camicado'], ['mobly', 'Mobly'], ['madeiramadeira', 'MadeiraMadeira'], ['pontofrio', 'Ponto'], ['fastshop', 'Fast Shop'], ['carrefour', 'Carrefour'], ['etna', 'Etna'], ['westwing', 'Westwing']];
const COLORS = ['#c99a62', '#ff4d2e', '#d65f8a', '#e8b931', '#2f7a4f', '#0b7f96', '#1b3a8f', '#1d1712'];
const DEF_COLOR = COLORS[0];
const DEF_MSG = 'Estou me mudando! Se quiser me presentear, aqui está o que ainda falta na casa. Clique na sacola para ver o produto na loja e depois no presente para ninguém comprar repetido.';
const IC = {
  store: '<svg viewBox="0 0 24 24"><path d="M6 8h12l-1 12H7z"/><path d="M9 8V6a3 3 0 0 1 6 0v2"/></svg>',
  gift: '<svg viewBox="0 0 24 24"><rect x="3" y="8" width="18" height="4" rx="1"/><path d="M5 12v8h14v-8M12 8v12"/><path d="M12 8S10.5 4 8 4a2 2 0 0 0 0 4M12 8s1.5-4 4-4a2 2 0 0 1 0 4"/></svg>',
  edit: '<svg viewBox="0 0 24 24"><path d="M4 20h4L19 9l-4-4L4 16z"/><path d="M13.5 6.5l4 4"/></svg>',
  trash: '<svg viewBox="0 0 24 24"><path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3"/></svg>',
  box: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M3 8l9-5 9 5v8l-9 5-9-5z"/><path d="M3 8l9 5 9-5M12 13v8"/></svg>'
};
const brl = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' });

const okId = v => typeof v === 'string' && /^[A-Za-z0-9_-]{8,64}$/.test(v) ? v : '';
const okHex = v => typeof v === 'string' && /^#[0-9a-f]{6}$/i.test(v) ? v.toLowerCase() : '';
const okPos = v => ({ x: Number.isFinite(+v?.x) ? Math.max(0, Math.min(100, +v.x)) : 50, y: Number.isFinite(+v?.y) ? Math.max(0, Math.min(100, +v.y)) : 50 });
const okRooms = v => { const o = {}; if (v && typeof v === 'object') for (const r of ROOMS) { const c = okHex(v[r]); if (c) o[r] = c } return o };
const okImg = v => httpsUrl(v) ? httpsUrl(v).href : okId(v);

function httpsUrl(s) { try { const u = new URL(String(s || '').trim()); return u.protocol === 'https:' ? u : null } catch { return null } }
function storeOf(u) { const h = u.hostname.replace(/^www\./, ''); const f = STORES.find(([k]) => h.includes(k)); return f ? f[1] : h.split('.')[0].replace(/^./, c => c.toUpperCase()) }
function nameOf(u) {
  const segs = u.pathname.split('/').filter(Boolean).map(s => { try { return decodeURIComponent(s) } catch { return s } });
  let s = ''; const dp = segs.findIndex(x => x === 'dp' || x === 'gp');
  if (dp > 0) s = segs[dp - 1];
  if (!s) { const ml = segs.find(x => /^MLB-?\d+-/i.test(x)); if (ml) s = ml.replace(/^MLB-?\d+-/i, '').replace(/-?_JM.*$/i, '') }
  if (!s) s = segs.filter(x => x.includes('-') && !/^MLB\d+$/i.test(x)).sort((a, b) => b.length - a.length)[0] || '';
  s = s.replace(/\.html?$/i, '').replace(/[-_+]+/g, ' ').replace(/\s+/g, ' ').trim();
  return s ? s[0].toUpperCase() + s.slice(1) : '';
}
function parsePrice(v) { const t = String(v || '').replace(/[^\d,.]/g, '').replace(/\.(?=\d{3}(\D|$))/g, '').replace(',', '.'); const n = parseFloat(t); return Number.isFinite(n) && n > 0 ? Math.round(n * 100) / 100 : null }
function onColor(hex) { const n = parseInt(hex.slice(1), 16), c = [n >> 16, n >> 8 & 255, n & 255].map(v => { v /= 255; return v <= .03928 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4 }); return .2126 * c[0] + .7152 * c[1] + .0722 * c[2] > .4 ? '#1d1712' : '#ffffff' }
function hexToHsl(hex) { const n = parseInt(hex.slice(1), 16); const r = (n >> 16) / 255, g = (n >> 8 & 255) / 255, b = (n & 255) / 255; const mx = Math.max(r, g, b), mn = Math.min(r, g, b), l = (mx + mn) / 2, d = mx - mn; let h = 0, s = 0; if (d) { s = d / (1 - Math.abs(2 * l - 1)); h = mx === r ? ((g - b) / d) % 6 : mx === g ? (b - r) / d + 2 : (r - g) / d + 4; h *= 60 } return [(h + 360) % 360, s * 100, l * 100] }
function hslToHex(h, s, l) { s /= 100; l /= 100; const k = n => (n + h / 30) % 12, a = s * Math.min(l, 1 - l), f = n => Math.round(255 * (l - a * Math.max(-1, Math.min(k(n) - 3, 9 - k(n), 1)))); return '#' + [f(0), f(8), f(4)].map(v => v.toString(16).padStart(2, '0')).join('') }

let db, auth, me = null, owner = false, canWrite = false;
let items = [], claims = {}, meta = { title: 'Minha casa nova', msg: DEF_MSG };
let room = 'Todos', onlyFree = false, q = '', editing = null, claimingId = null, mode = 'item', ready = false;
let pend = { img: '', cover: '', color: DEF_COLOR, rooms: {}, pos: { x: 50, y: 50 } }, previewing = false, uploading = 0;
let curTheme = DEF_COLOR;
const imgCache = {};

function imgSrc(v) {
  const u = httpsUrl(v); if (u) return u.href;
  const id = okId(v); if (!id) return '';
  if (typeof imgCache[id] === 'string') return imgCache[id];
  if (!imgCache[id]) imgCache[id] = getDoc(doc(db, 'images', id)).then(s => { const d = s.data()?.data; imgCache[id] = typeof d === 'string' && d.startsWith('data:image/') ? d : ''; render() }).catch(() => { imgCache[id] = '' });
  return '';
}

function roomColor(r) {
  const own = (previewing ? pend.rooms : meta.roomColors || {})[r]; if (okHex(own)) return own;
  const i = Math.max(0, ROOMS.indexOf(r)); const [h, s] = hexToHsl(curTheme); const sat = s < 12 ? s : Math.max(38, Math.min(s, 75));
  return hslToHex((h + (i - 3.5) * 14 + 360) % 360, sat, [34, 46, 58, 40, 52, 30, 62, 44][i]);
}
const claimers = id => Object.keys(claims).filter(u => claims[u].ids.includes(id));
function stat(it) { if (it.status === 'tenho') return 'tenho'; if (it.status === 'reservado' || claimers(it.id).length) return 'reservado'; return 'livre' }

let tTimer;
function toast(msg, undo) { $('#tmsg').textContent = msg; const b = $('#tbtn'); b.hidden = !undo; b.onclick = () => { hideToast(); undo && undo() }; $('#toast').classList.add('on'); clearTimeout(tTimer); tTimer = setTimeout(hideToast, undo ? 7000 : 4500) }
function hideToast() { $('#toast').classList.remove('on') }

function applyTheme() {
  const c = previewing ? pend.color : (okHex(meta.color) || DEF_COLOR), r = document.documentElement.style; curTheme = c;
  r.setProperty('--theme', c); r.setProperty('--on', onColor(c));
  const b = $('#band'), u = imgSrc(previewing ? pend.cover : meta.cover);
  b.classList.toggle('cover', !!u);
  const ps = previewing ? pend.pos : okPos(meta.coverPos);
  b.style.backgroundImage = u ? `linear-gradient(180deg,rgba(0,0,0,.1),rgba(0,0,0,.62)),url("${u.replace(/"/g, '%22')}")` : '';
  b.style.backgroundPosition = u ? `center, ${ps.x}% ${ps.y}%` : '';
}
function renderHead() {
  applyTheme();
  $('#title').textContent = meta.title || 'Minha casa nova';
  $('#msg').textContent = meta.msg || '';
  document.title = meta.title || 'Lista Casa Nova';
  if (!ready) return;
  const n = items.length, s = items.map(stat), r = s.filter(x => x === 'reservado').length, t = s.filter(x => x === 'tenho').length;
  $('#counts').innerHTML = n ? `<span><b>${n}</b> itens</span><span><b>${n - r - t}</b> faltando</span><span><b>${r}</b> reservados</span><span><b>${t}</b> já tenho</span>` : '';
}
function renderChips() {
  const used = ['Todos', ...ROOMS.filter(r => items.some(i => (i.room || 'Outros') === r))];
  if (!used.includes(room)) room = 'Todos';
  $('#chips').innerHTML = used.map(r => `<button class="chip" data-room="${esc(r)}" aria-pressed="${r === room}">${esc(r)}</button>`).join('');
}
function render() {
  renderHead(); renderChips();
  if (!ready) return;
  const qq = q.trim().toLowerCase();
  const vis = items.filter(i => (room === 'Todos' || (i.room || 'Outros') === room) && (!onlyFree || stat(i) === 'livre') && (!qq || (String(i.name || '') + ' ' + String(i.note || '') + ' ' + String(i.store || '')).toLowerCase().includes(qq)))
    .sort((a, b) => (stat(a) === 'livre' ? 0 : 1) - (stat(b) === 'livre' ? 0 : 1) || (b.prio ? 1 : 0) - (a.prio ? 1 : 0) || (Number(a.created) || 0) - (Number(b.created) || 0));
  const em = $('#empty');
  if (!items.length) { em.hidden = false; em.innerHTML = owner ? '<h2>Sua lista está vazia</h2><p>Clique em "Adicionar item" e cole o link do primeiro produto.</p>' : '<h2>A lista ainda está vazia</h2><p>Volte daqui a pouco.</p>' }
  else if (!vis.length) { em.hidden = false; em.innerHTML = '<h2>Nada por aqui</h2><p>Nenhum item com esses filtros.</p>' }
  else em.hidden = true;
  $('#list').innerHTML = vis.map(it => {
    const st = stat(it), u = httpsUrl(it.url), mineClaim = me && (claims[me]?.ids || []).includes(it.id), id = esc(it.id);
    const price = typeof it.price === 'number' ? `<b>${esc(brl.format(it.price))}</b>` : '';
    const metaLine = [it.store ? esc(it.store) : '', price].filter(Boolean).join(' · ');
    let by = '';
    if (owner && st === 'reservado') { const who = [it.by ? String(it.by) : '', ...claimers(it.id).map(k => claims[k].name || 'um convidado sem nome')].filter(Boolean); by = `<p class="by">Reservado por ${esc(who.join(', ') || 'alguém')}</p>` }
    else if (!owner && mineClaim) by = '<p class="by">Você vai dar este presente</p>';
    let acts = st !== 'livre' ? `<span class="stamp">${st === 'tenho' ? 'Já tenho' : 'Reservado'}</span>` : '';
    if (u && st !== 'tenho') acts += `<a class="ic" href="${esc(u.href)}" target="_blank" rel="noopener noreferrer" title="Ver na loja" aria-label="Ver na loja">${IC.store}</a>`;
    if (owner) {
      if (st === 'reservado') acts += `<button class="ic on" data-free="${id}" title="Liberar reserva" aria-label="Liberar reserva" aria-pressed="true">${IC.gift}</button>`;
      else if (st === 'livre') acts += `<button class="ic main" data-oreserve="${id}" title="Marcar como reservado" aria-label="Marcar como reservado" aria-pressed="false">${IC.gift}</button>`;
      acts += `<button class="ic" data-edit="${id}" title="Editar" aria-label="Editar">${IC.edit}</button><button class="ic danger" data-del="${id}" title="Excluir" aria-label="Excluir">${IC.trash}</button>`;
    } else if (canWrite) {
      if (mineClaim) acts += `<button class="ic on" data-unclaim="${id}" title="Desfazer reserva" aria-label="Desfazer reserva" aria-pressed="true">${IC.gift}</button>`;
      else if (st === 'livre') acts += `<button class="ic main" data-claim="${id}" title="Vou presentear" aria-label="Vou presentear" aria-pressed="false">${IC.gift}</button>`;
    }
    const iu = imgSrc(it.img), rc = roomColor(it.room || 'Outros');
    const thumb = iu ? `<img class="thumb" src="${esc(iu)}" alt="" loading="lazy" referrerpolicy="no-referrer">` : `<span class="thumb ph">${IC.box}</span>`;
    return `<li class="row s-${st}${it.prio && st === 'livre' ? ' prio' : ''}"><span class="tag" style="--c:${rc};--ct:${onColor(rc)}">${esc(it.room || 'Outros')}</span>${thumb}
      <div><h3>${esc(it.name || 'Item sem nome')}${it.prio && st === 'livre' ? '<span class="pflag">Prioridade</span>' : ''}</h3>${metaLine ? `<p class="meta">${metaLine}</p>` : ''}${it.note ? `<p class="note">${esc(it.note)}</p>` : ''}${by}</div>
      <div class="act">${acts}</div></li>`;
  }).join('');
}

function openDlg(m, it) {
  mode = m; editing = m === 'item' ? it || null : null;
  $('#itemFields').hidden = m !== 'item'; $('#headFields').hidden = m !== 'head'; $('#claimFields').hidden = m !== 'claim';
  $('#save').textContent = m === 'claim' ? 'Reservar' : 'Salvar';
  if (m === 'head') {
    $('#dlgT').textContent = 'Capa, título e cor'; $('#hTitle').value = meta.title || ''; $('#hMsg').value = meta.msg || '';
    pend.cover = okImg(meta.cover); pend.pos = okPos(meta.coverPos); pend.color = okHex(meta.color) || DEF_COLOR; pend.rooms = { ...okRooms(meta.roomColors) };
    $('#hCoverUrl').value = httpsUrl(pend.cover) ? pend.cover : '';
    previewing = true; showPv('cover'); renderSw(); renderRooms();
  } else if (m === 'claim') {
    $('#dlgT').textContent = 'Vou presentear';
    let saved = ''; try { saved = localStorage.getItem('lista-nome') || '' } catch { }
    $('#cName').value = claims[me]?.name || saved;
  } else {
    pend.img = okImg(it?.img); $('#fImgUrl').value = httpsUrl(pend.img) ? pend.img : ''; showPv('img');
    $('#dlgT').textContent = it ? 'Editar item' : 'Adicionar item';
    $('#fUrl').value = it?.url || ''; $('#fName').value = it?.name || ''; $('#fName').dataset.auto = it ? '0' : '1';
    $('#fPrice').value = typeof it?.price === 'number' ? brl.format(it.price) : '';
    $('#fRoom').value = it?.room || 'Cozinha'; $('#fNote').value = it?.note || ''; $('#fPrio').checked = !!it?.prio;
    $('#fStatus').value = it?.status || 'livre'; $('#fBy').value = it?.by || '';
    $('#fUrlHint').textContent = 'Cole o link da Amazon, Mercado Livre, Magalu ou outra loja. Eu preencho o nome e a loja.';
  }
  $('#ov').classList.add('on');
  setTimeout(() => ({ head: $('#hTitle'), claim: $('#cName'), item: $('#fUrl') })[m].focus(), 30);
}
function closeDlg() { $('#ov').classList.remove('on'); editing = null; claimingId = null; previewing = false; render() }

const UP = { img: { pv: '#fImgPv', del: '#fImgDel', inp: '#fImg', hint: '#fImgHint' }, cover: { pv: '#hCoverPv', del: '#hCoverDel', inp: '#hCover', hint: '#hCoverHint' } };
function showPv(k) {
  const e = UP[k], u = imgSrc(pend[k]);
  $(e.pv).hidden = !u; $(e.del).hidden = !pend[k];
  if (k === 'cover') {
    $('#hPos').hidden = !u;
    if (u) {
      const b = $('#band');
      $(e.pv).style.setProperty('--ar', `${Math.max(b.clientWidth, 1)}/${Math.max(b.classList.contains('cover') ? b.clientHeight : Math.round(b.clientWidth / 2.6), 1)}`);
      $(e.pv).style.backgroundImage = `url("${u.replace(/"/g, '%22')}")`; showPos();
    }
  } else if (u) $(e.pv).src = u;
}
function showPos() { const p = pend.pos; $('#hCoverPv').style.backgroundPosition = `${p.x}% ${p.y}%`; $('#hX').value = p.x; $('#hY').value = p.y; applyTheme() }

async function shrink(file, max, q) {
  const bmp = await createImageBitmap(file);
  const s = Math.min(1, max / Math.max(bmp.width, bmp.height));
  const c = document.createElement('canvas'); c.width = Math.round(bmp.width * s); c.height = Math.round(bmp.height * s);
  const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); g.drawImage(bmp, 0, 0, c.width, c.height);
  let url, qq = q;
  do { url = c.toDataURL('image/jpeg', qq); qq -= .1 } while (url.length > 900000 && qq > .3);
  if (url.length > 900000) throw new Error('too_large');
  return url;
}
async function upload(k, file) {
  const e = UP[k]; if (!file) return;
  uploading++; $('#save').disabled = true; $(e.hint).textContent = 'Enviando imagem…';
  try {
    const data = await shrink(file, k === 'cover' ? 1920 : 600, .85);
    const ref = doc(collection(db, 'images'));
    await setDoc(ref, { data });
    imgCache[ref.id] = data; pend[k] = ref.id;
    if (k === 'cover') { pend.pos = { x: 50, y: 50 }; $('#hCoverUrl').value = '' } else $('#fImgUrl').value = '';
    showPv(k); $(e.hint).textContent = 'Imagem enviada. Clique em Salvar para aplicar.';
  } catch (err) { $(e.hint).textContent = err?.message === 'too_large' ? 'Imagem grande demais mesmo depois de reduzida.' : 'Não deu para enviar a imagem. Tente outro arquivo.' }
  finally { uploading--; $('#save').disabled = uploading > 0; $(e.inp).value = '' }
}
function dropOld(oldV, newV) { const id = okId(oldV); if (id && oldV !== newV) deleteDoc(doc(db, 'images', id)).catch(() => { }) }

function renderSw() {
  const cur = pend.color;
  $('#hSw').innerHTML = COLORS.map(c => `<button type="button" class="sw" style="background:${c}" data-c="${c}" aria-label="Cor ${c}" aria-pressed="${c === cur}"></button>`).join('') + `<input type="color" id="hColor" value="${cur}" aria-label="Escolher outra cor">`;
}
function renderRooms() {
  $('#hRooms').innerHTML = ROOMS.map(r => { const own = okHex(pend.rooms[r]); return `<label class="rc"><input type="color" data-r="${esc(r)}" value="${own || roomColor(r)}" aria-label="Cor de ${esc(r)}"><span>${esc(r)}</span><button type="button" data-reset="${esc(r)}" title="Voltar para a cor do tema" aria-label="Voltar ${esc(r)} para a cor do tema"${own ? '' : ' hidden'}>×</button></label>` }).join('');
}
function previewColor(c) { pend.color = c; render() }

async function saveItem() {
  const raw = $('#fUrl').value.trim(), u = httpsUrl(raw), name = $('#fName').value.trim();
  if (raw && !u) { $('#fUrlHint').textContent = 'O link precisa começar com https://'; $('#fUrl').focus(); return }
  if (!name) { $('#fName').focus(); return }
  const data = { name, url: u ? u.href : '', store: u ? storeOf(u) : '', price: parsePrice($('#fPrice').value), room: $('#fRoom').value, note: $('#fNote').value.trim(), prio: $('#fPrio').checked, status: $('#fStatus').value, by: $('#fBy').value.trim(), img: okImg(pend.img), created: editing?.created || Date.now() };
  const ref = editing ? doc(db, 'items', editing.id) : doc(collection(db, 'items'));
  const was = editing;
  $('#save').disabled = true;
  try {
    await setDoc(ref, data); dropOld(was?.img, data.img);
    if (data.status === 'livre' && was) await releaseClaims(was.id);
    closeDlg(); toast(was ? 'Item atualizado' : 'Item adicionado');
  } catch { toast('Não deu para salvar. Confira se você está logado como dono.') }
  finally { $('#save').disabled = false }
}
async function saveHead() {
  const d = { title: $('#hTitle').value.trim() || 'Minha casa nova', msg: $('#hMsg').value.trim(), cover: okImg(pend.cover), coverPos: okPos(pend.pos), color: okHex(pend.color) || DEF_COLOR, roomColors: okRooms(pend.rooms) };
  const oldCover = meta.cover;
  try { await setDoc(doc(db, 'meta', 'info'), d); meta = { ...meta, ...d }; dropOld(oldCover, d.cover); closeDlg(); toast('Aparência atualizada') }
  catch { toast('Não deu para salvar. Confira se você está logado como dono.') }
}
async function releaseClaims(id) {
  for (const k of claimers(id)) await setDoc(doc(db, 'claims', k), { ids: claims[k].ids.filter(x => x !== id), name: claims[k].name });
}
async function saveClaim(id, on, name) {
  const it = items.find(i => i.id === id); if (!it || !me) return;
  if (on && stat(it) !== 'livre') { toast('Alguém acabou de reservar este item.'); return }
  const mine = new Set(claims[me]?.ids || []); on ? mine.add(id) : mine.delete(id);
  const nm = (name ?? claims[me]?.name ?? '').slice(0, 60);
  try { await setDoc(doc(db, 'claims', me), { ids: [...mine], name: nm }); toast(on ? 'Reservado! Obrigado pelo presente.' : 'Reserva desfeita') }
  catch { toast('Não deu para salvar. Tente de novo.') }
}
async function submitClaim() {
  const name = $('#cName').value.trim(); try { localStorage.setItem('lista-nome', name) } catch { }
  const id = claimingId; closeDlg(); await saveClaim(id, true, name);
}
async function delItem(id) {
  const it = items.find(i => i.id === id); if (!it) return;
  const { id: _, ...copy } = it;
  try { await deleteDoc(doc(db, 'items', id)); await releaseClaims(id); toast('Item excluído', async () => { try { await setDoc(doc(db, 'items', id), copy) } catch { toast('Não deu para restaurar.') } }) }
  catch { toast('Não deu para excluir. Tente de novo.') }
}
async function ownerReserve(id) {
  const it = items.find(i => i.id === id); if (!it || stat(it) !== 'livre') return;
  try { await updateDoc(doc(db, 'items', id), { status: 'reservado' }); toast('Marcado como reservado. Use o lápis para dizer por quem.') } catch { toast('Não deu para reservar. Tente de novo.') }
}
async function freeItem(id) {
  const it = items.find(i => i.id === id); if (!it) return;
  try { if (it.status === 'reservado') await updateDoc(doc(db, 'items', id), { status: 'livre', by: '' }); await releaseClaims(id); toast('Item liberado') } catch { toast('Não deu para liberar. Tente de novo.') }
}
function setHelp() {
  $('#help').textContent = owner ? 'Os convidados não veem os botões de editar e excluir. O presente marca o item como reservado; clique de novo para liberar. Quando alguém reservar, o nome aparece aqui.'
    : canWrite ? 'Escolha um item, veja na loja (ícone da sacola) e clique no presente para os outros saberem que você vai dar.'
      : 'Carregando…';
}

function bind() {
  $('#fRoom').innerHTML = ROOMS.map(r => `<option>${esc(r)}</option>`).join('');
  $('#fUrl').addEventListener('input', e => { const u = httpsUrl(e.target.value); if (!u) return; const n = nameOf(u); if (n && (!$('#fName').value || $('#fName').dataset.auto === '1')) { $('#fName').value = n; $('#fName').dataset.auto = '1' } $('#fUrlHint').textContent = 'Loja: ' + storeOf(u) });
  $('#fName').addEventListener('input', e => { e.target.dataset.auto = '0' });
  $('#list').addEventListener('error', e => { if (e.target.classList?.contains('thumb')) e.target.style.visibility = 'hidden' }, true);
  $('#fImg').addEventListener('change', e => upload('img', e.target.files[0]));
  $('#hCover').addEventListener('change', e => upload('cover', e.target.files[0]));
  $('#fImgUrl').addEventListener('input', e => { const u = httpsUrl(e.target.value); pend.img = u ? u.href : ''; showPv('img') });
  $('#hCoverUrl').addEventListener('input', e => { const u = httpsUrl(e.target.value); pend.cover = u ? u.href : ''; showPv('cover'); applyTheme() });
  $('#fImgDel').onclick = () => { pend.img = ''; $('#fImgUrl').value = ''; showPv('img'); $('#fImgHint').textContent = 'Imagem removida. Clique em Salvar para aplicar.' };
  $('#hCoverDel').onclick = () => { pend.cover = ''; $('#hCoverUrl').value = ''; showPv('cover'); applyTheme(); $('#hCoverHint').textContent = 'Capa removida. Clique em Salvar para aplicar.' };
  $('#hX').addEventListener('input', e => { pend.pos = { ...pend.pos, x: +e.target.value }; showPos() });
  $('#hY').addEventListener('input', e => { pend.pos = { ...pend.pos, y: +e.target.value }; showPos() });
  const fr = $('#hCoverPv'); let drag = null;
  fr.addEventListener('pointerdown', e => { drag = { x: e.clientX, y: e.clientY, p: { ...pend.pos } }; fr.setPointerCapture(e.pointerId) });
  fr.addEventListener('pointermove', e => { if (!drag) return; const r = fr.getBoundingClientRect(), k = 1.6; pend.pos = { x: Math.max(0, Math.min(100, drag.p.x - (e.clientX - drag.x) / r.width * 100 * k)), y: Math.max(0, Math.min(100, drag.p.y - (e.clientY - drag.y) / r.height * 100 * k)) }; showPos() });
  const end = () => { drag = null }; fr.addEventListener('pointerup', end); fr.addEventListener('pointercancel', end);
  $('#hSw').addEventListener('click', e => { const b = e.target.closest('[data-c]'); if (!b) return; previewColor(b.dataset.c); renderSw(); renderRooms() });
  $('#hSw').addEventListener('input', e => { if (e.target.id !== 'hColor') return; const c = okHex(e.target.value); if (!c) return; previewColor(c); renderRooms(); for (const s of $('#hSw').querySelectorAll('.sw')) s.setAttribute('aria-pressed', String(s.dataset.c === c)) });
  $('#hRooms').addEventListener('input', e => { const r = e.target.dataset.r, c = okHex(e.target.value); if (!r || !c) return; pend.rooms[r] = c; e.target.parentElement.querySelector('button').hidden = false; render() });
  $('#hRooms').addEventListener('click', e => { const b = e.target.closest('[data-reset]'); if (!b) return; e.preventDefault(); delete pend.rooms[b.dataset.reset]; renderRooms(); render() });
  $('#addBtn').onclick = () => openDlg('item'); $('#headBtn').onclick = () => openDlg('head');
  $('#cancel').onclick = closeDlg; $('#ov').addEventListener('click', e => { if (e.target.id === 'ov') closeDlg() });
  document.addEventListener('keydown', e => { if (e.key === 'Escape' && $('#ov').classList.contains('on')) closeDlg() });
  $('#form').addEventListener('submit', e => { e.preventDefault(); ({ head: saveHead, item: saveItem, claim: submitClaim })[mode]() });
  $('#chips').addEventListener('click', e => { const b = e.target.closest('[data-room]'); if (b) { room = b.dataset.room; render() } });
  $('#q').addEventListener('input', e => { q = e.target.value; render() });
  $('#free').addEventListener('change', e => { onlyFree = e.target.checked; render() });
  $('#list').addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b) return; const d = b.dataset;
    if (d.claim) { claimingId = d.claim; openDlg('claim') }
    else if (d.unclaim) saveClaim(d.unclaim, false);
    else if (d.edit) openDlg('item', items.find(i => i.id === d.edit));
    else if (d.del) delItem(d.del);
    else if (d.free) freeItem(d.free);
    else if (d.oreserve) ownerReserve(d.oreserve);
  });
  $('#authBtn').onclick = async () => {
    try {
      if (owner) { await signOut(auth); await signInAnonymously(auth) }
      else await signInWithPopup(auth, new GoogleAuthProvider());
    } catch (e) { if (e?.code !== 'auth/popup-closed-by-user' && e?.code !== 'auth/cancelled-popup-request') toast('Não deu para entrar. Tente de novo.') }
  };
}

function showSetup() {
  $('#msg').textContent = '';
  $('#list').insertAdjacentHTML('beforebegin', '<div class="setup"><h2>Falta configurar o Firebase</h2><p>Preencha o arquivo <code>firebase-config.js</code> com os dados do seu projeto, seguindo o passo a passo do README do repositório.</p></div>');
}

function start() {
  bind(); renderHead();
  if (!firebaseConfig?.apiKey || firebaseConfig.apiKey === 'COLE_AQUI') { showSetup(); return }
  const app = initializeApp(firebaseConfig);
  db = getFirestore(app); auth = getAuth(app);
  const fail = setTimeout(() => { if (!ready) $('#msg').textContent = 'Não consegui carregar a lista ainda. Verifique sua conexão.' }, 10000);
  const onErr = () => { clearTimeout(fail); if (!ready) { ready = true; render() } toast('Não consegui atualizar a lista.') };
  onSnapshot(doc(db, 'meta', 'info'), s => {
    if (s.exists()) { const d = s.data(); meta = { title: String(d.title || ''), msg: String(d.msg ?? DEF_MSG), cover: okImg(d.cover), coverPos: okPos(d.coverPos), color: okHex(d.color), roomColors: okRooms(d.roomColors) } }
    if (!($('#ov').classList.contains('on') && mode === 'head')) renderHead();
  }, onErr);
  onSnapshot(collection(db, 'claims'), s => {
    claims = {};
    for (const d of s.docs) { const v = d.data(); claims[d.id] = { ids: Array.isArray(v.ids) ? v.ids.filter(x => typeof x === 'string') : [], name: typeof v.name === 'string' ? v.name.slice(0, 60) : '' } }
    render();
  }, onErr);
  onSnapshot(collection(db, 'items'), s => { items = s.docs.map(d => ({ ...d.data(), id: d.id })); clearTimeout(fail); ready = true; render() }, onErr);
  onAuthStateChanged(auth, u => {
    if (!u) { signInAnonymously(auth).catch(() => { canWrite = false; setHelp(); render() }); return }
    me = u.uid;
    owner = !u.isAnonymous && !!u.email && u.email.toLowerCase() === String(ownerEmail).toLowerCase();
    canWrite = !owner;
    if (!u.isAnonymous && !owner) toast('Esta conta não é a dona da lista.');
    $('#ownerbar').classList.toggle('on', owner);
    $('#authBtn').hidden = false; $('#authBtn').textContent = owner ? 'Sair' : 'Entrar como dono';
    setHelp(); render();
  });
}

start();
