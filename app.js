const sb=supabase.createClient(CFG.URL,CFG.KEY);
const $=s=>document.querySelector(s),$$=s=>[...document.querySelectorAll(s)];
const DEF_STAT=['Tetap (PKWTT)','Kontrak (PKWT)','Harian Lepas','Percobaan','Magang'];let STAT=DEF_STAT,OPTS={},COMP=[],SITES=[],OPTROWS=[];
const MENUS={dashboard:'▦  Dashboard Karyawan',master:'👥  Master PT',input:'➕  Input Karyawan',joiner:'🧑‍💼  Input New Joiner',resign:'🚪  Input Resign',report:'📄  Report (XLSX / CSV)',masteredit:'✏️  Master PT — boleh Edit (CRUD)',users:'🔐  User Management'};
// 41 field sesuai HASFARM Site Employee Database.xlsx — key|label|type|tab (A Kepegawaian, B Pribadi, C Identitas/Pajak/BPJS, D Payroll/Darurat)
const FS=`employee_id|Employee ID / NIK|t|A;nama|Nama Lengkap Karyawan|t|A;departemen|Departemen|t|A;bagian|Bagian/Unit|t|A;jabatan|Jabatan|t|A;grade|Grade|t|A;status_karyawan|Status Karyawan|t|A;tgl_gabung|Tanggal Bergabung|d|A;tgl_akhir_kontrak|Tanggal Berakhir Kontrak|d|A;atasan|Atasan Langsung|t|A;lokasi_kerja|Lokasi Kerja|t|A;status_aktif|Status Aktif|s:,Aktif,Resign|A;tgl_resign|Tanggal Resign|d|A;alasan_resign|Alasan Resign|t|A;masa_kerja|Masa Kerja (Tahun)|t|A;keterangan|Keterangan|t|A;jenis_kelamin|Jenis Kelamin|t|B;tempat_lahir|Tempat Lahir|t|B;tanggal_lahir|Tanggal Lahir|d|B;agama|Agama|t|B;status_nikah|Status Pernikahan|t|B;tanggungan|Jumlah Tanggungan|t|B;alamat|Alamat Domisili|t|B;kota|Kota|t|B;no_hp|No. HP|t|B;email|Email|t|B;pendidikan|Pendidikan Terakhir|t|B;jurusan|Jurusan|t|B;usia|Usia|t|B;kewarganegaraan|Kewarganegaraan|t|B;gol_darah|Golongan Darah|t|B;ukuran_seragam|Ukuran Seragam|t|B;nik_ktp|NIK KTP|t|C;npwp|NPWP|t|C;bpjs_kes|No. BPJS Kesehatan|t|C;bpjs_tk|No. BPJS Ketenagakerjaan|t|C;bank|Bank|t|D;no_rek|No. Rekening|t|D;kontak_darurat|Kontak Darurat|t|D;hub_darurat|Hubungan Kontak Darurat|t|D;no_darurat|No. Kontak Darurat|t|D`.split(';').map(s=>{const[k,l,t,tab]=s.split('|');return{k,l,t,tab}});
const COLS=[{k:'company',l:'Company'},{k:'site',l:'Site'},...FS];
const TABS={A:'A. Kepegawaian',B:'B. Pribadi & Kontak',C:'C. Identitas, Pajak & BPJS',D:'D. Payroll & Darurat'};
const S={prof:null,rows:[],f:{pt:'',site:'',st:'',per:''},charts:{}};
const today=new Date().toISOString().slice(0,10);
const fmt=d=>d?d.split('-').reverse().join('/'):'';
const uniq=a=>[...new Set(a.filter(Boolean))].sort();
const toast=m=>{const t=$('#toast');t.textContent=m;t.style.display='block';setTimeout(()=>t.style.display='none',3500)};
const nrm=s=>String(s||'').toLowerCase().replace(/[^a-z0-9]/g,'');
const isAktif=r=>r.status_aktif==='Aktif';

/* ---------- AUTH ---------- */
$('#lf').onsubmit=async e=>{e.preventDefault();$('#lerr').textContent='';
  const{error}=await sb.auth.signInWithPassword({email:$('#lem').value,password:$('#lpw').value});
  if(error)$('#lerr').textContent='Email atau password salah.';else boot()};
$('#out').onclick=async()=>{await sb.auth.signOut();location.reload()};
async function boot(){
  const{data:{session}}=await sb.auth.getSession();if(!session)return;
  const{data:p}=await sb.from('profiles').select('*').eq('id',session.user.id).single();
  if(!p||!p.active){await sb.auth.signOut();$('#lerr').textContent='Akun tidak aktif.';return}
  S.prof=p;S.menus=p.is_admin?Object.keys(MENUS):p.menus;
  $('#login').hidden=true;$('#app').hidden=false;
  $('#who').textContent=`${p.nama||p.email}${p.is_admin?' (Admin)':''}`;
  $('#hsub').innerHTML=`Tanggal Acuan: <b>${fmt(today)}</b> · Master Aktif Bersih (41 Field)`;
  $('#nav').innerHTML=S.menus.filter(m=>MENUS[m]&&m!=='masteredit').map(m=>`<a data-m="${m}">${MENUS[m]}</a>`).join('');
  $$('#nav a').forEach(a=>a.onclick=()=>go(a.dataset.m));
  await load();await loadMaster();go(S.menus.find(m=>m!=='masteredit'));
}
async function load(){let all=[],i=0;
  while(true){const{data,error}=await sb.from('employees').select('*').range(i,i+999);
    if(error){toast(error.message);break}all=all.concat(data);if(data.length<1000)break;i+=1000}
  S.rows=all}
function go(m){$$('#nav a').forEach(a=>a.classList.toggle('on',a.dataset.m===m));
  ({dashboard:vDash,master:vMaster,input:()=>vEntry('input'),joiner:()=>vEntry('joiner'),resign:()=>vEntry('resign'),report:vReport,users:vUsers})[m]()}
const hero=(k,t,d,mode)=>`<div class="hero"><div><small>${k}</small><h2>${t}</h2><p>${d}</p></div>${mode?`<div class="seg"><button class="${mode==='single'?'on':''}" id="sg1">Single Entry</button><button class="${mode==='bulk'?'on':''}" id="sg2">Bulk Upload (Excel/CSV)</button></div>`:''}</div>`;
const opts=(a,v,all)=>(all?`<option value="">${all}</option>`:'')+a.map(x=>`<option ${x===v?'selected':''}>${x}</option>`).join('');

/* ---------- HELPERS ---------- */
function ageYears(d,to=today){if(!d)return'';return((new Date(to)-new Date(d))/31557600000).toFixed(1)}
function normStatus(v){const s=String(v||'').toLowerCase();if(!s)return'';
  const ex=STAT.find(x=>nrm(x)===nrm(s));if(ex)return ex;const by=re=>STAT.find(x=>re.test(x.toLowerCase()))||null;
  if(/pkwtt|tetap/.test(s))return by(/pkwtt|tetap/);if(/harian|lepas/.test(s))return by(/harian/);
  if(/pkwt|kontrak/.test(s))return STAT.find(x=>/pkwt|kontrak/i.test(x)&&!/pkwtt/i.test(x))||null;
  if(/percobaan|probation/.test(s))return by(/percobaan/);if(/magang|intern/.test(s))return by(/magang/);return null}
function toISO(v){if(v==null||v==='')return null;if(v instanceof Date)return new Date(v.getTime()-v.getTimezoneOffset()*6e4).toISOString().slice(0,10);
  const s=String(v).trim();let m=s.match(/^(\d{1,2})[\/\-.](\d{1,2})[\/\-.](\d{4})$/);if(m)return`${m[3]}-${m[2].padStart(2,'0')}-${m[1].padStart(2,'0')}`;
  m=s.match(/^\d{4}-\d{2}-\d{2}/);return m?m[0]:'INVALID'}
function finalize(r){FS.forEach(f=>{if(r[f.k]===''||r[f.k]==null)r[f.k]=null});
  if(r.status_aktif!=='Resign')r.status_aktif=r.tgl_gabung&&r.tgl_gabung>today?'Scheduled Join':'Aktif';
  r.usia=r.tanggal_lahir?String(Math.floor(ageYears(r.tanggal_lahir))):r.usia;
  r.masa_kerja=r.tgl_gabung?ageYears(r.tgl_gabung,r.tgl_resign||today):r.masa_kerja;
  r.kewarganegaraan=r.kewarganegaraan||'WNI';r.updated_at=new Date().toISOString();return r}
async function upsert(rows,batch){
  for(let i=0;i<rows.length;i+=500){const ch=rows.slice(i,i+500).map(r=>({...r,batch_id:batch}));
    const{error}=await sb.from('employees').upsert(ch,{onConflict:'company,employee_id'});if(error)throw error}}
const logMv=(rows,jenis,batch)=>sb.from('movements').insert(rows.map(r=>({employee_id:r.employee_id,nama:r.nama,company:r.company,site:r.site,jenis,
  tgl_efektif:jenis==='JOIN'?r.tgl_gabung:r.tgl_resign,alasan:r.alasan_resign,departemen:r.departemen,jabatan:r.jabatan,batch_id:batch})));
function dl(rows,cols,name,type){const aoa=[cols.map(c=>c.l),...rows.map(r=>cols.map(c=>/^tg|tanggal/.test(c.k)?fmt(r[c.k]):(r[c.k]??'')))];
  const wb=XLSX.utils.book_new();XLSX.utils.book_append_sheet(wb,XLSX.utils.aoa_to_sheet(aoa),'DATA');XLSX.writeFile(wb,`${name}.${type}`,{bookType:type==='csv'?'csv':'xlsx'})}
function table(rows,cols,lim=300){return`<div class="tw"><table><thead><tr><th>#</th>${cols.map(c=>`<th>${c.l}</th>`).join('')}</tr></thead><tbody>${rows.slice(0,lim).map((r,i)=>`<tr><td>${i+1}</td>${cols.map(c=>`<td>${/^tg|tanggal/.test(c.k)?fmt(r[c.k]):(r[c.k]??'')}</td>`).join('')}</tr>`).join('')}</tbody></table></div>${rows.length>lim?`<small>Menampilkan ${lim} dari ${rows.length} baris — gunakan Report untuk data lengkap.</small>`:''}`}
const mkSelect=(id,list,v,all)=>`<select id="${id}">${opts(list,v,all)}</select>`;

/* ---------- DASHBOARD ---------- */
function periods(){const out=[];let s=new Date(CFG.PERIOD_START),i=1;while(s<=new Date(today)){const e=new Date(s);e.setDate(e.getDate()+13);
  out.push({n:i,s:s.toISOString().slice(0,10),e:e.toISOString().slice(0,10)});s=new Date(e);s.setDate(s.getDate()+1);i++}return out}
function vDash(){const P=periods();
  $('#main').innerHTML=`<div class="dash"><div class="filters">
  <label>Perusahaan (PT)<select id="fpt"></select></label><label>Site<select id="fsite"></select></label>
  <label>Status Karyawan<select id="fst"></select></label>
  <label>Periode (14 hari)<select id="fper"><option value="">Saat ini (${fmt(today)})</option>${P.slice().reverse().map(p=>`<option value="${p.n}">P${p.n}: ${fmt(p.s)} – ${fmt(p.e)}</option>`).join('')}</select></label>
  <div class="bar" style="margin:0"><button class="btn" id="tgl">▤ Tabel Detail</button><button class="btn pri" id="dx">XLSX</button><button class="btn" id="dc">CSV</button></div></div>
  <div class="kpis" id="kpis"></div><div class="pills" id="pills"></div>
  <div class="charts" id="charts">${['c1:Status per PT (Stacked)','c2:Distribusi Aktif per PT','c3:Komposisi Status Karyawan','c4:Tren Headcount','c5:Join vs Resign per Periode'].map(x=>{const[i,t]=x.split(':');return`<div class="cc"><h4>${t}</h4><div><canvas id="${i}"></canvas></div></div>`}).join('')}
  <div class="cc"><h4>Kontrak Berakhir ≤ 60 Hari</h4><div id="c6"></div></div></div>
  <div id="dtl" hidden></div></div>`;
  const f=S.f;const refill=()=>{$('#fpt').innerHTML=opts(uniq(S.rows.map(r=>r.company)),f.pt,'Semua PT');
    $('#fsite').innerHTML=opts(uniq(S.rows.filter(r=>!f.pt||r.company===f.pt).map(r=>r.site)),f.site,'Semua Site');
    $('#fst').innerHTML=opts(STAT,f.st,'Semua Status');$('#fper').value=f.per};
  refill();['fpt','fsite','fst','fper'].forEach(id=>$('#'+id).onchange=e=>{f[{fpt:'pt',fsite:'site',fst:'st',fper:'per'}[id]]=e.target.value;if(id==='fpt')f.site='';refill();drawDash(P)});
  $('#tgl').onclick=()=>{const d=$('#dtl'),h=d.hidden;d.hidden=!h;$('#charts').hidden=h;$('#tgl').textContent=h?'▦ Kembali ke Chart':'▤ Tabel Detail'};
  $('#dx').onclick=()=>dl(S.cur,COLS,'HASFARM_Dashboard_'+today,'xlsx');$('#dc').onclick=()=>dl(S.cur,COLS,'HASFARM_Dashboard_'+today,'csv');
  drawDash(P)}
function drawDash(P){const f=S.f,per=P.find(p=>String(p.n)===String(f.per));const asOf=per?per.e:today;
  const base=S.rows.filter(r=>(!f.pt||r.company===f.pt)&&(!f.site||r.site===f.site));
  const act=(r,d)=>r.tgl_gabung&&r.tgl_gabung<=d&&(!r.tgl_resign||r.tgl_resign>d);
  const A=base.filter(r=>act(r,asOf)),AF=A.filter(r=>!f.st||r.status_karyawan===f.st);S.cur=AF;
  const inP=d=>per?d>=per.s&&d<=per.e:(P.length&&d>=P[P.length-1].s&&d<=today);
  const j=base.filter(r=>r.tgl_gabung&&inP(r.tgl_gabung)).length,rs=base.filter(r=>r.tgl_resign&&inP(r.tgl_resign)).length;
  const in60=new Date(asOf);in60.setDate(in60.getDate()+60);const lim=in60.toISOString().slice(0,10);
  const exp=AF.filter(r=>r.tgl_akhir_kontrak&&r.tgl_akhir_kontrak>=asOf&&r.tgl_akhir_kontrak<=lim).sort((a,b)=>a.tgl_akhir_kontrak.localeCompare(b.tgl_akhir_kontrak));
  const cnt=s=>A.filter(r=>r.status_karyawan===s).length;
  $('#kpis').innerHTML=[['Headcount Aktif',AF.length],['Tetap (PKWTT)',cnt(STAT.find(x=>/pkwtt|tetap/i.test(x)))],['Kontrak (PKWT)',cnt(STAT.find(x=>/pkwt|kontrak/i.test(x)&&!/pkwtt/i.test(x)))],['Join Periode',j],['Resign Periode',rs],['Turnover Periode',(A.length?rs/A.length*100:0).toFixed(1)+'%']].map(([l,v])=>`<div class="kpi"><small>${l}</small><b>${v}</b></div>`).join('');
  $('#pills').innerHTML=`<span class="pill ${f.st?'':'on'}" data-s="">Semua ${A.length}</span>`+STAT.map(s=>`<span class="pill ${f.st===s?'on':''}" data-s="${s}">${s} ${cnt(s)}</span>`).join('');
  $$('.pill').forEach(p=>p.onclick=()=>{f.st=p.dataset.s;$('#fst').value=f.st;drawDash(P)});
  const col=['#1f5a3f','#3b9e6a','#e8622a','#f0b429','#5b8def','#8e44ad','#16a085','#7f8c8d'],pts=uniq(A.map(r=>r.company));
  const mk=(id,cfg)=>{S.charts[id]?.destroy();cfg.options={maintainAspectRatio:false,responsive:true,plugins:{legend:{labels:{boxWidth:10,font:{size:10}}}},...cfg.options};S.charts[id]=new Chart($('#'+id),cfg)};
  mk('c1',{type:'bar',data:{labels:pts,datasets:STAT.map((s,i)=>({label:s,backgroundColor:col[i],data:pts.map(p=>A.filter(r=>r.company===p&&r.status_karyawan===s).length)}))},options:{scales:{x:{stacked:true},y:{stacked:true}}}});
  mk('c2',{type:'doughnut',data:{labels:pts,datasets:[{data:pts.map(p=>AF.filter(r=>r.company===p).length),backgroundColor:col}]},options:{plugins:{legend:{position:'right',labels:{boxWidth:10,font:{size:10}}}}}});
  mk('c3',{type:'bar',data:{labels:STAT,datasets:[{data:STAT.map(cnt),backgroundColor:col}]},options:{indexAxis:'y',plugins:{legend:{display:false}},onClick:(e,el)=>{if(el[0]){f.st=STAT[el[0].index];$('#fst').value=f.st;drawDash(P)}}}});
  const last=P.slice(-12);
  mk('c4',{type:'line',data:{labels:last.map(p=>'P'+p.n),datasets:[{label:'Headcount',data:last.map(p=>base.filter(r=>act(r,p.e)&&(!f.st||r.status_karyawan===f.st)).length),fill:true,borderColor:'#1f5a3f',backgroundColor:'#3b9e6a55',tension:.3}]}});
  mk('c5',{type:'bar',data:{labels:last.map(p=>'P'+p.n),datasets:[{label:'Join',backgroundColor:'#3b9e6a',data:last.map(p=>base.filter(r=>r.tgl_gabung>=p.s&&r.tgl_gabung<=p.e).length)},{label:'Resign',backgroundColor:'#e8622a',data:last.map(p=>base.filter(r=>r.tgl_resign>=p.s&&r.tgl_resign<=p.e).length)}]}});
  $('#c6').innerHTML=exp.length?`<table>${exp.slice(0,30).map(r=>`<tr><td>${r.nama}</td><td>${r.site}</td><td>${fmt(r.tgl_akhir_kontrak)}</td></tr>`).join('')}</table>`:'<small>Tidak ada.</small>';
  $('#dtl').innerHTML=table(AF,COLS)}

/* ---------- MASTER AKTIF ---------- */
function vActive(){$('#mbody').innerHTML=
  `<div class="grid4" style="margin-bottom:10px"><select id="mpt"></select><select id="msite"></select><input id="mq" placeholder="🔍 Cari nama / ID / NIK KTP / jabatan"><b id="mcnt" style="align-self:center"></b></div><div id="mt"></div>`;
  const f={pt:'',site:'',q:''};const draw=()=>{
    $('#mpt').innerHTML=opts(uniq(S.rows.map(r=>r.company)),f.pt,'Semua PT');$('#msite').innerHTML=opts(uniq(S.rows.filter(r=>!f.pt||r.company===f.pt).map(r=>r.site)),f.site,'Semua Site');
    const q=f.q.toLowerCase();const d=S.rows.filter(r=>isAktif(r)&&(!f.pt||r.company===f.pt)&&(!f.site||r.site===f.site)&&(!q||[r.nama,r.employee_id,r.nik_ktp,r.jabatan,r.departemen].join(' ').toLowerCase().includes(q)));
    $('#mcnt').textContent=d.length+' karyawan aktif';$('#mt').innerHTML=table(d,COLS,200)};
  draw();$('#mpt').onchange=e=>{f.pt=e.target.value;f.site='';draw()};$('#msite').onchange=e=>{f.site=e.target.value;draw()};
  $('#mq').oninput=e=>{f.q=e.target.value;clearTimeout(S.t);S.t=setTimeout(()=>{const v=$('#mq').value;draw();$('#mq').value=v;$('#mq').focus()},250)}}

/* ---------- INPUT (single / bulk) ---------- */
const TITLES={input:['INPUT DATA','Input Karyawan','Tambah/ubah data master karyawan. Status aktif ditentukan otomatis dari Tanggal Bergabung.'],
  joiner:[`EFFECTIVE DATE RULE • ${fmt(today)}`,'Input New Joiner',`Tanggal Bergabung wajib diisi; baris setelah ${fmt(today)} ditandai Scheduled Join.`],
  resign:['RESIGN','Input Karyawan Resign','Isi 1 field (Employee ID atau NIK KTP) — detail karyawan terisi otomatis.']};
function vEntry(mode,sub='single'){const[k,t,d]=TITLES[mode];$('#main').innerHTML=hero(k,t,d,sub)+`<div class="card" id="box"></div>`;
  $('#sg1').onclick=()=>vEntry(mode,'single');$('#sg2').onclick=()=>vEntry(mode,'bulk');
  sub==='single'?(mode==='resign'?formResign():formEmp(mode)):bulkUI(mode)}
function formEmp(mode){const tabs=Object.entries(TABS);
  $('#box').innerHTML=`<datalist id="dls"></datalist>
  <div class="tabs">${tabs.map(([k,v],i)=>`<a data-t="${k}" class="${i?'':'on'}">${v}</a>`).join('')}</div>
  ${tabs.map(([k],i)=>`<div class="grid3" data-p="${k}" ${i?'hidden':''}>${k==='A'?`<label>Company / PT *<select id="f_company">${(COMP.length?COMP.filter(c=>c.active).map(c=>c.name):CFG.COMPANIES).map(x=>`<option>${x}</option>`).join('')}</select></label><label>Site / Kebun *<input id="f_site" list="dls"></label><span></span>`:''}
  ${FS.filter(f=>f.tab===k).map(f=>{const req=['employee_id','nama'].includes(f.k)||(mode==='joiner'&&f.k==='tgl_gabung');
    const inp=f.t==='d'?`<input type="date" id="f_${f.k}">`:f.t.startsWith('s:')?`<select id="f_${f.k}">${f.t.slice(2).split(',').map(o=>`<option>${o}</option>`).join('')}</select>`:OPTS[f.k]?.length?`<select id="f_${f.k}"><option></option>${OPTS[f.k].map(o=>`<option>${o}</option>`).join('')}</select>`:`<input id="f_${f.k}">`;
    return`<label>${f.l}${req?' *':''}${inp}</label>`}).join('')}</div>`).join('')}
  <div class="bar"><small>ⓘ Seluruh 41 field selaras dengan HASFARM Site Employee Database.xlsx</small><span class="sp"></span><button class="btn" id="rst">Reset</button><button class="btn pri" id="sv">Simpan ${mode==='joiner'?'New Joiner':'Karyawan'}</button></div>`;
  $$('.tabs a').forEach(a=>a.onclick=()=>{$$('.tabs a').forEach(x=>x.classList.toggle('on',x===a));$$('[data-p]').forEach(p=>p.hidden=p.dataset.p!==a.dataset.t)});
  const fillSites=()=>{$('#dls').innerHTML=SITES.filter(x=>x.active&&x.company===$('#f_company').value).map(x=>`<option value="${x.name}">`).join('')};$('#f_company').onchange=()=>{fillSites();$('#f_site').value=''};
  const reset=()=>{$$('#box input,#box select').forEach(i=>i.value='');$('#f_status_karyawan').value=STAT.find(x=>/pkwt|kontrak/i.test(x)&&!/pkwtt/i.test(x))||'';$('#f_kewarganegaraan').value='WNI';if(mode==='joiner')$('#f_tgl_gabung').value=today;$('#f_company').selectedIndex=0;fillSites();$('#f_site').value=($('#dls').firstChild||{}).value||''};
  reset();$('#rst').onclick=reset;
  $('#sv').onclick=async()=>{const r={company:$('#f_company').value.trim(),site:$('#f_site').value.trim()};FS.forEach(f=>r[f.k]=$('#f_'+f.k).value.trim());
    if(!r.company||!r.site||!r.employee_id||!r.nama||(mode==='joiner'&&!r.tgl_gabung))return toast('Lengkapi field bertanda *');
    if(r.status_aktif==='')r.status_aktif=null;finalize(r);const b=mode+'-'+Date.now();
    try{await upsert([r],b);if(mode==='joiner'||r.tgl_gabung)await logMv([r],'JOIN',b);await load();toast('Tersimpan'+(r.status_aktif==='Scheduled Join'?' (Scheduled Join)':''));reset()}catch(e){toast(e.message)}}}
function formResign(){$('#box').innerHTML=`<div class="grid3"><label>Employee ID atau NIK KTP *<input id="rk" placeholder="cth: HF-1025 / 3201xxxxxxxxxxxx"></label><button class="btn pri" id="rs" style="align-self:end">Cari</button></div><div id="rres"></div>`;
  const find=()=>{const q=$('#rk').value.trim();if(!q)return;const m=S.rows.filter(r=>isAktif(r)&&(r.employee_id===q||r.nik_ktp===q));
    if(!m.length)return $('#rres').innerHTML='<p class="err">Tidak ditemukan di Master Aktif.</p>';
    $('#rres').innerHTML=(m.length>1?`<p><b>NIK ini cocok di ${m.length} PT — pilih salah satu:</b></p>`+m.map((r,i)=>`<label class="opt"><input type="radio" name="pick" value="${i}" ${i?'':'checked'}>${r.nama} — ${r.company} / ${r.site} (${r.employee_id})</label>`).join(''):'')+`<div id="det"></div>
    <div class="grid3"><label>Tanggal Resign *<input type="date" id="rtg" value="${today}"></label><label>Alasan Resign<input id="ral"></label><button class="btn pri" id="rsv" style="align-self:end">Simpan Resign</button></div>`;
    const show=()=>{const r=m[+($('input[name=pick]:checked')?.value||0)];S.pick=r;$('#det').innerHTML=`<div class="grid3" style="margin:10px 0">${COLS.filter(c=>r[c.k]).slice(0,18).map(c=>`<div><small>${c.l}</small><br><b>${/^tg|tanggal/.test(c.k)?fmt(r[c.k]):r[c.k]}</b></div>`).join('')}</div>`};
    show();$$('input[name=pick]').forEach(i=>i.onchange=show);
    $('#rsv').onclick=async()=>{const r={...S.pick,status_aktif:'Resign',tgl_resign:$('#rtg').value,alasan_resign:$('#ral').value};if(!r.tgl_resign)return toast('Isi tanggal resign');
      r.masa_kerja=ageYears(r.tgl_gabung,r.tgl_resign);const b='resign-'+Date.now();
      try{await upsert([r],b);await logMv([r],'RESIGN',b);await load();toast('Resign tersimpan — keluar dari Master Aktif');$('#rres').innerHTML='';$('#rk').value=''}catch(e){toast(e.message)}}};
  $('#rs').onclick=find;$('#rk').onkeydown=e=>e.key==='Enter'&&find()}

/* ---------- BULK UPLOAD ---------- */
const ALIAS={employeeid:'employee_id',nik:'employee_id',nama:'nama',namalengkapkaryawan:'nama',pt:'company',tanggalberakhirkontrak:'tgl_akhir_kontrak',tanggalakhirkontrak:'tgl_akhir_kontrak',tanggalbergabung:'tgl_gabung',kebun:'site',nikktp:'nik_ktp',tanggalresign:'tgl_resign',alasan:'alasan_resign',alasanresign:'alasan_resign',
  ...Object.fromEntries(COLS.map(c=>[nrm(c.l),c.k])),company:'company',site:'site'};
function bulkUI(mode){$('#box').innerHTML=`<div class="bar" style="margin:0 0 12px"><button class="btn" id="tpl">⬇ Unduh Template</button><input type="file" id="fl" accept=".xlsx,.xls,.csv" style="width:auto"><span class="sp"></span></div><div id="stg"></div>`;
  $('#tpl').onclick=()=>{const c=mode==='resign'?[{l:'Employee ID'},{l:'NIK KTP'},{l:'Company'},{l:'Tanggal Resign'},{l:'Alasan Resign'}]:COLS;
    const wb=XLSX.utils.book_new();XLSX.utils.book_append_sheet(wb,XLSX.utils.aoa_to_sheet([c.map(x=>x.l)]),'TEMPLATE');XLSX.writeFile(wb,`Template_${mode}.xlsx`)};
  $('#fl').onchange=async e=>{const f=e.target.files[0];if(!f)return;const wb=XLSX.read(await f.arrayBuffer(),{cellDates:true});
    const raw=XLSX.utils.sheet_to_json(wb.Sheets[wb.SheetNames[0]],{defval:''});
    const rows=raw.map(o=>{const r={};for(const[h,v]of Object.entries(o)){const k=ALIAS[nrm(h)];if(k)r[k]=v instanceof Date?toISO(v):String(v).trim()}return r});
    stage(rows,mode)}}
function stage(rows,mode){const seen=new Set(),dbKey=new Set(S.rows.map(r=>r.company+'|'+r.employee_id));
  const out=rows.map((r,i)=>{const e=[],w=[];let st='Valid',rv=false;
    ['tanggal_lahir','tgl_gabung','tgl_akhir_kontrak','tgl_resign'].forEach(k=>{if(r[k]!==undefined&&r[k]!==''){r[k]=toISO(r[k]);if(r[k]==='INVALID'){e.push('Format tanggal '+k);r[k]=null}}});
    if(mode==='resign'){const q=r.employee_id||r.nik_ktp;if(!q)e.push('ID/NIK kosong');
      const m=S.rows.filter(x=>isAktif(x)&&(x.employee_id===r.employee_id||(r.nik_ktp&&x.nik_ktp===r.nik_ktp))&&(!r.company||x.company===r.company));
      if(q&&!m.length)e.push('Tidak ditemukan di master aktif');else if(m.length>1)e.push('Ambigu di '+m.length+' PT — isi Company');else if(m.length){r._m=m[0];r.nama=m[0].nama;r.company=m[0].company;r.site=m[0].site}
      if(!r.tgl_resign)e.push('Tanggal resign wajib')}
    else{['employee_id','nama','company','site'].forEach(k=>{if(!r[k])e.push(k+' kosong')});
      const cm=COMP.find(c=>c.name.toLowerCase()===String(r.company||'').toLowerCase());if(r.company&&COMP.length){if(cm)r.company=cm.name;else e.push('PT belum terdaftar di Master PT')}if(mode==='joiner'&&!r.tgl_gabung)e.push('Tanggal bergabung wajib');
      if(r.status_karyawan){const n=normStatus(r.status_karyawan);if(n===null)e.push('Status karyawan tidak dikenal');else r.status_karyawan=n}else w.push('Status kosong');
      const key=r.company+'|'+r.employee_id;if(seen.has(key))e.push('Duplikat di file');seen.add(key);
      if(dbKey.has(key)){rv=true;w.push('ID sudah ada → akan di-update')}
      if(!r.nik_ktp||String(r.nik_ktp).length!==16)w.push('NIK KTP kosong/≠16 digit');if(!r.jabatan)w.push('Jabatan kosong')}
    st=e.length?'Error':rv?'Review':w.length?'Warning':'Valid';return{r,st,msg:[...e,...w].join('; '),n:i+2}});
  const c=s=>out.filter(o=>o.st===s).length;
  $('#stg').innerHTML=`<div class="pills" style="margin-bottom:8px">${['Valid','Warning','Review','Error'].map(s=>`<span class="tag ${s}">${s}: ${c(s)}</span>`).join('')}</div>
  <div class="tw" style="max-height:40vh"><table><tr><th>Baris</th><th>Status</th><th>ID</th><th>Nama</th><th>PT</th><th>Site</th><th>Catatan</th></tr>${out.slice(0,300).map(o=>`<tr><td>${o.n}</td><td><span class="tag ${o.st}">${o.st}</span></td><td>${o.r.employee_id||''}</td><td>${o.r.nama||''}</td><td>${o.r.company||''}</td><td>${o.r.site||''}</td><td>${o.msg}</td></tr>`).join('')}</table></div>
  <div class="bar"><button class="btn" id="elog" ${c('Error')?'':'disabled'}>⬇ Error Log</button><span class="sp"></span><button class="btn pri" id="cm" ${out.length-c('Error')?'':'disabled'}>Commit ${out.length-c('Error')} baris (batch)</button></div>`;
  $('#elog').onclick=()=>{const wb=XLSX.utils.book_new();XLSX.utils.book_append_sheet(wb,XLSX.utils.aoa_to_sheet([['Baris','Status','Catatan'],...out.filter(o=>o.st==='Error').map(o=>[o.n,o.st,o.msg])]),'ERROR');XLSX.writeFile(wb,'Error_Log.xlsx')};
  $('#cm').onclick=async()=>{const ok=out.filter(o=>o.st!=='Error').map(o=>o.r);const b=mode+'-bulk-'+Date.now();$('#cm').disabled=true;
    try{if(mode==='resign'){const rr=ok.map(r=>({...r._m,status_aktif:'Resign',tgl_resign:r.tgl_resign,alasan_resign:r.alasan_resign||null,masa_kerja:ageYears(r._m.tgl_gabung,r.tgl_resign)}));
        await upsert(rr,b);await logMv(rr,'RESIGN',b)}
      else{const rr=ok.map(r=>{const x={};['company','site',...FS.map(f=>f.k)].forEach(k=>x[k]=r[k]??'');if(x.status_aktif!=='Resign')x.status_aktif='';return finalize(x)});
        await upsert(rr,b);await logMv(rr.filter(r=>r.tgl_gabung),'JOIN',b)}
      await load();toast(`Batch ${b} berhasil (${ok.length} baris)`);$('#stg').innerHTML=''}catch(e){toast(e.message);$('#cm').disabled=false}}}

/* ---------- REPORT ---------- */
function vReport(){$('#main').innerHTML=hero('EXPORT','Report','Tarik data ke Excel (.xlsx) atau .csv sesuai filter.')+`<div class="card"><div class="grid3">
  <label>Dataset<select id="rd"><option value="a">Master Aktif</option><option value="all">Semua Karyawan</option><option value="r">Resign</option><option value="j">Join (periode tanggal)</option></select></label>
  <label>PT<select id="rpt">${opts(uniq(S.rows.map(r=>r.company)),'','Semua PT')}</select></label><label>Site<select id="rsi">${opts(uniq(S.rows.map(r=>r.site)),'','Semua Site')}</select></label>
  <label>Dari Tanggal<input type="date" id="rfr"></label><label>Sampai<input type="date" id="rto"></label><span></span></div>
  <div class="bar"><b id="rc"></b><span class="sp"></span><button class="btn pri" id="rx">⬇ XLSX</button><button class="btn" id="rv">⬇ CSV</button></div></div>`;
  const get=()=>{const d=$('#rd').value,fr=$('#rfr').value,to=$('#rto').value;return S.rows.filter(r=>(!$('#rpt').value||r.company===$('#rpt').value)&&(!$('#rsi').value||r.site===$('#rsi').value)&&
    (d==='all'||(d==='a'&&isAktif(r))||(d==='r'&&r.status_aktif==='Resign'&&(!fr||r.tgl_resign>=fr)&&(!to||r.tgl_resign<=to))||(d==='j'&&(!fr||r.tgl_gabung>=fr)&&(!to||r.tgl_gabung<=to))))};
  const upd=()=>$('#rc').textContent=get().length+' baris';$$('#main select,#main input').forEach(i=>i.onchange=upd);upd();
  $('#rx').onclick=()=>dl(get(),COLS,'HASFARM_Report_'+today,'xlsx');$('#rv').onclick=()=>dl(get(),COLS,'HASFARM_Report_'+today,'csv')}

/* ---------- USER MANAGEMENT ---------- */
async function vUsers(){const{data}=await sb.from('profiles').select('*').order('created_at');
  const chk=(m,u)=>Object.entries(MENUS).map(([k,l])=>`<label class="opt"><input type="checkbox" data-k="${k}" ${u.menus?.includes(k)?'checked':''}>${l.replace(/^\S+\s+/,'')}</label>`).join('');
  $('#main').innerHTML=hero('AKSES','User Management','Atur hak akses menu per user. Centang hanya menu yang boleh dilihat (view-only per menu).')+
  `<div class="card" style="margin-bottom:14px"><h3>Tambah User</h3><div class="grid4"><input id="ue" placeholder="Email"><input id="un" placeholder="Nama"><input id="up" placeholder="Password (min 8)"><label class="opt"><input type="checkbox" id="ua">Admin (semua akses)</label></div>
  <div id="um" class="grid4">${chk('',{menus:['dashboard']})}</div><div class="bar"><button class="btn pri" id="uadd">Buat User</button></div></div>
  ${data.map(u=>`<div class="card" data-u="${u.id}" style="margin-bottom:10px"><b>${u.nama||''}</b> · ${u.email} ${u.is_admin?'<span class="tag Valid">Admin</span>':''}<div class="grid4">${chk('',u)}</div>
  <div class="bar"><label class="opt"><input type="checkbox" class="act" ${u.active?'checked':''}>Aktif</label><span class="sp"></span><button class="btn sm sv">Simpan</button><button class="btn sm pw">Reset Password</button><button class="btn sm dng del">Hapus</button></div></div>`).join('')}`;
  const menus=el=>[...el.querySelectorAll('[data-k]:checked')].map(c=>c.dataset.k);
  $('#uadd').onclick=async()=>{const{error}=await sb.rpc('admin_create_user',{p_email:$('#ue').value,p_pw:$('#up').value,p_nama:$('#un').value,p_menus:menus($('#um')),p_admin:$('#ua').checked});error?toast(error.message):(toast('User dibuat'),vUsers())};
  $$('[data-u]').forEach(c=>{const id=c.dataset.u;
    c.querySelector('.sv').onclick=async()=>{const{error}=await sb.from('profiles').update({menus:menus(c),active:c.querySelector('.act').checked}).eq('id',id);toast(error?error.message:'Tersimpan')};
    c.querySelector('.pw').onclick=async()=>{const p=prompt('Password baru (min 8):');if(p){const{error}=await sb.rpc('admin_set_password',{p_id:id,p_pw:p});toast(error?error.message:'Password diubah')}};
    c.querySelector('.del').onclick=async()=>{if(confirm('Hapus user ini?')){const{error}=await sb.rpc('admin_delete_user',{p_id:id});error?toast(error.message):vUsers()}}})}
/* ---------- MASTER PT: CRUD PT, Site, Opsi Dropdown ---------- */
const can=()=>S.prof.is_admin||S.menus.includes('masteredit');
const OPT_KEYS=['status_karyawan','jenis_kelamin','agama','status_nikah','tanggungan','pendidikan','gol_darah','ukuran_seragam','bank','hub_darurat','kewarganegaraan','alasan_resign','departemen','bagian','jabatan','grade','lokasi_kerja','kota'];
async function loadMaster(){const[c,s,o]=await Promise.all([sb.from('companies').select('*').order('name'),sb.from('sites').select('*').order('name'),sb.from('field_options').select('*').order('sort').order('value')]);
  COMP=c.data||[];SITES=s.data||[];OPTROWS=o.data||[];OPTS={};OPTROWS.forEach(x=>(OPTS[x.field]=OPTS[x.field]||[]).push(x.value));STAT=OPTS.status_karyawan?.length?OPTS.status_karyawan:DEF_STAT}
const reload=async t=>{await Promise.all([loadMaster(),load()]);vMaster(t)};
const run=async(p,t,m)=>{const{error}=await p;if(error)return toast(error.message);toast(m||'Tersimpan');reload(t)};
const ro=()=>can()?'':'<p><small>Mode lihat saja — minta admin memberi hak "Master PT — boleh Edit".</small></p>';
function vMaster(tab='aktif'){const T={aktif:'Karyawan Aktif',pt:'Perusahaan (PT)',site:'Site / Kebun',opt:'Opsi Dropdown'};
  $('#main').innerHTML=hero('DATA MASTER','Master PT & Pengaturan','Kelola daftar PT, site, dan pilihan dropdown yang dipakai di seluruh form. Karyawan resign otomatis keluar dari daftar aktif.')+
  `<div class="tabs">${Object.entries(T).map(([k,v])=>`<a data-t="${k}" class="${k===tab?'on':''}">${v}</a>`).join('')}</div><div id="mbody"></div>`;
  $$('.tabs a').forEach(a=>a.onclick=()=>vMaster(a.dataset.t));({aktif:vActive,pt:vPT,site:vSite,opt:vOpt})[tab]()}
function vPT(){const ed=can(),cnt=n=>S.rows.filter(r=>r.company===n&&isAktif(r)).length;
  $('#mbody').innerHTML=(ed?`<div class="card" style="margin-bottom:12px"><div class="grid4"><input id="pn" placeholder="Nama PT (cth: PT Sinar Equator)"><input id="pk" placeholder="Kode (opsional)"><button class="btn pri" id="pa">+ Tambah PT</button></div></div>`:ro())+
  `<div class="tw"><table><tr><th>Kode</th><th>Nama PT</th><th>Karyawan Aktif</th><th>Status</th>${ed?'<th>Aksi</th>':''}</tr>${COMP.map(c=>`<tr><td>${c.kode||''}</td><td>${c.name}</td><td>${cnt(c.name)}</td><td><span class="tag ${c.active?'Valid':'Warning'}">${c.active?'Aktif':'Nonaktif'}</span></td>${ed?`<td><button class="btn sm" data-a="e" data-i="${c.id}">Edit</button> <button class="btn sm" data-a="t" data-i="${c.id}">${c.active?'Nonaktifkan':'Aktifkan'}</button> <button class="btn sm dng" data-a="d" data-i="${c.id}">Hapus</button></td>`:''}</tr>`).join('')}</table></div>`;
  if(!ed)return;
  $('#pa').onclick=()=>{const n=$('#pn').value.trim();if(!n)return toast('Isi nama PT');run(sb.from('companies').insert({name:n,kode:$('#pk').value.trim()||null}),'pt','PT ditambahkan')};
  $$('#mbody [data-a]').forEach(b=>b.onclick=()=>{const c=COMP.find(x=>x.id===b.dataset.i),a=b.dataset.a;
    if(a==='e'){const n=prompt('Nama PT:',c.name);if(!n)return;const k=prompt('Kode:',c.kode||'');run(sb.rpc('rename_company',{p_old:c.name,p_new:n.trim(),p_kode:k||null}),'pt')}
    else if(a==='t')run(sb.from('companies').update({active:!c.active}).eq('id',c.id),'pt');
    else if(confirm(`Hapus ${c.name}? (ditolak bila masih punya data karyawan)`))run(sb.from('companies').delete().eq('id',c.id),'pt','Dihapus')})}
function vSite(){const ed=can(),f=S.sf||'',cnt=(c,n)=>S.rows.filter(r=>r.company===c&&r.site===n&&isAktif(r)).length;
  $('#mbody').innerHTML=(ed?`<div class="card" style="margin-bottom:12px"><div class="grid4"><select id="sc">${opts(COMP.map(c=>c.name),f)}</select><input id="sn" placeholder="Nama Site / Kebun"><button class="btn pri" id="sa">+ Tambah Site</button></div></div>`:ro())+
  `<div style="margin-bottom:10px;max-width:300px"><select id="sf">${opts(COMP.map(c=>c.name),f,'Semua PT')}</select></div><div class="tw"><table><tr><th>PT</th><th>Site / Kebun</th><th>Karyawan Aktif</th><th>Status</th>${ed?'<th>Aksi</th>':''}</tr>${SITES.filter(x=>!f||x.company===f).map(x=>`<tr><td>${x.company}</td><td>${x.name}</td><td>${cnt(x.company,x.name)}</td><td><span class="tag ${x.active?'Valid':'Warning'}">${x.active?'Aktif':'Nonaktif'}</span></td>${ed?`<td><button class="btn sm" data-a="e" data-i="${x.id}">Edit</button> <button class="btn sm" data-a="t" data-i="${x.id}">${x.active?'Nonaktifkan':'Aktifkan'}</button> <button class="btn sm dng" data-a="d" data-i="${x.id}">Hapus</button></td>`:''}</tr>`).join('')}</table></div>`;
  $('#sf').onchange=e=>{S.sf=e.target.value;vSite()};if(!ed)return;
  $('#sa').onclick=()=>{const n=$('#sn').value.trim(),c=$('#sc').value;if(!n||!c)return toast('Pilih PT & isi nama site');run(sb.from('sites').insert({company:c,name:n}),'site','Site ditambahkan')};
  $$('#mbody [data-a]').forEach(b=>b.onclick=()=>{const x=SITES.find(y=>y.id===b.dataset.i),a=b.dataset.a;
    if(a==='e'){const n=prompt('Nama Site:',x.name);if(n)run(sb.rpc('rename_site',{p_company:x.company,p_old:x.name,p_new:n.trim()}),'site')}
    else if(a==='t')run(sb.from('sites').update({active:!x.active}).eq('id',x.id),'site');
    else if(confirm(`Hapus site ${x.name}? (ditolak bila masih punya data karyawan)`))run(sb.from('sites').delete().eq('id',x.id),'site','Dihapus')})}
function vOpt(){const ed=can(),k=S.ok||'status_karyawan';S.ok=k;const rows=OPTROWS.filter(o=>o.field===k),cnt=v=>S.rows.filter(r=>r[k]===v).length;
  $('#mbody').innerHTML=`<div style="max-width:320px;margin-bottom:10px"><label>Field<select id="of">${OPT_KEYS.map(x=>`<option value="${x}" ${x===k?'selected':''}>${FS.find(f=>f.k===x).l}</option>`).join('')}</select></label></div>`+
  (ed?`<div class="card" style="margin-bottom:12px"><div class="grid4"><input id="ov" placeholder="Pilihan baru"><button class="btn pri" id="oa">+ Tambah Pilihan</button></div></div>`:ro())+
  (k==='status_karyawan'?`<p><small>ⓘ Dashboard mengenali kata kunci Tetap/PKWTT, Kontrak/PKWT, Harian, Percobaan, Magang. Jika mengganti nama, pertahankan istilah tersebut.</small></p>`:'')+
  `<div class="tw"><table><tr><th>Pilihan</th><th>Dipakai (karyawan)</th>${ed?'<th>Aksi</th>':''}</tr>${rows.map(o=>`<tr><td>${o.value}</td><td>${cnt(o.value)}</td>${ed?`<td><button class="btn sm" data-a="e" data-i="${o.id}">Edit</button> <button class="btn sm dng" data-a="d" data-i="${o.id}">Hapus</button></td>`:''}</tr>`).join('')||'<tr><td colspan="3">Belum ada pilihan — field ini berupa isian bebas.</td></tr>'}</table></div>`;
  $('#of').onchange=e=>{S.ok=e.target.value;vOpt()};if(!ed)return;
  $('#oa').onclick=()=>{const v=$('#ov').value.trim();if(!v)return;run(sb.from('field_options').insert({field:k,value:v,sort:rows.length?Math.max(...rows.map(o=>o.sort||0))+1:1}),'opt','Pilihan ditambahkan')};
  $$('#mbody [data-a]').forEach(b=>b.onclick=()=>{const o=OPTROWS.find(x=>x.id===b.dataset.i);
    if(b.dataset.a==='e'){const n=prompt('Ubah pilihan (data karyawan ikut berubah):',o.value);if(n&&n.trim()!==o.value)run(sb.rpc('rename_option',{p_field:k,p_old:o.value,p_new:n.trim()}),'opt')}
    else if(confirm(`Hapus pilihan "${o.value}"? Data karyawan yang sudah memakainya tetap tersimpan.`))run(sb.from('field_options').delete().eq('id',o.id),'opt','Dihapus')})}
boot();
