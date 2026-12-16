const $=s=>document.querySelector(s);
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const peso=n=>'₱'+Number(n||0).toLocaleString('en-PH',{minimumFractionDigits:2,maximumFractionDigits:2});
function toast(m,bad){const t=document.createElement('div');t.className='toast'+(bad?' bad':'');t.textContent=m;t.setAttribute('role','status');document.body.append(t);setTimeout(()=>t.remove(),3500)}
function printHTML(h){const w=window.open('','_blank');if(!w)return toast('Allow pop-ups to print',1);w.document.write(h);w.document.close();w.focus();w.print()}
let me;const VIEW={};
const NAV=[['dashboard','Dashboard',['admin','cashier','inventory']],['inventory','Inventory',['admin','inventory']],['pos','Sales / POS',['admin','cashier']]];
async function go(v){
  const n=NAV.find(x=>x[0]===v);if(!n||!n[2].includes(me.role))v='dashboard';
  $('#title').textContent=NAV.find(x=>x[0]===v)[1];
  document.querySelectorAll('#nav button').forEach(b=>b.classList.toggle('on',b.dataset.v===v));
  $('#side').classList.remove('open');$('#view').innerHTML='<p class="muted">Loading…</p>';
  try{await VIEW[v]($('#view'))}catch(e){console.error(e);$('#view').innerHTML='<p class="empty">Could not load this page: '+esc(e.message)+'</p>'}
}
async function enter(user){
  const{data,error}=await db.from('profiles').select('*').eq('id',user.id).single();
  if(error){toast('Account profile not found',1);return}
  me=data;$('#login').hidden=true;$('#app').hidden=false;$('#who').textContent=(me.full_name||user.email)+' · '+me.role;
  $('#nav').innerHTML=NAV.filter(n=>n[2].includes(me.role)).map(n=>`<button data-v="${n[0]}">${n[1]}</button>`).join('');go('dashboard');
}
async function boot(){
  if(CFG.url.startsWith('YOUR_')){document.body.innerHTML='<p style="padding:24px">Add your Supabase URL and publishable key in js/config.js (see README).</p>';return}
  db.auth.onAuthStateChange((ev)=>{if(ev==='PASSWORD_RECOVERY'){const p=prompt('Enter a new password (at least 6 characters)');if(p&&p.length>=6)db.auth.updateUser({password:p}).then(r=>toast(r.error?r.error.message:'Password updated',!!r.error))}});
  $('#nav').onclick=e=>e.target.dataset.v&&go(e.target.dataset.v);
  $('#burger').onclick=()=>$('#side').classList.toggle('open');
  $('#out').onclick=async()=>{await db.auth.signOut();location.reload()};
  $('#lf').onsubmit=async e=>{e.preventDefault();const{data,error}=await db.auth.signInWithPassword({email:$('#em').value.trim(),password:$('#pw').value});error?toast(error.message,1):enter(data.user)};
  $('#su').onclick=async()=>{const email=$('#em').value.trim(),password=$('#pw').value;
    if(!email||password.length<6)return toast('Type your email and a password of at least 6 characters first',1);
    const{error}=await db.auth.signUp({email,password});toast(error?error.message:'Account created. Confirm your email if asked, then sign in.',!!error)};
  $('#fp').onclick=async()=>{const em=$('#em').value.trim();if(!em)return toast('Type your email first',1);const{error}=await db.auth.resetPasswordForEmail(em,{redirectTo:location.href.split('#')[0]});toast(error?error.message:'Reset link sent to your email',!!error)};
  setInterval(()=>$('#clock').textContent=new Date().toLocaleString('en-PH',{dateStyle:'medium',timeStyle:'short'}),1000);
  const{data:{session}}=await db.auth.getSession();session?enter(session.user):$('#login').hidden=false;
}
VIEW.dashboard=async el=>{
  const t0=new Date();t0.setHours(0,0,0,0);
  const[p,s]=await Promise.all([db.from('products').select('name,cost,stock,min_stock'),db.from('sales').select('total,sale_items(qty,cost)').gte('created_at',t0.toISOString())]);
  if(p.error||s.error)throw(p.error||s.error);
  const low=p.data.filter(x=>x.stock<=x.min_stock),sales=s.data.reduce((a,x)=>a+Number(x.total),0);
  const cogs=s.data.reduce((a,x)=>a+x.sale_items.reduce((b,i)=>b+i.qty*Number(i.cost),0),0);
  const val=p.data.reduce((a,x)=>a+x.stock*Number(x.cost),0);
  el.innerHTML=`<p class="muted">Welcome, ${esc(me.full_name)}.</p><div class="cards">
  <div class="glass"><span class="muted">Products</span><b>${p.data.length}</b></div>
  <div class="glass"><span class="muted">Sales today</span><b>${peso(sales)}</b></div>
  <div class="glass"><span class="muted">Low or out of stock</span><b>${low.length}</b></div>
  <div class="glass"><span class="muted">Inventory value (at cost)</span><b>${peso(val)}</b></div>
  <div class="glass"><span class="muted">Est. gross profit today</span><b>${peso(sales-cogs)}</b></div></div>
  <div class="glass"><h3>Restock soon</h3>${low.length?'<table>'+low.map(x=>`<tr><td>${esc(x.name)}</td><td class="low">${x.stock} left (min ${x.min_stock})</td></tr>`).join('')+'</table>':'<p class="empty">Everything is above its minimum level.</p>'}</div>`;
};
