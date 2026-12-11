const $ = (s, root = document) => root.querySelector(s);
const $$ = (s, root = document) => [...root.querySelectorAll(s)];
const brl = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' });
const fields = ['company', 'contact', 'client', 'quote-number', 'validity', 'payment', 'note'];
let items = [{ name: 'Identidade visual', desc: 'Criação de logo, paleta de cores e guia de marca.', qty: 1, price: 480 }];
let logoData = '';
let toastTimer;

function escapeHtml(value) { return String(value ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]); }
function moneyInput(value) { const n = Number(String(value).replace(',', '.')); return Number.isFinite(n) && n >= 0 ? n : 0; }
function renderEditor() {
  $('#items-editor').innerHTML = items.map((item, i) => `<div class="item-edit" data-index="${i}"><input class="item-name" aria-label="Nome do item ${i + 1}" placeholder="Nome do item" value="${escapeHtml(item.name)}"><input class="item-qty" aria-label="Quantidade do item ${i + 1}" type="number" min="0" step="1" value="${escapeHtml(item.qty)}"><input class="item-price" aria-label="Valor unitário do item ${i + 1}" inputmode="decimal" placeholder="0,00" value="${Number(item.price).toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}"><button class="remove-item" type="button" aria-label="Remover item ${i + 1}" title="Remover item">×</button></div>`).join('');
  updatePreview();
}
function updatePreview() {
  const val = id => $(`#${id}`).value.trim();
  const company = val('company') || 'Sua empresa';
  const contact = val('contact');
  $('#preview-company').textContent = company;
  $('#preview-contact').textContent = contact || 'Seu contato';
  $('#preview-footer-contact').textContent = contact || company;
  $('#preview-signature').textContent = company;
  $('#preview-client').textContent = val('client') || 'Seu cliente';
  $('#preview-number').textContent = val('quote-number') || 'ORC-001';
  $('#preview-validity').textContent = val('validity') || '—';
  $('#preview-payment').textContent = val('payment') || 'A combinar';
  $('#preview-payment-wrap').hidden = !val('payment');
  const note = val('note');
  $('#preview-note-wrap').hidden = !note;
  $('#preview-note').textContent = note;
  $('#preview-date').textContent = new Intl.DateTimeFormat('pt-BR', { day: '2-digit', month: 'short', year: 'numeric' }).format(new Date()).replace('.', '');
  const total = items.reduce((sum, item) => sum + Math.max(0, Number(item.qty) || 0) * moneyInput(item.price), 0);
  $('#preview-total').textContent = brl.format(total);
  const count = items.filter(i => i.name.trim()).length;
  $('#preview-item-count').textContent = `${count} ${count === 1 ? 'item' : 'itens'}`;
  $('#preview-items').innerHTML = items.map(item => `<div class="quote-line"><div><div class="quote-line-title">${escapeHtml(item.name || 'Novo item')}</div>${item.desc ? `<div class="quote-line-desc">${escapeHtml(item.desc)}</div>` : ''}</div><span class="quote-line-qty">${Number(item.qty) || 0}</span><span class="quote-line-price">${brl.format((Number(item.qty) || 0) * moneyInput(item.price))}</span></div>`).join('');
  const logo = $('#quote-logo');
  logo.innerHTML = logoData ? `<img src="${logoData}" alt="Logo">` : '<span>✳</span>';
}
function showToast(message) { const toast = $('#toast'); toast.textContent = message; toast.classList.add('show'); clearTimeout(toastTimer); toastTimer = setTimeout(() => toast.classList.remove('show'), 2600); }
fields.forEach(id => $(`#${id}`).addEventListener('input', updatePreview));
$('#items-editor').addEventListener('input', event => {
  const row = event.target.closest('.item-edit'); if (!row) return;
  const i = Number(row.dataset.index);
  if (event.target.matches('.item-name')) items[i].name = event.target.value;
  if (event.target.matches('.item-qty')) items[i].qty = Math.max(0, Number(event.target.value) || 0);
  if (event.target.matches('.item-price')) items[i].price = moneyInput(event.target.value);
  updatePreview();
});
$('#items-editor').addEventListener('click', event => {
  const button = event.target.closest('.remove-item'); if (!button) return;
  if (items.length === 1) { showToast('Mantenha pelo menos um item no orçamento.'); return; }
  items.splice(Number(button.closest('.item-edit').dataset.index), 1); renderEditor();
});
$('#add-item').addEventListener('click', () => { items.push({ name: '', desc: '', qty: 1, price: 0 }); renderEditor(); const input = $$('.item-name').at(-1); input.focus(); input.scrollIntoView({ block: 'nearest', behavior: 'smooth' }); });
$('#logo-input').addEventListener('change', event => { const file = event.target.files?.[0]; if (!file) return; if (!file.type.startsWith('image/')) { showToast('Escolha um arquivo de imagem.'); return; } if (file.size > 5 * 1024 * 1024) { showToast('A logo deve ter no máximo 5 MB.'); return; } const reader = new FileReader(); reader.onload = () => { logoData = reader.result; $('#logo-placeholder').hidden = true; $('#logo-preview').hidden = false; $('#logo-preview').src = logoData; updatePreview(); }; reader.readAsDataURL(file); });
const drop = $('#logo-drop');
drop.addEventListener('dragover', e => { e.preventDefault(); drop.classList.add('dragging'); });
drop.addEventListener('dragleave', () => drop.classList.remove('dragging'));
drop.addEventListener('drop', e => { e.preventDefault(); drop.classList.remove('dragging'); const file = e.dataTransfer.files?.[0]; if (file) { const input = $('#logo-input'); const dt = new DataTransfer(); dt.items.add(file); input.files = dt.files; input.dispatchEvent(new Event('change')); } });

function roundRect(ctx, x, y, w, h, r) { ctx.beginPath(); ctx.roundRect(x, y, w, h, r); }
function wrapLines(ctx, text, maxWidth) { const words = String(text).split(/\s+/); const lines = []; let line = ''; for (const word of words) { const test = line ? `${line} ${word}` : word; if (ctx.measureText(test).width > maxWidth && line) { lines.push(line); line = word; } else line = test; } if (line) lines.push(line); return lines; }
async function exportPng() {
  const scale = 2, width = 1080, pad = 66, content = width - pad * 2;
  const canvas = document.createElement('canvas'), ctx = canvas.getContext('2d');
  const company = $('#preview-company').textContent, contact = $('#preview-contact').textContent, client = $('#preview-client').textContent;
  const quoteNo = $('#preview-number').textContent, date = $('#preview-date').textContent, note = $('#note').value.trim();
  const visibleItems = items.length ? items : [{ name: 'Novo item', desc: '', qty: 0, price: 0 }];
  const font = (weight, size, family = 'DM Sans') => `${weight} ${size}px "${family}"`;
  let logo = null; if (logoData) { try { logo = await new Promise((resolve, reject) => { const img = new Image(); img.onload = () => resolve(img); img.onerror = reject; img.src = logoData; }); } catch {} }
  const itemLayouts = [];
  ctx.font = font(400, 19);
  for (const item of visibleItems) { const titleLines = wrapLines(ctx, item.name || 'Novo item', 555); ctx.font = font(400, 16); const descLines = item.desc ? wrapLines(ctx, item.desc, 555) : []; itemLayouts.push({ titleLines, descLines, h: Math.max(86, titleLines.length * 25 + descLines.length * 20 + 36) }); ctx.font = font(400, 19); }
  const itemArea = itemLayouts.reduce((n, item) => n + item.h, 0);
  const noteLines = note ? (ctx.font = font(400, 17), wrapLines(ctx, note, content - 80)) : [];
  const noteHeight = note ? Math.max(70, 31 + noteLines.length * 23) : 0;
  const height = 540 + itemArea + noteHeight + 310;
  canvas.width = width * scale; canvas.height = height * scale; ctx.scale(scale, scale);
  ctx.fillStyle = '#fff'; roundRect(ctx, 0, 0, width, height, 26); ctx.fill();
  const gradient = ctx.createLinearGradient(0, 0, width, 0); gradient.addColorStop(0, '#aa94c2'); gradient.addColorStop(.62, '#d9cae9'); gradient.addColorStop(1, '#f1e6dc'); ctx.fillStyle = gradient; ctx.fillRect(0, 0, width, 10);
  let y = 83;
  ctx.fillStyle = '#f0e9f8'; roundRect(ctx, pad, y, 74, 74, 20); ctx.fill();
  if (logo) { const ratio = Math.min(62 / logo.width, 62 / logo.height); ctx.drawImage(logo, pad + (74 - logo.width * ratio) / 2, y + (74 - logo.height * ratio) / 2, logo.width * ratio, logo.height * ratio); } else { ctx.fillStyle = '#947cab'; ctx.font = font(400, 38); ctx.textAlign = 'center'; ctx.fillText('✳', pad + 37, y + 50); ctx.textAlign = 'left'; }
  ctx.fillStyle = '#302b36'; ctx.font = font(700, 24); ctx.fillText(company, pad + 94, y + 31); ctx.fillStyle = '#939a91'; ctx.font = font(400, 17); ctx.fillText(contact, pad + 94, y + 57);
  ctx.textAlign = 'right'; ctx.fillStyle = '#a0a69d'; ctx.font = font(700, 13); ctx.fillText('ORÇAMENTO', width - pad, y + 27); ctx.fillStyle = '#81708d'; ctx.font = font(700, 17); ctx.fillText(quoteNo, width - pad, y + 52); ctx.textAlign = 'left';
  y += 107; ctx.strokeStyle = '#edf0eb'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(pad, y); ctx.lineTo(width - pad, y); ctx.stroke();
  y += 47; ctx.fillStyle = '#a0a69d'; ctx.font = font(700, 12); ctx.fillText('PREPARADO ESPECIALMENTE PARA', pad, y); ctx.textAlign = 'right'; ctx.fillText('EMITIDO EM', width - pad, y); ctx.textAlign = 'left';
  y += 38; ctx.fillStyle = '#302b36'; ctx.font = font(700, 32, 'Manrope'); ctx.fillText(client, pad, y); ctx.textAlign = 'right'; ctx.fillStyle = '#5a625b'; ctx.font = font(600, 17); ctx.fillText(date, width - pad, y); ctx.textAlign = 'left';
  y += 38; ctx.fillStyle = '#faf8fc'; roundRect(ctx, pad, y, content, 38, [10, 10, 0, 0]); ctx.fill(); ctx.fillStyle = '#9ba198'; ctx.font = font(700, 12); ctx.fillText('DESCRIÇÃO', pad + 20, y + 24); ctx.textAlign = 'center'; ctx.fillText('QTD.', width - pad - 160, y + 24); ctx.textAlign = 'right'; ctx.fillText('VALOR', width - pad - 17, y + 24); ctx.textAlign = 'left'; y += 38;
  let total = 0;
  visibleItems.forEach((item, i) => { const layout = itemLayouts[i]; ctx.strokeStyle = '#f0ecf3'; ctx.beginPath(); ctx.moveTo(pad, y); ctx.lineTo(width - pad, y); ctx.stroke(); const base = y + 27; ctx.fillStyle = '#3c433d'; ctx.font = font(600, 19); layout.titleLines.forEach((line, j) => ctx.fillText(line, pad + 20, base + j * 25)); ctx.fillStyle = '#a1a69f'; ctx.font = font(400, 15); layout.descLines.forEach((line, j) => ctx.fillText(line, pad + 20, base + layout.titleLines.length * 25 + j * 20)); ctx.textAlign = 'center'; ctx.fillStyle = '#727a71'; ctx.font = font(400, 17); ctx.fillText(String(Number(item.qty) || 0), width - pad - 160, base + 4); ctx.textAlign = 'right'; const lineTotal = (Number(item.qty) || 0) * moneyInput(item.price); total += lineTotal; ctx.fillStyle = '#485449'; ctx.font = font(600, 17); ctx.fillText(brl.format(lineTotal), width - pad - 17, base + 4); ctx.textAlign = 'left'; y += layout.h; });
  ctx.strokeStyle = '#edf0eb'; ctx.beginPath(); ctx.moveTo(pad, y); ctx.lineTo(width - pad, y); ctx.stroke(); y += 37; ctx.fillStyle = '#4d574d'; ctx.font = font(600, 17); ctx.fillText('Investimento total', pad + 2, y); ctx.fillStyle = '#a1a69f'; ctx.font = font(400, 14); ctx.fillText(`${visibleItems.length} ${visibleItems.length === 1 ? 'item' : 'itens'}`, pad + 2, y + 23); ctx.textAlign = 'right'; ctx.fillStyle = '#8f73a8'; ctx.font = font(700, 31, 'Manrope'); ctx.fillText(brl.format(total), width - pad - 2, y + 7); ctx.textAlign = 'left'; y += 62;
  ctx.strokeStyle = '#edf0eb'; ctx.beginPath(); ctx.moveTo(pad, y); ctx.lineTo(width - pad, y); ctx.stroke(); y += 33;
  const val = $('#validity').value.trim() || '—', payment = $('#payment').value.trim();
  ctx.fillStyle = '#a0a69d'; ctx.font = font(700, 11); ctx.fillText('PROPOSTA VÁLIDA POR', pad + 28, y); ctx.fillText('FORMA DE PAGAMENTO', pad + 340, y); y += 21; ctx.fillStyle = '#5b635b'; ctx.font = font(600, 16); ctx.fillText(val, pad + 28, y); if (payment) { for (const line of wrapLines(ctx, payment, 415).slice(0, 2)) { ctx.fillText(line, pad + 340, y); y += 21; } } else y += 21;
  y += 13;
  if (note) { ctx.fillStyle = '#faf8fc'; roundRect(ctx, pad, y, content, noteHeight, 9); ctx.fill(); ctx.fillStyle = '#9c87ab'; ctx.font = font(400, 17); ctx.fillText('✳', pad + 17, y + 27); ctx.fillStyle = '#727a70'; ctx.font = font(400, 15); noteLines.forEach((line, i) => ctx.fillText(line, pad + 42, y + 26 + i * 23)); y += noteHeight + 13; }
  ctx.strokeStyle = '#edf0eb'; ctx.beginPath(); ctx.moveTo(pad, y); ctx.lineTo(width - pad, y); ctx.stroke(); y += 28; ctx.fillStyle = '#737b71'; ctx.font = font(600, 16, 'Manrope'); ctx.fillText('Vai ser um prazer fazer parte desse projeto.', pad, y); y += 23; ctx.fillStyle = '#979e95'; ctx.font = font(400, 15, 'Manrope'); ctx.fillText(`Com carinho, ${company}`, pad, y); y += 28; ctx.strokeStyle = '#edf0eb'; ctx.beginPath(); ctx.moveTo(pad, y); ctx.lineTo(width - pad, y); ctx.stroke(); y += 24; ctx.fillStyle = '#a2a79f'; ctx.font = font(400, 13); ctx.fillText(contact, pad, y); ctx.textAlign = 'right'; ctx.fillText('Obrigada por escolher o feito com cuidado  ✳', width - pad, y); ctx.textAlign = 'left';
  const a = document.createElement('a'); a.download = `${(quoteNo || 'orcamento').replace(/[^a-z0-9_-]/gi, '-')}.png`; a.href = canvas.toDataURL('image/png'); a.click(); showToast('Seu orçamento foi exportado como imagem!');
}
$('#export-top').addEventListener('click', exportPng);
$('#export-mobile').addEventListener('click', exportPng);
renderEditor();
