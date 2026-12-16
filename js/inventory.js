function ean13(){const d='200'+Array.from({length:9},()=>Math.floor(Math.random()*10)).join('');let s=0;[...d].forEach((c,i)=>s+=c*(i%2?3:1));return d+(10-s%10)%10}
function bcSvg(code){const s=document.createElementNS('http://www.w3.org/2000/svg','svg');const f=/^\d{13}$/.test(code)?'EAN13':'CODE128';try{JsBarcode(s,code,{format:f,height:60,fontSize:14})}catch{JsBarcode(s,code,{format:'CODE128',height:60})}return s}
VIEW.inventory=async el=>{
  el.innerHTML=`<div class="bar"><input id="q" type="search" placeholder="Search by name or barcode" aria-label="Search products"><button class="btn" id="add">Add product</button><button class="btn ghost" id="csv">Export CSV</button></div><div class="glass tw"><table><thead><tr><th>Product</th><th>Barcode</th><th>Price</th><th>Stock</th><th></th></tr></thead><tbody id="rows"></tbody></table></div>`;
  let all=[];const dlg=$('#dlg');
  const load=async()=>{const{data,error}=await db.from('products').select('*').order('name');if(error)return toast(error.message,1);all=data;draw()};
  const draw=()=>{const q=$('#q').value.toLowerCase(),list=all.filter(p=>p.name.toLowerCase().includes(q)||p.barcode.includes(q)).slice(0,100);
    $('#rows').innerHTML=list.length?list.map(p=>`<tr><td>${esc(p.name)}</td><td>${esc(p.barcode)}</td><td>${peso(p.price)}</td><td class="${p.stock<=p.min_stock?'low':''}">${p.stock===0?'Out of stock':p.stock+' '+esc(p.unit)}</td><td>
    <button class="btn ghost sm" data-a="edit" data-id="${p.id}">Edit</button> <button class="btn ghost sm" data-a="code" data-id="${p.id}">Barcode</button> <button class="btn ghost sm" data-a="stock" data-id="${p.id}">Stock</button>${me.role==='admin'?` <button class="btn bad sm" data-a="del" data-id="${p.id}">Delete</button>`:''}</td></tr>`).join(''):'<tr><td colspan="5" class="empty">No products yet. Use “Add product” to create your first one.</td></tr>'};
  const form=p=>{dlg.innerHTML=`<form id="pf"><h3>${p?'Edit':'Add'} product</h3><label>Name<input name="name" required value="${esc(p?.name)}"></label>
  <label>Barcode<input name="barcode" required value="${esc(p?.barcode||ean13())}"></label><button type="button" class="link" id="gen">Generate new barcode</button>
  <label>Brand<input name="brand" value="${esc(p?.brand)}"></label><label>Unit<input name="unit" value="${esc(p?.unit||'pc')}" required></label>
  <label>Purchase price (₱)<input name="cost" type="number" min="0" step="0.01" required value="${p?.cost??''}"></label><label>Selling price (₱)<input name="price" type="number" min="0" step="0.01" required value="${p?.price??''}"></label>
  ${p?'':'<label>Opening stock<input name="stock" type="number" min="0" step="1" value="0"></label>'}<label>Minimum stock<input name="min_stock" type="number" min="0" step="1" required value="${p?.min_stock??5}"></label>
  <label>Expiration date (optional)<input name="expires_on" type="date" value="${p?.expires_on||''}"></label>
  <div class="row"><button type="button" class="btn ghost" id="cx">Cancel</button><button class="btn">Save product</button></div></form>`;dlg.showModal();
    $('#gen').onclick=()=>dlg.querySelector('[name=barcode]').value=ean13();$('#cx').onclick=()=>dlg.close();
    $('#pf').onsubmit=async e=>{e.preventDefault();const f=Object.fromEntries(new FormData(e.target));
      const row={name:f.name.trim(),barcode:f.barcode.trim(),brand:f.brand.trim()||null,unit:f.unit.trim(),cost:+f.cost,price:+f.price,min_stock:parseInt(f.min_stock),expires_on:f.expires_on||null};
      if(!row.name||!row.barcode||!(row.cost>=0)||!(row.price>=0))return toast('Check the name, barcode and prices',1);
      if(row.price<row.cost&&!confirm('Selling price is below purchase price. Save anyway?'))return;
      let r=p?await db.from('products').update(row).eq('id',p.id):await db.from('products').insert(row).select('id').single();
      if(r.error)return toast(r.error.code==='23505'?'That barcode is already assigned to another product':r.error.message,1);
      const open=parseInt(f.stock||0);if(!p&&open>0){const a=await db.rpc('adjust_stock',{pid:r.data.id,delta:open,reason:'Opening stock'});if(a.error)toast(a.error.message,1)}
      dlg.close();toast('Product saved');load()}};
  $('#q').oninput=draw;$('#add').onclick=()=>form();
  $('#csv').onclick=()=>{const h=['name','barcode','brand','unit','cost','price','stock','min_stock','expires_on'];const c=[h.join(',')].concat(all.map(p=>h.map(k=>'"'+String(p[k]??'').replace(/"/g,'""')+'"').join(',')));
    const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([c.join('\n')],{type:'text/csv'}));a.download='inventory.csv';a.click()};
  $('#rows').onclick=async e=>{const b=e.target.closest('button');if(!b)return;const p=all.find(x=>x.id==b.dataset.id);
    if(b.dataset.a==='edit')form(p);
    if(b.dataset.a==='code'){dlg.innerHTML=`<h3>${esc(p.name)}</h3><div id="bc" style="background:#fff;padding:8px;border-radius:8px"></div><div class="row"><button class="btn ghost" id="cx">Close</button><button class="btn" id="pr">Print label</button></div>`;$('#bc').append(bcSvg(p.barcode));dlg.showModal();$('#cx').onclick=()=>dlg.close();
      $('#pr').onclick=()=>printHTML(`<body style="font:14px sans-serif;text-align:center">${esc(p.name)} · ${peso(p.price)}<br>${$('#bc').innerHTML}</body>`)}
    if(b.dataset.a==='stock'){const d=parseInt(prompt(`Change in stock for ${p.name} (use a minus for removals, e.g. -3)`));if(!d)return;const r=prompt('Reason (damaged, expired, missing, correction…)');if(!r||!r.trim())return toast('A reason is required',1);
      const x=await db.rpc('adjust_stock',{pid:p.id,delta:d,reason:r.trim()});x.error?toast(x.error.message,1):(toast('Stock updated'),load())}
    if(b.dataset.a==='del'&&confirm(`Delete ${p.name}? This cannot be undone.`)){const x=await db.from('products').delete().eq('id',p.id);x.error?toast(x.error.message,1):(toast('Product deleted'),load())}};
  load();
};
