VIEW.pos=async el=>{
  const{data:prods,error}=await db.from('products').select('id,name,barcode,price,stock').order('name');if(error)throw error;
  const cart=new Map();
  el.innerHTML=`<div class="pos"><section class="glass"><label>Scanner input<input id="scan" placeholder="Scan a barcode, or type it and press Enter" autocomplete="off"></label><label>Search by name<input id="find" type="search"></label><div id="hits" class="hits"></div></section>
  <section class="glass"><div id="cart" class="tw"></div><label>Discount (₱)<input id="disc" type="number" min="0" step="0.01" value="0"></label>
  <label>Payment method<select id="meth"><option>Cash</option><option>GCash</option><option>Maya</option><option>Other</option></select></label>
  <label>Amount paid (₱)<input id="paid" type="number" min="0" step="0.01"></label><p class="tot">Total <b id="tot"></b> · Change <b id="chg"></b></p><button class="btn" id="pay">Complete sale</button></section></div>`;
  const beep=(f)=>{try{const c=new AudioContext(),o=c.createOscillator();o.frequency.value=f;o.connect(c.destination);o.start();setTimeout(()=>{o.stop();c.close()},120)}catch{}};
  const sub=()=>[...cart.values()].reduce((a,x)=>a+x.p.price*x.q,0);
  const disc=()=>Math.min(Math.max(+$('#disc').value||0,0),sub());
  const render=()=>{const t=sub()-disc(),pd=+$('#paid').value||0;
    $('#cart').innerHTML=cart.size?'<table>'+[...cart.values()].map(({p,q})=>`<tr><td>${esc(p.name)}</td><td><button class="btn ghost sm" data-id="${p.id}" data-d="-1" aria-label="Less">−</button> ${q} <button class="btn ghost sm" data-id="${p.id}" data-d="1" aria-label="More">+</button></td><td>${peso(p.price*q)}</td><td><button class="link" data-id="${p.id}" data-d="0">Remove</button></td></tr>`).join('')+'</table>':'<p class="empty">The cart is empty. Scan a barcode to start.</p>';
    $('#tot').textContent=peso(t);$('#chg').textContent=pd>=t?peso(pd-t):'—'};
  const add=p=>{const cur=cart.get(p.id)?.q||0;if(p.stock<1)return beep(200),toast(p.name+' is out of stock',1);if(cur+1>p.stock)return beep(200),toast('Only '+p.stock+' of '+p.name+' in stock',1);
    cart.set(p.id,{p,q:cur+1});beep(880);render()};
  $('#scan').onkeydown=e=>{if(e.key!=='Enter')return;e.preventDefault();const code=e.target.value.trim();e.target.value='';if(!code)return;
    const p=prods.find(x=>x.barcode===code);p?add(p):(beep(200),toast('No product with barcode '+code,1))};
  $('#find').oninput=e=>{const q=e.target.value.toLowerCase();$('#hits').innerHTML=q?prods.filter(p=>p.name.toLowerCase().includes(q)).slice(0,20).map(p=>`<button data-id="${p.id}"><span>${esc(p.name)}</span><span>${peso(p.price)} · ${p.stock} left</span></button>`).join('')||'<p class="empty">No match</p>':''};
  $('#hits').onclick=e=>{const b=e.target.closest('button');if(b){add(prods.find(p=>p.id==b.dataset.id));$('#scan').focus()}};
  $('#cart').onclick=e=>{const b=e.target.closest('[data-id]');if(!b)return;const id=+b.dataset.id,d=+b.dataset.d,it=cart.get(id);
    if(d===0||it.q+d<1)cart.delete(id);else if(it.q+d<=it.p.stock)it.q+=d;else toast('Not enough stock',1);render();$('#scan').focus()};
  $('#disc').oninput=$('#paid').oninput=render;
  $('#pay').onclick=async()=>{
    const t=sub()-disc(),pd=+$('#paid').value||0;
    if(!cart.size)return toast('Add at least one product',1);if(pd<t)return toast('Amount paid is less than the total',1);
    if(!confirm(`Total ${peso(t)} via ${$('#meth').value}. Complete this sale?`))return;
    const items=[...cart.values()].map(x=>({product_id:x.p.id,qty:x.q}));
    const{data:id,error}=await db.rpc('checkout',{items,discount:disc(),paid:pd,method:$('#meth').value});
    if(error)return toast(error.message,1);
    const lines=[...cart.values()].map(({p,q})=>`<tr><td>${esc(p.name)}</td><td>${q} × ${peso(p.price)}</td><td align="right">${peso(p.price*q)}</td></tr>`).join('');
    printHTML(`<body style="font:13px monospace;width:280px"><h3 style="text-align:center;margin:0">${esc(CFG.store)}</h3><p>Receipt #${id}<br>${new Date().toLocaleString('en-PH')}</p><table width="100%">${lines}</table><hr>Subtotal ${peso(sub())}<br>Discount ${peso(disc())}<br><b>Total ${peso(t)}</b><br>Paid (${esc($('#meth').value)}) ${peso(pd)}<br>Change ${peso(pd-t)}<p style="text-align:center">Salamat po!</p></body>`);
    cart.forEach(({p,q})=>p.stock-=q);cart.clear();$('#paid').value='';$('#disc').value=0;render();toast('Sale recorded');$('#scan').focus()};
  render();$('#scan').focus();
};
