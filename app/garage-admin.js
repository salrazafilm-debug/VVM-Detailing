'use client';
import { useEffect, useMemo, useRef, useState } from 'react';
import { garageRequest, signOut } from './garage-auth-client';
import { prepareGaragePhoto } from './garage-image';
import { vehicleLabel, preferredGarageVehicleId } from '../server/garage-vehicle';
import { mergeAdminSnapshot, mergeSavedPhoto } from '../server/garage-admin-state';
import { confirmMessage } from '../server/booking-message';

const today = () => new Date().toLocaleDateString('en-CA',{timeZone:'America/New_York'});
function easternDateTime(date, time) {
  const [y,m,d]=date.split('-').map(Number),[hh,mm]=time.split(':').map(Number);
  const target=Date.UTC(y,m-1,d,hh,mm), parts=Object.fromEntries(new Intl.DateTimeFormat('en-US',{timeZone:'America/New_York',year:'numeric',month:'numeric',day:'numeric',hour:'numeric',minute:'numeric',hourCycle:'h23'}).formatToParts(new Date(target)).map(p=>[p.type,p.value]));
  const asUtc=Date.UTC(+parts.year,+parts.month-1,+parts.day,+parts.hour,+parts.minute);
  const result=new Date(target-(asUtc-target));
  const check=Object.fromEntries(new Intl.DateTimeFormat('en-US',{timeZone:'America/New_York',year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',hourCycle:'h23'}).formatToParts(result).map(p=>[p.type,p.value]));
  if(+check.year!==y||+check.month!==m||+check.day!==d||+check.hour!==hh||+check.minute!==mm)throw new Error('That local appointment time does not exist because of the daylight saving time change.');
  return result.toISOString();
}

const fmtDate = d => new Date(d + 'T12:00:00').toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
const easternDay = iso => new Date(iso).toLocaleDateString('en-CA', { timeZone: 'America/New_York' });

// Clients by name, then each vehicle's dates (services and photos) so photos are easy to find by date
function ClientDashboard({ customers, onAddPhoto, busy, vehiclesLoaded }) {
  const [q, setQ] = useState('');
  const list = useMemo(() => customers.filter(c => `${c.display_name || ''} ${c.email || ''}`.toLowerCase().includes(q.trim().toLowerCase())), [customers, q]);
  return <section className="g-panel admin-dash"><p className="g-eyebrow">DASHBOARD</p><h2>Clients</h2>
    <input className="dash-search" placeholder="Search by name or email" value={q} onChange={e => setQ(e.target.value)} aria-label="Search clients"/>
    {list.length === 0 && <p className="g-muted">{q.trim() ? 'No matching clients.' : 'No clients yet.'}</p>}
    {list.map(c => <article className="dash-client" key={c.user_id}>
      <h3>{c.display_name || c.email}</h3><a className="room-link" href={`/garage?client=${encodeURIComponent(c.user_id)}`}>Preview client Garage →</a><p className="g-muted">{c.email}</p>
      {(c.garage_vehicles || []).length === 0 && <p className="g-muted">{vehiclesLoaded?'No vehicles yet.':'Vehicle list unavailable. Refresh to try again.'}</p>}
      {(c.garage_vehicles || []).map(v => {
        const days = {};
        (v.garage_services || []).forEach(s => { (days[s.service_date] = days[s.service_date] || { services: [], photos: [] }).services.push(s.title); });
        (v.garage_photos || []).forEach(p => { const d = easternDay(p.created_at); (days[d] = days[d] || { services: [], photos: [] }).photos.push(p); });
        const keys = Object.keys(days).sort().reverse();
        return <div className="dash-vehicle" key={v.id}>
          <div className="dash-vhead"><b>{vehicleLabel(v)}</b><button type="button" className="g-text-button" disabled={busy} onClick={() => onAddPhoto(c.user_id, v.id)}>+ ADD PHOTOS</button></div>
          {keys.length === 0 && <p className="g-muted">No services or photos yet.</p>}
          {keys.map(d => <div className="dash-day" key={d}>
            <p className="dash-date">{fmtDate(d)}<span>{days[d].services.join(' · ')}</span></p>
            {days[d].photos.length > 0 && <div className="dash-photos">{days[d].photos.map(p => p.url ? <a key={p.id} href={p.url} target="_blank" rel="noopener noreferrer"><img src={p.url} alt={p.caption || 'Vehicle photo'} loading="lazy"/></a> : null)}</div>}
          </div>)}
        </div>;
      })}
    </article>)}
    <p className="g-muted small">Photo dates are the day each photo was added.</p>
  </section>;
}


// Health + protection settings: what the client sees on their Health tab and My Garage
// Gift a detail: sends the client a free Full Factory Reset. They see "Gift waiting for you!" on their Bookings tab.
function GiftPanel({ vehicle, busy, onAction }) {
  const g=vehicle.gift;
  const [from,setFrom]=useState(g?.gift_from||'VVM Details');
  const status=!g?'No gift sent':g.claimed_at?'Claimed and saved by the client':'Waiting for the client to open it';
  return <div className="admin-gift">
    <p className="g-inline-help">{status}{g?` · valid until ${g.expires_at}`:''}. A gift is a free Full Factory Reset (interior and exterior) for this vehicle.</p>
    <label>Gift from (shown on their card)<input value={from} maxLength={40} onChange={e=>setFrom(e.target.value)} placeholder="VVM Details"/></label>
    <div className="admin-status-actions">
      <button type="button" className="g-button" disabled={busy||!vehicle.vehicle_size} onClick={()=>onAction({action:'gift_send',vehicle_id:vehicle.id,from_name:from.trim()},'Gift sent. It waits on their Bookings tab.')}>{g?'Send a new gift':'Send gift'}</button>
      {g&&<button type="button" className="g-button" disabled={busy} onClick={()=>onAction({action:'gift_remove',vehicle_id:vehicle.id},'Gift removed.')}>Remove gift</button>}
    </div>
    {!vehicle.vehicle_size&&<p className="g-inline-help">Set the reset size above first, so the gift is for the right size.</p>}
  </div>;
}

// Discount codes: a code the customer types for dollars off any booking. No client choice; you pick the amount and how many uses.
function DiscountCodes({ codes, busy, onAction }) {
  const [code,setCode]=useState(''),[dollars,setDollars]=useState('40'),[uses,setUses]=useState('1');
  return <details className="g-panel admin-disclosure" open><summary><span>Discount codes<small>Dollars off any booking. The customer types the code.</small></span><b aria-hidden="true">+</b></summary>
    <form className="g-form admin-status" onSubmit={async e=>{e.preventDefault();const d=await onAction({action:'create_discount',code,amount_dollars:dollars,uses_limit:uses},'Code saved.');if(d)setCode('')}}>
      <label>Code<input value={code} maxLength={20} onChange={e=>setCode(e.target.value.toUpperCase())} placeholder="e.g. SAVE$40" autoCapitalize="characters"/></label>
      <label>Dollars off<input type="number" min="1" max="1000" step="1" inputMode="numeric" value={dollars} onChange={e=>setDollars(e.target.value)}/></label>
      <label>How many people can use it<input type="number" min="1" max="1000" step="1" inputMode="numeric" value={uses} onChange={e=>setUses(e.target.value)}/></label>
      <div className="admin-status-actions"><button className="g-button" disabled={busy||!code.trim()}>CREATE CODE</button></div>
    </form>
    {codes.length?<ul className="discount-list">{codes.map(c=><li key={c.code}><div><b>{c.code}</b> <span>${c.amount_cents/100} off</span><small>{c.used} of {c.uses_limit} used{c.used>=c.uses_limit?' · all used':''}{c.active?'':' · off'}</small></div><button type="button" className="g-button" disabled={busy} onClick={()=>onAction({action:'set_discount_active',code:c.code,active:!c.active},c.active?'Code turned off.':'Code turned on.')}>{c.active?'Turn off':'Turn on'}</button></li>)}</ul>:<p className="g-inline-help">No codes yet.</p>}
  </details>;
}

// ---- Bookings tab: every request from the website, in the order you work them ----
const dollarsOf = c => `$${(c / 100).toFixed(c % 100 ? 2 : 0)}`;
const bookingDay = d => new Date(`${d}T12:00:00Z`).toLocaleDateString('en-US',{timeZone:'UTC',weekday:'short',month:'short',day:'numeric'});
const bookingTime = t => { const [h,m]=String(t).split(':').map(Number); return `${((h+11)%12)+1}:${String(m||0).padStart(2,'0')} ${h>=12?'PM':'AM'}`; };

// The client message: the standard confirmation text, with a copy button.
function ClientMessage({ b }) {
  const [copied,setCopied]=useState(false);
  const text=confirmMessage(b);
  async function copy(){
    try{await navigator.clipboard.writeText(text);setCopied(true);setTimeout(()=>setCopied(false),2200)}
    catch{document.getElementById(`msg-${b.id}`)?.select()}
  }
  return <div className="abk-msg">
    <label className="abk-msg-text">Message to copy
      <textarea id={`msg-${b.id}`} rows={9} readOnly value={text} onFocus={e=>e.target.select()}/></label>
    <div className="abk-msg-choices"><button type="button" className="g-button" onClick={copy}>{copied?'COPIED ✓':'COPY MESSAGE'}</button></div>
  </div>;
}

function BookingCard({ b, busy, onAction }) {
  const [showMsg,setShowMsg]=useState(false);
  const set = (status,msg) => onAction({action:'booking_status',booking_id:b.id,status},msg);
  const done = () => onAction({action:'booking_complete',booking_id:b.id});
  return <li className={`abk abk-${b.status}`}>
    <div className="abk-when"><strong>{bookingDay(b.booking_date)}</strong><span>{bookingTime(b.booking_time)}</span></div>
    <div className="abk-main">
      <p className="abk-name"><b>{b.name}</b>{b.gift&&<em className="abk-tag gift">GIFT</em>}{b.drop_off&&<em className="abk-tag">DROP-OFF</em>}{b.garage_user_id&&<em className="abk-tag">GARAGE</em>}{b.referral&&<em className="abk-tag ref">REFERRAL {b.referral.code}{b.referral.from?` · from ${b.referral.from}`:''}</em>}</p>
      <p>{b.vehicles}</p>
      <p className="abk-svc">{b.services}</p>
      {b.address&&<p className="abk-meta">{b.address}</p>}
      <p className="abk-meta">{b.drop_off?'Drop-off':`ZIP ${b.zip||'?'}${b.travel_fee_cents?` · travel ${dollarsOf(b.travel_fee_cents)}`:' · no travel fee'}`}{b.discount_label?` · ${b.discount_label} −${dollarsOf(b.discount_cents)}`:''}{b.total_cents!=null?` · quoted ${dollarsOf(b.total_cents)}`:b.gift?' · free (gift)':' · membership price'}</p>
      <p className="abk-contact">{b.phone?<a href={`tel:${String(b.phone).replace(/\D/g,'')}`}>{b.phone}</a>:'No phone'} · <a href={`mailto:${b.email}`}>{b.email}</a></p>
    </div>
    <div className="abk-actions">
      {b.status==='requested'&&<><button type="button" className="g-button" disabled={busy} onClick={()=>set('confirmed')}>CONFIRM</button><button type="button" className="abk-ghost" disabled={busy} onClick={()=>set('cancelled')}>Cancel</button><button type="button" className="abk-ghost" aria-expanded={showMsg} onClick={()=>setShowMsg(v=>!v)}>{showMsg?'Hide message':'Show message'}</button></>}
      {b.status==='confirmed'&&<><button type="button" className="g-button" disabled={busy} onClick={done}>MARK COMPLETED</button><button type="button" className="abk-ghost" disabled={busy} onClick={()=>set('cancelled')}>Cancel</button></>}
      {b.status==='cancelled'&&<button type="button" className="abk-ghost" disabled={busy} onClick={()=>set('requested')}>Reopen</button>}
      {b.status==='completed'&&(b.review_sent_at?<span className="abk-tag">REVIEW REQUESTED ✓</span>:<button type="button" className="abk-ghost" disabled={busy} onClick={()=>onAction({action:'booking_review',booking_id:b.id})}>Ask for a review</button>)}
    </div>
    {b.status==='requested'&&showMsg&&<ClientMessage b={b}/>}
  </li>;
}

// ---- Homepage tab: the "Our Work" photos. Play around freely; nothing changes on the site until CONFIRM. ----
function AdminHomepage({ active }) {
  const [saved,setSaved]=useState(null),[items,setItems]=useState([]),[busy,setBusy]=useState(false),[msg,setMsg]=useState(''),[err,setErr]=useState(''),[setup,setSetup]=useState(false);
  const fileRef=useRef(null);
  async function load(){setErr('');try{const d=await garageRequest('/api/site/gallery/admin',{cache:'no-store'});setSaved(d.items);setItems(d.items);setSetup(!!d.setup_needed)}catch(e){setErr(e.message)}}
  useEffect(()=>{if(active&&!saved)load()},[active]);
  const dirty=saved&&JSON.stringify(saved)!==JSON.stringify(items);
  const move=(i,d)=>setItems(l=>{const j=i+d;if(j<0||j>=l.length)return l;const n=[...l];[n[i],n[j]]=[n[j],n[i]];return n});
  const remove=i=>setItems(l=>l.filter((_,k)=>k!==i));
  const setAlt=(i,alt)=>setItems(l=>l.map((p,k)=>k===i?{...p,alt}:p));
  async function add(files){
    setErr('');setMsg('');setBusy(true);let added=0;
    try{for(const f of [...files]){setMsg(`Shrinking and uploading ${added+1} of ${files.length}…`);const blob=await prepareGaragePhoto(f),form=new FormData();form.append('file',blob,'photo.webp');const r=await garageRequest('/api/site/gallery/upload',{method:'POST',body:form});setItems(l=>[{...r.photo,alt:r.photo.alt||'',isNew:true},...l]);added++}
      setMsg(`${added} photo${added===1?'':'s'} added at the top. Nothing is live yet: tap CONFIRM CHANGES when you are happy.`)}
    catch(e){setErr(e.message)}finally{setBusy(false);if(fileRef.current)fileRef.current.value=''}
  }
  async function confirm(){
    setErr('');setBusy(true);
    try{const clean=items.map(({isNew,...p})=>p);const d=await garageRequest('/api/site/gallery/admin',{method:'POST',body:JSON.stringify({action:'save_gallery',items:clean})});setSaved(d.items);setItems(d.items);setMsg(d.message)}
    catch(e){setErr(e.message)}finally{setBusy(false)}
  }
  return <div className="admin-homepage">
    <div className="admin-section-head"><div><p className="g-eyebrow">YOUR WEBSITE</p><h2>Homepage photos.</h2></div></div>
    <p className="g-inline-help">These are the "Our Work" photos on your homepage, in order. Move, remove or add photos. New photos are shrunk to the right size automatically. <b>Nothing changes on the site until you tap CONFIRM CHANGES.</b></p>
    {setup&&<p className="g-alert">Run the homepage photos update in Supabase first (it is in the SQL update), then refresh.</p>}
    {err&&<p className="g-alert" role="alert">{err}</p>}{msg&&<p className="g-notice" role="status">{msg}</p>}
    <div className="ahp-bar">
      <label className={`g-button ahp-add${busy?' is-busy':''}`}>+ ADD PHOTOS<input ref={fileRef} type="file" accept="image/*,.heic,.heif" multiple hidden disabled={busy} onChange={e=>e.target.files?.length&&add(e.target.files)}/></label>
      <span className="ahp-count">{items.length} photos{dirty?' · unsaved changes':''}</span>
    </div>
    {!saved&&!err&&<p className="g-muted">Loading photos…</p>}
    <ol className="ahp-grid">{items.map((p,i)=><li key={p.src} className={p.isNew?'is-new':''}>
      <div className="ahp-img"><img src={p.src} alt="" loading="lazy"/><b>{i+1}</b>{p.isNew&&<em>NEW</em>}</div>
      <input className="ahp-alt" value={p.alt} placeholder="Describe the photo (for Google)" maxLength={140} onChange={e=>setAlt(i,e.target.value)} aria-label={`Description for photo ${i+1}`}/>
      <div className="ahp-ctl"><button type="button" disabled={busy||i===0} onClick={()=>move(i,-1)} aria-label={`Move photo ${i+1} earlier`}>◀</button><button type="button" disabled={busy||i===items.length-1} onClick={()=>move(i,1)} aria-label={`Move photo ${i+1} later`}>▶</button><button type="button" className="ahp-del" disabled={busy||items.length<2} onClick={()=>remove(i)} aria-label={`Remove photo ${i+1}`}>Remove</button></div>
    </li>)}</ol>
    <div className={`ahp-confirm${dirty?' is-dirty':''}`}>
      <span>{dirty?'You have changes that are not live yet.':'Everything here is live on your homepage.'}</span>
      <button type="button" className="abk-ghost" disabled={busy||!dirty} onClick={()=>{setItems(saved);setMsg('Changes undone.')}}>Undo all</button>
      <button type="button" className="g-button" disabled={busy||!dirty} onClick={confirm}>CONFIRM CHANGES</button>
    </div>
  </div>;
}

// ---- Recent Jobs tab: a short public page per real job (service, town, vehicle, your photos). Draft until PUBLISH. ----
const JOB_EMPTY={service:'',town:'',vehicle:'',job_date:'',summary:'',photos:[],privacy_ok:false};
function AdminJobs({ active }) {
  const [posts,setPosts]=useState(null),[lists,setLists]=useState({services:[],towns:[]}),[form,setForm]=useState(JOB_EMPTY),[busy,setBusy]=useState(false),[msg,setMsg]=useState(''),[err,setErr]=useState(''),[setup,setSetup]=useState(false);
  const fileRef=useRef(null);
  async function load(){setErr('');try{const d=await garageRequest('/api/jobs/admin',{cache:'no-store'});setPosts(d.posts);setLists({services:d.services,towns:d.towns});setSetup(!!d.setup_needed)}catch(e){setErr(e.message)}}
  useEffect(()=>{if(active&&!posts)load()},[active]);
  const set=(k,v)=>setForm(f=>({...f,[k]:v}));
  async function addPhotos(files){
    setErr('');setMsg('');setBusy(true);let n=0;
    try{for(const f of [...files]){if(form.photos.length+n>=8){setErr('8 photos is the most for one job.');break}setMsg(`Shrinking and uploading ${n+1} of ${files.length}…`);const blob=await prepareGaragePhoto(f),fd=new FormData();fd.append('file',blob,'photo.webp');const r=await garageRequest('/api/site/gallery/upload',{method:'POST',body:fd});setForm(x=>({...x,photos:[...x.photos,{...r.photo,alt:''}]}));n++}
      if(n)setMsg(`${n} photo${n===1?'':'s'} added. Nothing is public until you tap PUBLISH.`)}
    catch(e){setErr(e.message)}finally{setBusy(false);if(fileRef.current)fileRef.current.value=''}
  }
  const movePhoto=(i,d)=>setForm(f=>{const j=i+d;if(j<0||j>=f.photos.length)return f;const ph=[...f.photos];[ph[i],ph[j]]=[ph[j],ph[i]];return{...f,photos:ph}});
  async function send(action){
    setErr('');setMsg('');setBusy(true);
    try{const d=await garageRequest('/api/jobs/admin',{method:'POST',body:JSON.stringify({action,post:form})});setForm({...JOB_EMPTY,...d.post,job_date:d.post.job_date||''});setMsg(d.message);await load()}
    catch(e){setErr(e.message)}finally{setBusy(false)}
  }
  async function act(action,id,confirmText){
    if(confirmText&&!window.confirm(confirmText))return;
    setErr('');setMsg('');setBusy(true);
    try{const d=await garageRequest('/api/jobs/admin',{method:'POST',body:JSON.stringify({action,id})});setMsg(d.message);if(form.id===id)setForm(JOB_EMPTY);await load()}
    catch(e){setErr(e.message)}finally{setBusy(false)}
  }
  const edit=p=>{setForm({...JOB_EMPTY,...p,job_date:p.job_date||'',vehicle:p.vehicle||''});setMsg(`Editing "${p.title}".`);window.scrollTo({top:0,behavior:'smooth'})};
  const preview=`${form.service||'Service'}${form.vehicle?` on a ${form.vehicle}`:''} in ${form.town||'Town'}, MD`;
  return <div className="admin-homepage admin-jobs">
    <div className="admin-section-head"><div><p className="g-eyebrow">YOUR WEBSITE</p><h2>Recent jobs.</h2></div>{form.id&&<button type="button" className="abk-ghost" disabled={busy} onClick={()=>{setForm(JOB_EMPTY);setMsg('')}}>+ NEW JOB</button>}</div>
    <p className="g-inline-help">One short page per real job: it shows Google and AI search real work in real towns. Use only <b>your own photos</b>. <b>Nothing is public until you tap PUBLISH.</b></p>
    {setup&&<p className="g-alert">Run the Recent Jobs update in Supabase first (supabase/RUN-THIS-update-2026-12-07.sql), then refresh.</p>}
    {err&&<p className="g-alert" role="alert">{err}</p>}{msg&&<p className="g-notice" role="status">{msg}</p>}
    <div className="g-form job-form">
      <label>Service<select value={form.service} onChange={e=>set('service',e.target.value)}><option value="">Choose the service</option>{lists.services.map(x=><option key={x}>{x}</option>)}</select></label>
      <label>Town<select value={form.town} onChange={e=>set('town',e.target.value)}><option value="">Choose the town</option>{lists.towns.map(x=><option key={x}>{x}</option>)}</select></label>
      <label>Vehicle (year, make, model)<input value={form.vehicle} maxLength={60} placeholder="2019 Toyota Camry" onChange={e=>set('vehicle',e.target.value)}/></label>
      <label>Date of the job<input type="date" value={form.job_date} onChange={e=>set('job_date',e.target.value)}/></label>
      <label>What you did (2 to 5 sentences)<textarea rows={5} maxLength={1200} value={form.summary} placeholder="Heavy pet hair and coffee stains on the seats. We did a Full Factory Reset with pet hair removal and stain shampoo, then the free ceramic sealant. The paint came back glossy and the interior smells new." onChange={e=>set('summary',e.target.value)}/></label>
      <p className="g-muted">Page title: <b>{preview}</b></p>
      <div className="ahp-bar"><label className={`g-button ahp-add${busy?' is-busy':''}`}>+ ADD PHOTOS<input ref={fileRef} type="file" accept="image/*,.heic,.heif" multiple hidden disabled={busy} onChange={e=>e.target.files?.length&&addPhotos(e.target.files)}/></label><span className="ahp-count">{form.photos.length} of 8 photos · first photo is the cover</span></div>
      <ol className="ahp-grid">{form.photos.map((ph,i)=><li key={ph.src}>
        <div className="ahp-img"><img src={ph.src} alt="" loading="lazy"/><b>{i+1}</b></div>
        <input className="ahp-alt" value={ph.alt} maxLength={140} placeholder="Describe the photo (for Google)" onChange={e=>setForm(f=>({...f,photos:f.photos.map((x,k)=>k===i?{...x,alt:e.target.value}:x)}))} aria-label={`Description for photo ${i+1}`}/>
        <div className="ahp-ctl"><button type="button" disabled={busy||i===0} onClick={()=>movePhoto(i,-1)} aria-label={`Move photo ${i+1} earlier`}>◀</button><button type="button" disabled={busy||i===form.photos.length-1} onClick={()=>movePhoto(i,1)} aria-label={`Move photo ${i+1} later`}>▶</button><button type="button" className="ahp-del" disabled={busy} onClick={()=>setForm(f=>({...f,photos:f.photos.filter((_,k)=>k!==i)}))} aria-label={`Remove photo ${i+1}`}>✕</button></div>
      </li>)}</ol>
      <label className="job-privacy"><input type="checkbox" checked={form.privacy_ok} onChange={e=>set('privacy_ok',e.target.checked)}/> <span>I checked: <b>no license plates, house numbers, faces or customer names</b> are visible in the photos or written in the text.</span></label>
      <div className="ahp-confirm is-dirty"><span>{form.id?(form.status==='published'?'This job is live. PUBLISH again saves your edits.':'Draft: not on the website yet.'):'New job.'}</span>
        <button type="button" className="abk-ghost" disabled={busy} onClick={()=>send('save')}>Save draft</button>
        <button type="button" className="g-button" disabled={busy} onClick={()=>send('publish')}>PUBLISH</button></div>
    </div>
    <h3 className="job-list-h">Your jobs</h3>
    {!posts&&!err&&<p className="g-muted">Loading jobs…</p>}
    {posts&&!posts.length&&<p className="g-muted">No jobs yet. Your first one starts above.</p>}
    <ul className="admin-job-list">{(posts||[]).map(p=><li key={p.id}>
      {p.photos?.[0]&&<img src={p.photos[0].src} alt="" loading="lazy"/>}
      <div><b>{p.title}</b><span>{p.status==='published'?<>LIVE · <a href={`/jobs/${p.slug}`} target="_blank" rel="noopener">open page</a></>:'DRAFT'}</span></div>
      <div className="admin-job-ctl"><button type="button" className="abk-ghost" disabled={busy} onClick={()=>edit(p)}>Edit</button>
        {p.status==='published'&&<button type="button" className="abk-ghost" disabled={busy} onClick={()=>act('unpublish',p.id,'Hide this job from the website?')}>Hide</button>}
        <button type="button" className="abk-ghost" disabled={busy} onClick={()=>act('delete',p.id,'Delete this job for good?')}>Delete</button></div>
    </li>)}</ul>
  </div>;
}

function AdminBookings({ bookings, busy, onAction }) {
  const t = today();
  const needs = bookings.filter(b=>b.status==='requested');
  const coming = bookings.filter(b=>b.status==='confirmed'&&b.booking_date>=t);
  const happened = bookings.filter(b=>b.status==='confirmed'&&b.booking_date<t);
  const history = bookings.filter(b=>b.status==='completed'||b.status==='cancelled').slice(-40).reverse();
  const group = (title,list,hint) => list.length?<section className="abk-group"><h3>{title} <span>({list.length})</span></h3>{hint&&<p className="g-inline-help">{hint}</p>}<ul className="abk-list">{list.map(b=><BookingCard key={b.id} b={b} busy={busy} onAction={onAction}/>)}</ul></section>:null;
  return <div className="admin-bookings">
    <div className="admin-section-head"><div><p className="g-eyebrow">YOUR DAY AT A GLANCE</p><h2>Bookings.</h2></div></div>
    {!bookings.length&&<p className="g-muted">No booking requests yet. Each one from the website shows up here, and you also get the email.</p>}
    {group('Needs your OK',needs,'Tap CONFIRM after you have texted them and added it to Square. They get a confirmation email, and a reminder the day before. Their Garage is made too, and stays OFF until you turn it on under Clients.')}
    {group('Coming up',coming)}
    {group('Happened. Mark completed',happened,'Marking a detail completed counts a referral for the friend who sent them.')}
    {history.length>0&&<details className="g-panel admin-disclosure"><summary><span>Recent history<small>Completed and cancelled</small></span><b aria-hidden="true">+</b></summary><ul className="abk-list">{history.map(b=><BookingCard key={b.id} b={b} busy={busy} onAction={onAction}/>)}</ul></details>}
  </div>;
}

// ---- Codes and rewards: discount codes, who is referring friends, and the email list ----
function CustomReferralCode({ customers, busy, onSave }) {
  const [customer,setCustomer]=useState(''),[name,setName]=useState('');
  return <form className="ref-custom" onSubmit={e=>{e.preventDefault();if(customer&&name.trim())onSave(customer,name.trim()).then(()=>setName(''))}}>
    <p className="g-eyebrow">MAKE A CODE</p>
    <p className="g-inline-help">Pick the client and type their name. The site makes a code from it, like ELISAV, and their Rewards tab shows it. It replaces their old code.</p>
    <div className="ref-row">
      <label>Client<select value={customer} onChange={e=>setCustomer(e.target.value)}><option value="">Choose a client</option>{customers.map(c=><option key={c.user_id} value={c.user_id}>{c.display_name||c.email}</option>)}</select></label>
      <label>Their name<input value={name} onChange={e=>setName(e.target.value)} placeholder="e.g. Elisa VanDevander" autoComplete="off"/></label>
      <button type="submit" className="g-button" disabled={busy||!customer||!name.trim()}>MAKE CODE</button>
    </div>
  </form>;
}

// Referral partners: people who are not clients. Name + custom code; every 5th friend who completes earns a free detail.
function PartnerReferrals({ partners, busy, onAdd, onRedeem }) {
  const [name,setName]=useState(''),[code,setCode]=useState('');
  return <section className="ref-partners">
    <form className="ref-custom" onSubmit={e=>{e.preventDefault();if(name.trim()&&code.trim())onAdd(name.trim(),code.trim().toUpperCase()).then(()=>{setName('');setCode('')})}}>
      <p className="g-eyebrow">ADD A REFERRAL PERSON</p>
      <p className="g-inline-help">For someone who is not a client. Type their name and a code, like MARIA27. Their friends get $20 off. Every 5th friend who completes earns a free detail.</p>
      <div className="ref-row">
        <label>Name<input value={name} onChange={e=>setName(e.target.value)} placeholder="e.g. Maria Lopez" autoComplete="off"/></label>
        <label>Code<input value={code} maxLength={12} onChange={e=>setCode(e.target.value.toUpperCase())} placeholder="e.g. MARIA27" autoComplete="off"/></label>
        <button type="submit" className="g-button" disabled={busy||!name.trim()||!code.trim()}>ADD</button>
      </div>
    </form>
    {partners.length?<ul className="ref-tracks">{partners.map(p=><li key={p.id} className={`ref-track${p.earned?' is-earned':''}`}>
      <div className="ref-track-head"><b>{p.name}</b><span>{p.code}</span></div>
      <div className="ref-track-bar" role="progressbar" aria-valuemin={0} aria-valuemax={p.goal} aria-valuenow={p.progress} aria-label={`${p.name} referrals`}>{Array.from({length:p.goal},(_,i)=><i key={i} className={i<p.progress?'on':''}/>)}</div>
      <div className="ref-track-foot"><strong>{p.progress}/{p.goal}</strong><small>{p.completed} completed{p.pending?` · ${p.pending} booked`:''}</small>
        {p.earned>0?<><em>FREE DETAIL EARNED{p.earned>1?` ×${p.earned}`:''}</em><button type="button" className="g-button" disabled={busy} onClick={()=>onRedeem(p.id)}>USED</button></>:null}</div>
    </li>)}</ul>:<p className="g-inline-help">No referral people yet.</p>}
  </section>;
}

function ReferralLeaders({ leaders, customers, busy, onSaveCode, partners, onAddPartner, onRedeemPartner }) {
  return <details className="g-panel admin-disclosure" open><summary><span>Referrals<small>Who is sending friends. A referral counts when you mark the booking completed.</small></span><b aria-hidden="true">+</b></summary>
    <CustomReferralCode customers={customers} busy={busy} onSave={onSaveCode}/>
    <PartnerReferrals partners={partners||[]} busy={busy} onAdd={onAddPartner} onRedeem={onRedeemPartner}/>
    {leaders.length?<ul className="discount-list">{leaders.map(l=><li key={l.code||l.name}><div><b>{l.name}</b> <span>{l.code}</span><small>{l.completed} completed · {l.pending} waiting{l.earned?` · ${l.earned} free detail${l.earned>1?'s':''} earned`:''}</small></div></li>)}</ul>:<p className="g-inline-help">No referrals yet. Every Garage client has a code on their Rewards tab.</p>}
  </details>;
}

function EmailList({ bookings }) {
  const emails = [...new Map(bookings.filter(b=>b.marketing_opt_in).map(b=>[String(b.email).toLowerCase(),b])).values()];
  function download() {
    const rows = ['email,name', ...emails.map(b=>`${JSON.stringify(b.email)},${JSON.stringify(b.name)}`)];
    const url = URL.createObjectURL(new Blob([rows.join('\n')],{type:'text/csv'}));
    const a = document.createElement('a'); a.href = url; a.download = 'vvm-email-list.csv'; a.click(); URL.revokeObjectURL(url);
  }
  return <details className="g-panel admin-disclosure"><summary><span>Email list<small>Customers who said yes to offers and news</small></span><b aria-hidden="true">+</b></summary>
    <div className="g-form"><p className="g-inline-help">{emails.length} customer{emails.length===1?'':'s'} said yes to emails. Download the list and import it into Brevo (free plan, 300 emails a day) to send a newsletter. Only email people on this list.</p>
    <div className="admin-status-actions"><button type="button" className="g-button" disabled={!emails.length} onClick={download}>DOWNLOAD LIST (CSV)</button></div></div>
  </details>;
}

function VehicleStatus({ vehicle, busy, onSave }) {
  const dollars=c=>c==null?'':String(c/100);
  const sh=vehicle.share_style||{};
  const [f,setF]=useState(()=>({share:{nickname:sh.nickname||'',note:sh.note||'',accent:sh.accent||'gold',show_years:sh.show_years!==false,show_health:sh.show_health!==false,show_membership:sh.show_membership!==false},show_vehicle_name:vehicle.show_vehicle_name!==false,custom:dollars(vehicle.custom_price_cents),paint_offer:!!vehicle.paint_offer,paint:dollars(vehicle.paint_price_cents),bundle:dollars(vehicle.bundle_price_cents),recommend_paint_correction:!!vehicle.recommend_paint_correction,vehicle_size:vehicle.vehicle_size||'',protection_type:vehicle.protection_type||'',ceramic_years:vehicle.ceramic_years||5,headlights_done:!!vehicle.headlights_done,paint_correction:!!vehicle.paint_correction,recommend_ceramic:!!vehicle.recommend_ceramic,show_headlights:vehicle.show_headlights!==false,show_paint:vehicle.show_paint!==false,show_protection:vehicle.show_protection!==false,show_ceramic_rec:vehicle.show_ceramic_rec!==false}));
  const box=(k,label)=><label><input type="checkbox" checked={f[k]} onChange={e=>setF({...f,[k]:e.target.checked})}/> {label}</label>;
  const radio=(v,label)=><label><input type="radio" name="protection" checked={f.protection_type===v} onChange={()=>setF({...f,protection_type:v})}/> {label}</label>;
  return <form className="g-form admin-status" onSubmit={e=>{e.preventDefault();const price=d=>d===''||d==null?null:Math.round(Number(d)*100);onSave({...f,share_style:f.share,custom_price_cents:price(f.custom),paint_offer:f.paint_offer,paint_price_cents:price(f.paint),bundle_price_cents:price(f.bundle),vehicle_size:f.vehicle_size||null,protection_type:f.protection_type||null,ceramic_years:Number(f.ceramic_years)})}}>
    <p className="g-inline-help">Anything not ticked as done shows a red X on the client’s Health tab.</p>
    <label>Membership reset size (client gets half off this size)<select value={f.vehicle_size} onChange={e=>setF({...f,vehicle_size:e.target.value})}><option value="">Not set</option><option value="coupe">Coupe · $265 → $133</option><option value="sedan">Sedan · $295 → $148</option><option value="suv">SUV · $320 → $160</option><option value="truck">Truck · $345 → $173</option><option value="minivan">Mini-van · $410 → $205</option></select></label>
    <fieldset className="admin-status-group"><legend>Protection · pick one</legend><div className="g-check-grid">{radio('','None')}{radio('sealant','Ceramic Sealant · 3 months')}{radio('coating','Ceramic Coating · years')}</div>{f.protection_type==='coating'&&<label>Ceramic coating lasts (years)<input type="number" min="1" max="15" value={f.ceramic_years} onChange={e=>setF({...f,ceramic_years:e.target.value})}/></label>}</fieldset>
    {/* Share card (Pokémon-style) is switched off for now. */}
    <fieldset className="admin-status-group"><legend>Pricing for this client</legend>
      <label>Custom price for their reset (replaces the reset price, $)<input type="number" min="0" step="1" inputMode="decimal" value={f.custom} onChange={e=>setF({...f,custom:e.target.value})} placeholder="Leave empty for the normal price"/></label>
      <label className="g-check"><input type="checkbox" checked={f.paint_offer} onChange={e=>setF({...f,paint_offer:e.target.checked})}/> Offer paint correction in their Garage</label>
      {f.paint_offer&&<><label>Paint correction price on its own ($)<input type="number" min="0" step="1" inputMode="decimal" value={f.paint} onChange={e=>setF({...f,paint:e.target.value})}/></label><label>Bundle price: reset + paint correction ($) <span className="admin-optional">Optional</span><input type="number" min="0" step="1" inputMode="decimal" value={f.bundle} onChange={e=>setF({...f,bundle:e.target.value})}/></label></>}
    </fieldset>
    <fieldset className="admin-status-group"><legend>Done</legend><div className="g-check-grid">{box('headlights_done','Headlights done')}{box('paint_correction','Paint Correction done')}</div></fieldset>
    <fieldset className="admin-status-group"><legend>Recommend</legend><div className="g-check-grid">{box('recommend_paint_correction','Recommend Paint Correction')}{box('recommend_ceramic','Recommend Ceramic Coating')}</div></fieldset>
    <fieldset className="admin-status-group"><legend>What the client sees</legend><div className="g-check-grid">{box('show_headlights','Headlights')}{box('show_paint','Paint condition')}{box('show_protection','Protection')}{box('show_ceramic_rec','Ceramic coating recommendation')}{box('show_vehicle_name','Vehicle name on Home')}</div></fieldset>
    <div className="admin-status-actions"><button className="g-button" disabled={busy}>SAVE</button></div>
  </form>;
}

// Runs the one-time smaller-copy job in batches until nothing is left
function SpeedUp({ onNotice, onError, onDone }) {
  const [running,setRunning]=useState(false),[left,setLeft]=useState(null);
  async function run(){
    setRunning(true);onError('');let total=0;
    try{
      for(let i=0;i<200;i++){
        const d=await garageRequest('/api/garage/admin',{method:'POST',body:JSON.stringify({action:'make_display_copies'})});
        total+=d.done;setLeft(d.remaining);
        if(d.remaining===0||d.done===0)break;
      }
      onNotice(total?`Made ${total} faster ${total===1?'copy':'copies'}.`:'Everything is already fast.');
      await onDone();
    }catch(e){onError(e.message)}finally{setRunning(false)}
  }
  return <div className="admin-speed-row"><button type="button" className="g-button" disabled={running} onClick={run}>{running?'WORKING…':'SPEED UP PHOTOS'}</button>{left!==null&&<span className="g-inline-help">{left} left to convert</span>}</div>;
}

// Garage on/off. A Garage made from a booking starts OFF: the client cannot open it until you turn it on.
function GarageSwitch({ client, busy, onSet }) {
  const on = client.garage_enabled !== false;
  return <div className="g-form admin-status">
    <p className="g-inline-help">{on?'This client can open their Garage.':'OFF: the client cannot open their Garage yet. Finish the detail, add their photos, then turn it on. They get an email to choose a password.'}</p>
    <div className="admin-status-actions"><button type="button" className="g-button" disabled={busy} onClick={()=>onSet(!on)}>{on?'TURN GARAGE OFF':'TURN GARAGE ON'}</button></div>
  </div>;
}

// Client phone number, used by their Garage booking
function ClientContact({ client, busy, onSave }) {
  const [phone,setPhone]=useState(client.phone||''),[location,setLocation]=useState(client.location||''),[loyal,setLoyal]=useState(!!client.loyal);
  useEffect(()=>{setPhone(client.phone||'');setLocation(client.location||'');setLoyal(!!client.loyal)},[client.user_id,client.phone,client.location,client.loyal]);
  return <form className="g-form admin-status" onSubmit={e=>{e.preventDefault();onSave(phone,location,loyal)}}>
    <p className="g-inline-help">Their Garage booking uses this number, so the phone is filled in for them.</p>
    <label>Phone<input value={phone} onChange={e=>setPhone(e.target.value)} inputMode="tel" autoComplete="off" placeholder="(240) 555-0100"/></label>
    <label>Location (where they are) <span className="admin-optional">Optional</span><input value={location} onChange={e=>setLocation(e.target.value)} autoComplete="off" placeholder="City or area"/></label>
    <label className="g-check"><input type="checkbox" checked={loyal} onChange={e=>setLoyal(e.target.checked)}/> Loyal client · glowing LOYAL badge on their Garage and share card</label>
    <div className="admin-status-actions"><button className="g-button" disabled={busy}>SAVE PHONE</button></div>
  </form>;
}

// Per-client brand logo, shown top center in their My Garage
function ClientLogo({ client, busy, onChanged, onError, onNotice }) {
  const [working,setWorking]=useState(false),input=useRef(null);
  async function choose(file){
    if(!file)return;onError('');
    if(file.size>2*1024*1024){onError('Choose a logo under 2 MB.');if(input.current)input.current.value='';return}
    setWorking(true);
    try{const form=new FormData();form.append('customer_id',client.user_id);form.append('file',file,file.name);const d=await garageRequest('/api/garage/logo',{method:'POST',body:form});onNotice(d.message||'Logo saved.');await onChanged()}
    catch(e){onError(e.message)}finally{setWorking(false);if(input.current)input.current.value=''}
  }
  async function remove(){
    if(!confirm('Remove this client’s logo?'))return;setWorking(true);
    try{const d=await garageRequest('/api/garage/admin',{method:'POST',body:JSON.stringify({action:'delete_logo',customer_id:client.user_id})});onNotice(d.message||'Logo removed.');await onChanged()}
    catch(e){onError(e.message)}finally{setWorking(false)}
  }
  return <div className="g-form admin-logo">
    <p className="g-inline-help">PNG with a clear background works best. It’s resized to 400 px tall automatically. Up to 2 MB.</p>
    {client.logo_url&&<div className="admin-logo-current"><img src={client.logo_url} alt={`${client.display_name||'Client'} logo`}/></div>}
    <label className="admin-dropzone"><strong>{working?'Saving logo…':client.has_logo?'Replace logo':'Choose logo'}</strong><span>PNG, JPG or WebP · up to 2 MB</span><input ref={input} type="file" accept="image/png,image/webp,image/jpeg" disabled={busy||working} onChange={e=>choose(e.target.files?.[0])}/></label>
    {client.has_logo&&<button type="button" className="g-text-button admin-delete" disabled={busy||working} onClick={remove}>REMOVE LOGO</button>}
  </div>;
}



// Crop a saved photo. Drag the box to move it, drag the corner to resize. The cropped copy is what clients see; the original is kept.
function CropDialog({ photo, busy, onClose, onAction }) {
  const [crop,setCrop]=useState(photo.crop||{x:0,y:0,w:1,h:1});
  const [aspect,setAspect]=useState('free'),[nat,setNat]=useState(null);
  const wrap=useRef(null),drag=useRef(null);
  const ratios={free:null,'16:9':16/9,'9:16':9/16,'4:3':4/3};
  const clamp=c=>{const w=Math.min(Math.max(c.w,0.05),1),h=Math.min(Math.max(c.h,0.05),1);return {w,h,x:Math.min(Math.max(c.x,0),1-w),y:Math.min(Math.max(c.y,0),1-h)}};
  function applyAspect(c,a){if(!a||!nat)return c;const cur=(c.w*nat.w)/(c.h*nat.h);return cur>a?{...c,w:c.h*nat.h*a/nat.w}:{...c,h:c.w*nat.w/a/nat.h}}
  function pick(a){setAspect(a);setCrop(c=>clamp(applyAspect(c,ratios[a])))}
  const pt=e=>{const r=wrap.current.getBoundingClientRect();return {x:(e.clientX-r.left)/r.width,y:(e.clientY-r.top)/r.height}};
  const down=mode=>e=>{e.stopPropagation();e.currentTarget.setPointerCapture(e.pointerId);drag.current={mode,start:pt(e),crop};};
  const move=e=>{const d0=drag.current;if(!d0)return;const p=pt(e),dx=p.x-d0.start.x,dy=p.y-d0.start.y,s=d0.crop;
    if(d0.mode==='move')return setCrop(clamp({...s,x:s.x+dx,y:s.y+dy}));
    let w=Math.min(s.w+dx,1-s.x),h=Math.min(s.h+dy,1-s.y);
    if(ratios[aspect]&&nat){h=w*nat.w/ratios[aspect]/nat.h;if(s.y+h>1){h=1-s.y;w=h*nat.h*ratios[aspect]/nat.w}}
    setCrop(clamp({x:s.x,y:s.y,w,h}));};
  const up=()=>{drag.current=null};
  const pct=v=>`${(v*100).toFixed(2)}%`;
  return <div className="crop-modal" role="dialog" aria-modal="true" aria-label="Crop photo">
    <div className="crop-card">
      <p className="g-eyebrow">CROP PHOTO</p>
      <div className="crop-presets" role="group" aria-label="Shape">{[['free','Free'],['16:9','Desktop 16:9'],['9:16','Phone 9:16'],['4:3','4:3']].map(([id,l])=><button key={id} type="button" className={aspect===id?'is-active':''} aria-pressed={aspect===id} onClick={()=>pick(id)}>{l}</button>)}</div>
      <div className="crop-wrap" ref={wrap} onPointerMove={move} onPointerUp={up} onPointerCancel={up}>
        <img src={photo.original_url||photo.url} alt="Original photo" onLoad={e=>setNat({w:e.currentTarget.naturalWidth,h:e.currentTarget.naturalHeight})} draggable={false}/>
        {nat&&<div className="crop-frame" style={{left:pct(crop.x),top:pct(crop.y),width:pct(crop.w),height:pct(crop.h)}} onPointerDown={down('move')}><span className="crop-handle" onPointerDown={down('resize')} aria-hidden="true"/></div>}
      </div>
      <p className="g-inline-help">Drag the box to move it. Drag the corner to resize. Clients see only what is inside the box.</p>
      <div className="admin-status-actions"><button type="button" className="g-button" disabled={busy||!nat} onClick={()=>onAction({action:'crop_photo',photo_id:photo.id,...crop},'Crop saved.')}>SAVE CROP</button><button type="button" className="g-text-button" disabled={busy||!photo.crop} onClick={()=>onAction({action:'reset_crop',photo_id:photo.id},'Crop removed.')}>RESET CROP</button><button type="button" className="g-text-button" onClick={onClose}>CLOSE</button></div>
    </div>
  </div>;
}

// Saved photos: arrange and show/hide locally, then press Save once. Covers still change right away when you pick one.
function PhotoLayout({ vehicle, busy, action, onSave }) {
  const photos=vehicle.garage_photos||[];
  const saved=[...photos].sort((a,b)=>(a.sort_order||0)-(b.sort_order||0)).map(p=>p.id);
  const [ids,setIds]=useState(saved),[show,setShow]=useState({}),[cropping,setCropping]=useState(null);
  useEffect(()=>{setIds([...photos].sort((a,b)=>(a.sort_order||0)-(b.sort_order||0)).map(p=>p.id));setShow({})},[vehicle.id,photos.map(p=>p.id+':'+p.sort_order+':'+p.show_on_garage).join('|')]);
  const byId=Object.fromEntries(photos.map(p=>[p.id,p]));
  const visible=id=>id in show?show[id]:byId[id]?.show_on_garage!==false;
  const dirty=ids.join()!==saved.join()||Object.keys(show).some(id=>show[id]!==(byId[id]?.show_on_garage!==false));
  function move(i,d){const next=[...ids];[next[i+d],next[i]]=[next[i],next[i+d]];setIds(next)}
  return <div className="admin-saved-photos"><h3>Saved photos <span>({photos.length})</span></h3>
    <p className="g-inline-help">Arrange the photos, tick the ones to show on My Garage, then press Save. Nothing changes for the client until you save.</p>
    <div className="dash-photos">{ids.map((id,i)=>{const p=byId[id];if(!p)return null;return <div key={id} className="admin-saved-photo">{p.url?<a href={p.url} target="_blank" rel="noopener noreferrer"><img src={p.url} alt={p.caption||'Saved vehicle photo'} loading="lazy"/></a>:<p className="g-inline-help">Photo saved. Preview unavailable.</p>}
      <button type="button" className="g-text-button" disabled={busy||vehicle.hero_photo_id===p.id} onClick={()=>action({action:'set_hero',photo_id:p.id,cover:'desktop'},'Desktop cover saved.')}>{vehicle.hero_photo_id===p.id?'✓ DESKTOP COVER':'USE AS DESKTOP COVER'}</button>
      <button type="button" className="g-text-button" disabled={busy||vehicle.mobile_hero_photo_id===p.id} onClick={()=>action({action:'set_hero',photo_id:p.id,cover:'mobile'},'Phone cover saved.')}>{vehicle.mobile_hero_photo_id===p.id?'✓ PHONE COVER':'USE AS PHONE COVER'}</button>
      <button type="button" className="g-text-button" disabled={busy||!p.url} onClick={()=>setCropping(p)}>{p.crop?'✎ EDIT CROP':'CROP PHOTO'}</button><button type="button" className="g-text-button admin-delete" disabled={busy} onClick={()=>{if(confirm('Delete this photo for good? It will be removed from the client\'s Garage.'))action({action:'delete_photo',photo_id:p.id},'Photo deleted.')}}>DELETE PHOTO</button>
      <label className="g-check admin-show-toggle"><input type="checkbox" checked={visible(id)} disabled={busy} onChange={e=>setShow({...show,[id]:e.target.checked})}/> Show on My Garage</label>
      <div className="admin-move"><button type="button" className="g-text-button" disabled={busy||i===0} aria-label="Move photo up" onClick={()=>move(i,-1)}>▲ UP</button><button type="button" className="g-text-button" disabled={busy||i===ids.length-1} aria-label="Move photo down" onClick={()=>move(i,1)}>▼ DOWN</button></div>
    </div>;})}</div>
    <div className="admin-status-actions"><button type="button" className="g-button" disabled={busy||!dirty} onClick={()=>onSave(ids,show)}>{dirty?'SAVE PHOTO ORDER':'PHOTOS SAVED'}</button></div>
    {cropping&&<CropDialog photo={cropping} busy={busy} onClose={()=>setCropping(null)} onAction={(body,msg)=>action(body,msg).then(d=>{if(d)setCropping(null)})}/>}
  </div>;
}

// Applies a drag (dx/dy in % of the screen) or a zoom step to one size setting, kept inside the slider limits
const clampTo=(v,min,max)=>Math.max(min,Math.min(max,Math.round(v)));
function nudge(v,{dx=0,dy=0,zoom=0}){return {scale:clampTo(v.scale+zoom,10,300),x:clampTo(v.x+dx,-50,150),y:clampTo(v.y+dy,-50,150)}}

// Scaled iframe so a phone or desktop screen fits the admin page
function PreviewFrame({ src, w, h, label, onMove }) {
  const box=useRef(null),[scale,setScale]=useState(1),drag=useRef(null);
  // Drag on the preview to move the photo; scroll or pinch to zoom. Moves feed the same sliders, so the photo changes live.
  const down=e=>{if(!onMove)return;drag.current={x:e.clientX,y:e.clientY};e.currentTarget.setPointerCapture(e.pointerId)};
  const move=e=>{if(!drag.current||!onMove)return;const dx=e.clientX-drag.current.x,dy=e.clientY-drag.current.y;drag.current={x:e.clientX,y:e.clientY};onMove({dx:dx/(w*scale)*100,dy:dy/(h*scale)*100})};
  const up=()=>{drag.current=null};
  const wheel=e=>{if(!onMove)return;e.preventDefault();onMove({zoom:e.deltaY<0?5:-5})};
  useEffect(()=>{const el=box.current;if(!el)return;const fit=()=>setScale(Math.min(1,el.clientWidth/w));fit();const ro=new ResizeObserver(fit);ro.observe(el);return()=>ro.disconnect()},[w]);
  return <div className="admin-preview-frame" ref={box}><p className="g-eyebrow">{label}</p><div className="admin-preview-screen" style={{width:w*scale,height:h*scale}}><iframe title={label} src={src} style={{width:w,height:h,transform:`scale(${scale})`}}/>{onMove&&<div className="admin-preview-drag" onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up} onWheel={wheel} role="application" aria-label="Drag to move the photo. Scroll to zoom."><span>Drag to move · scroll to zoom</span></div>}</div></div>;
}

// Phone and desktop size and position for the showroom cover
function ShowroomSizer({ vehicle, busy, onSave, value, onChange }) {
  const f=value;const setF=onChange;
  const slider=(dev,key,label,min,max)=><label>{label} <b>{f[dev][key]}</b><input type="range" min={min} max={max} value={f[dev][key]} disabled={busy} onChange={e=>setF({...f,[dev]:{...f[dev],[key]:Number(e.target.value)}})}/></label>;
  const block=(dev,title)=><fieldset className="admin-status-group"><legend>{title}</legend>{slider(dev,'scale','Size',10,300)}{slider(dev,'x','Left / right',-50,150)}{slider(dev,'y','Up / down',-50,150)}</fieldset>;
  return <form className="g-form admin-status" onSubmit={e=>{e.preventDefault();onSave({phone_scale:f.phone.scale,phone_x:f.phone.x,phone_y:f.phone.y,desktop_scale:f.desktop.scale,desktop_x:f.desktop.x,desktop_y:f.desktop.y})}}>{block('phone','Phone showroom')}{block('desktop','Desktop showroom')}<div className="admin-status-actions"><button className="g-button" disabled={busy}>SAVE SHOWROOM SIZE</button></div></form>;
}

function ClientPreview({ clientId, vehicleId, sig, vehicle, busy, onSaveSizing }) {
  const [device,setDevice]=useState('both'),[view,setView]=useState('home'),[nonce,setNonce]=useState(0);
  const init=p=>({scale:vehicle[`${p}_scale`]??100,x:vehicle[`${p}_x`]??50,y:vehicle[`${p}_y`]??58});
  const [sizing,setSizing]=useState(()=>({phone:init('phone'),desktop:init('desktop')}));
  // Adjust mode: the drag layer is only on while adjusting, so the rest of the admin page works normally.
  const [adjusting,setAdjusting]=useState(false),baseline=useRef(null),[target,setTarget]=useState('photo');
  // Vehicle box position per device (% of the screen). Null = the default place on the client's screen.
  const plateInit=p=>vehicle[`plate_${p}_x`]!=null&&vehicle[`plate_${p}_y`]!=null?{x:vehicle[`plate_${p}_x`],y:vehicle[`plate_${p}_y`]}:null;
  const [plate,setPlate]=useState(()=>({phone:plateInit('phone'),desktop:plateInit('desktop')}));
  function startAdjust(){baseline.current={sizing,plate};setAdjusting(true);setTarget('photo')}
  function confirmAdjust(){baseline.current=null;setAdjusting(false)}
  function cancelAdjust(){if(baseline.current){setSizing(baseline.current.sizing);setPlate(baseline.current.plate)}baseline.current=null;setAdjusting(false)}
  const movePlate=dev=>m=>{if(m.zoom)return;setPlate(z=>{const c=z[dev]||{x:50,y:84};return {...z,[dev]:{x:clampTo(c.x+(m.dx||0),0,100),y:clampTo(c.y+(m.dy||0),0,100)}}})};
  // Move the photo in the preview as soon as a slider moves; nothing is saved until SAVE SHOWROOM SIZE
  useEffect(()=>{document.querySelectorAll('.admin-preview iframe').forEach(f=>f.contentWindow?.postMessage({type:'vvm-showroom-size',sizes:sizing,plate},location.origin))},[sizing,plate,nonce]);
  useEffect(()=>{const t=setTimeout(()=>setNonce(n=>n+1),400);return()=>clearTimeout(t)},[sig]);
  const src=`/garage?client=${encodeURIComponent(clientId)}&vehicle=${encodeURIComponent(vehicleId)}&view=${view}&r=${nonce}`;
  const pick=(items,value,set)=><div className="admin-segment" role="group">{items.map(([id,label])=><button key={id} type="button" className={value===id?'is-active':''} aria-pressed={value===id} onClick={()=>set(id)}>{label}</button>)}</div>;
  return <div className="admin-preview">
    <div className="admin-preview-controls">{pick([['home','Showroom'],['garage','My Garage'],['health','Health'],['bookings','Bookings']],view,setView)}{pick([['phone','Phone'],['desktop','Desktop'],['both','Both']],device,setDevice)}<button type="button" className="g-text-button" onClick={()=>setNonce(n=>n+1)}>REFRESH</button>{!adjusting?<button type="button" className="g-button" onClick={startAdjust}>ADJUST PHOTO</button>:<><button type="button" className="g-button" onClick={confirmAdjust}>CONFIRM POSITION</button><button type="button" className="g-text-button" onClick={cancelAdjust}>CANCEL</button></>}</div>
    {adjusting&&<div className="admin-adjust-bar"><div className="admin-segment" role="group" aria-label="What to drag">{[['photo','Move photo'],['plate','Move vehicle box']].map(([id,l])=><button key={id} type="button" className={target===id?'is-active':''} aria-pressed={target===id} onClick={()=>setTarget(id)}>{l}</button>)}</div><p className="g-inline-help admin-adjust-note">{target==='photo'?'Drag the photo to move it. Scroll over it to zoom.':'Drag the vehicle box to where you want it.'} Press CONFIRM POSITION, then SAVE SHOWROOM SIZE to keep it.</p></div>}
    <div className={`admin-preview-grid is-${device}`}>{device!=='desktop'&&<PreviewFrame key={`p${src}`} src={src} w={390} h={780} label="PHONE" onMove={adjusting?(target==='plate'?movePlate('phone'):m=>setSizing(z=>({...z,phone:nudge(z.phone,m)}))):null}/>}{device!=='phone'&&<PreviewFrame key={`d${src}`} src={src} w={1280} h={760} label="DESKTOP" onMove={adjusting?(target==='plate'?movePlate('desktop'):m=>setSizing(z=>({...z,desktop:nudge(z.desktop,m)}))):null}/>}</div>
    <details className="g-panel admin-disclosure" open><summary><span>Showroom size<small>Size and position for phone and desktop, shown above</small></span><b aria-hidden="true">+</b></summary><ShowroomSizer key={vehicleId} vehicle={vehicle} busy={busy} onSave={d=>onSaveSizing({...d,plate_phone_x:plate.phone?.x??null,plate_phone_y:plate.phone?.y??null,plate_desktop_x:plate.desktop?.x??null,plate_desktop_y:plate.desktop?.y??null})} value={sizing} onChange={setSizing}/></details>
  </div>;
}

export default function GarageAdmin() {
  const [partners,setPartners]=useState([]),[customers,setCustomers]=useState([]),[discountCodes,setDiscountCodes]=useState([]),[bookings,setBookings]=useState([]),[leaders,setLeaders]=useState([]),[section,setSection]=useState('bookings'),[error,setError]=useState(''),[notice,setNotice]=useState(''),[busy,setBusy]=useState(false),[loading,setLoading]=useState(true);
  const [email,setEmail]=useState(''),[name,setName]=useState(''),[password,setPassword]=useState(''),[newPassword,setNewPassword]=useState(''),[showPassword,setShowPassword]=useState(false),[showNewPassword,setShowNewPassword]=useState(false);
  const [customer,setCustomer]=useState(''),[year,setYear]=useState(''),[make,setMake]=useState(''),[model,setModel]=useState(''),[color,setColor]=useState('');
  const [vehicle,setVehicle]=useState(''),[serviceDate,setServiceDate]=useState(today()),[title,setTitle]=useState('Full Factory Reset'),[description,setDescription]=useState('');
  const [sealant,setSealant]=useState(false),[coating,setCoating]=useState(false),[leather,setLeather]=useState(false),[fabric,setFabric]=useState(false);
  const [photo,setPhoto]=useState(null),[photoKind,setPhotoKind]=useState('hero'),[caption,setCaption]=useState(''),[isHero,setIsHero]=useState(false),[coverFor,setCoverFor]=useState('desktop'),[preview,setPreview]=useState('');
  const [apptDate,setApptDate]=useState(''),[apptTime,setApptTime]=useState(''),[apptService,setApptService]=useState('Full Factory Reset'),[apptStatus,setApptStatus]=useState('confirmed');
  const [query,setQuery]=useState(''),[creatingClient,setCreatingClient]=useState(false),[creatingVehicle,setCreatingVehicle]=useState(false);
  const fileInput=useRef(null),actionLock=useRef(false),pendingUpload=useRef(null);
  const [photoStatus,setPhotoStatus]=useState('idle');
  const [selectionReady,setSelectionReady]=useState(false),[vehiclesLoaded,setVehiclesLoaded]=useState(false);
  const sortedCustomers=useMemo(()=>[...customers].sort((a,b)=>(a.display_name||a.email).localeCompare(b.display_name||b.email)),[customers]);
  const client=customers.find(c=>c.user_id===customer);
  const vehicles=client?.garage_vehicles||[];
  const selectedVehicle=vehicles.find(v=>v.id===vehicle);
  const matches=sortedCustomers.filter(c=>`${c.display_name||''} ${c.email||''}`.toLowerCase().includes(query.trim().toLowerCase()));
  useEffect(()=>{const params=new URLSearchParams(window.location.search);setCustomer(params.get('client')||'');setVehicle(params.get('vehicle')||'');setSelectionReady(true);load()},[]);
  useEffect(()=>{if(!selectionReady)return;const url=new URL(window.location.href);if(customer)url.searchParams.set('client',customer);else url.searchParams.delete('client');if(vehicle)url.searchParams.set('vehicle',vehicle);else url.searchParams.delete('vehicle');window.history.replaceState(null,'',url)},[customer,vehicle,selectionReady]);
  useEffect(()=>{if(client&&!vehicle&&!creatingVehicle)setVehicle(preferredGarageVehicleId(client.garage_vehicles))},[client,vehicle,creatingVehicle]);
  useEffect(()=>{if(!busy&&!photo)return;const warn=e=>{e.preventDefault();e.returnValue=''};window.addEventListener('beforeunload',warn);return()=>window.removeEventListener('beforeunload',warn)},[busy,photo]);
  useEffect(()=>{if(!photo){setPreview('');return}const url=URL.createObjectURL(photo);setPreview(url);return()=>URL.revokeObjectURL(url)},[photo]);
  function clearVehicleDrafts(){
    setPhoto(null);setPhotoStatus('idle');pendingUpload.current=null;setCaption('');setPhotoKind('hero');setIsHero(false);if(fileInput.current)fileInput.current.value='';
    setDescription('');setServiceDate(today());setTitle('Full Factory Reset');setSealant(false);setCoating(false);setLeather(false);setFabric(false);
    setApptDate('');setApptTime('');setApptService('Full Factory Reset');setApptStatus('confirmed');
  }
  function selectClient(id){if(actionLock.current)return;setCustomer(id);setVehicle(preferredGarageVehicleId(customers.find(c=>c.user_id===id)?.garage_vehicles));setCreatingClient(false);setCreatingVehicle(false);setNotice('');setError('');setYear('');setMake('');setModel('');setColor('');clearVehicleDrafts()}
  function selectVehicle(id){if(actionLock.current)return;setVehicle(id);setCreatingVehicle(false);setNotice('');setError('');clearVehicleDrafts()}
  async function load(){
    try{const d=await garageRequest('/api/garage/admin',{cache:'no-store'});setCustomers(previous=>mergeAdminSnapshot(previous,d));setVehiclesLoaded(d.read_status?.vehicles!==false);setDiscountCodes(d.discount_codes||[]);setBookings(d.bookings||[]);setLeaders(d.referral_leaders||[]);setPartners(d.referral_partners||[]);if(d.warning)setError(d.warning)}
    catch(e){setError(e.message)}finally{setLoading(false)}
  }
  async function action(body,success){
    if(actionLock.current)return null;actionLock.current=true;setBusy(true);setError('');setNotice('');
    try{const d=await garageRequest('/api/garage/admin',{method:'POST',body:JSON.stringify(body)});setNotice(d.message||success||'Saved.');if(body.action==='set_hero')setCustomers(list=>list.map(c=>({...c,garage_vehicles:(c.garage_vehicles||[]).map(v=>v.id===d.vehicle_id?{...v,hero_photo_id:d.hero_photo_id}:v)})));if(!['create_customer','create_vehicle'].includes(body.action))await load();return d}
    catch(e){setError(e.message);return null}finally{actionLock.current=false;setBusy(false)}
  }
  async function addCustomer(e){
    e.preventDefault();const d=await action({action:'create_customer',email:email.trim(),display_name:name.trim(),password});
    if(d){setCustomers(list=>{const existing=list.find(c=>c.user_id===d.customer_id);return [{...d.customer,garage_vehicles:existing?.garage_vehicles||d.customer.garage_vehicles||[]},...list.filter(c=>c.user_id!==d.customer_id)]});setCustomer(d.customer_id);setVehicle('');clearVehicleDrafts();setCreatingClient(false);setCreatingVehicle(false);setEmail('');setName('');setPassword('');setQuery('');setYear('');setMake('');setModel('');setColor('')}
  }
  async function changePassword(e){e.preventDefault();const d=await action({action:'set_password',customer_id:customer,password:newPassword});if(d)setNewPassword('')}
  async function addVehicle(e){
    e.preventDefault();if(!client||!vehiclesLoaded)return;const d=await action({action:'create_vehicle',customer_id:customer,year,make,model,color},'Vehicle added and selected. You’re ready to add photos.');
    if(d){setCustomers(list=>list.map(c=>c.user_id===customer?{...c,garage_vehicles:[...(c.garage_vehicles||[]),{...d.vehicle,garage_services:[],garage_photos:[]}]}:c));setVehicle(d.vehicle.id);clearVehicleDrafts();setCreatingVehicle(false);setYear('');setMake('');setModel('');setColor('')}
  }
  async function addService(e){e.preventDefault();if(!selectedVehicle)return;const d=await action({action:'record_service',vehicle_id:vehicle,service_date:serviceDate,title,description,paint_sealant:sealant,ceramic_coating:coating,leather_protection:leather,fabric_protection:fabric},'Completed detail saved.');if(d){setDescription('');setSealant(false);setCoating(false);setLeather(false);setFabric(false)}}
  async function savePreparedPhoto(upload){
    setPhotoStatus('saving');setNotice('Saving your photo…');
    const form=new FormData();form.append('vehicle_id',upload.vehicleId);form.append('upload_id',upload.id);form.append('kind',upload.kind);form.append('caption',upload.caption);form.append('is_hero',String(upload.isHero));form.append('cover_for',upload.coverFor||'desktop');form.append('showroom',String(upload.isHero&&upload.showroom));form.append('file',upload.file,upload.file.name);
    const result=await garageRequest('/api/garage/photo',{method:'POST',body:form});
    setCustomers(list=>mergeSavedPhoto(list,result));setPhotoStatus('saved');setNotice(`Photo saved automatically to ${upload.label}.${result.warning?' '+result.warning:''}`);setPhoto(null);pendingUpload.current=null;setCaption('');if(fileInput.current)fileInput.current.value='';await load();
  }
  async function choosePhoto(file){
    if(actionLock.current||!file||!selectedVehicle)return;
    actionLock.current=true;setBusy(true);setPhoto(null);pendingUpload.current=null;setError('');setNotice('Preparing your photo…');setPhotoStatus('preparing');
    const target={id:crypto.randomUUID(),vehicleId:vehicle,kind:photoKind,caption,isHero,coverFor,showroom:false,label:`${client.display_name||client.email} · ${vehicleLabel(selectedVehicle)}`};
    try{const blob=await prepareGaragePhoto(file);target.file=new File([blob],file.name.replace(/\.[^.]+$/,'')+(blob.type==='image/webp'?'.webp':'.jpg'),{type:blob.type});setPhoto(target.file);pendingUpload.current=target;await savePreparedPhoto(target)}
    catch(err){setPhotoStatus('error');setNotice('');setError(`Photo not saved. ${err.message}${pendingUpload.current?' Tap RETRY SAVE below.':''}`);if(!pendingUpload.current&&fileInput.current)fileInput.current.value=''}
    finally{actionLock.current=false;setBusy(false)}
  }
  // Many photos at once. Each is saved in turn; the cover only changes if "Use as their Garage cover" is ticked.
  async function chooseMany(files){
    if(actionLock.current||!files.length||!selectedVehicle)return;
    actionLock.current=true;setBusy(true);setError('');setPhoto(null);pendingUpload.current=null;setPhotoStatus('saving');
    let saved=0,failed=0;
    try{
      for(let i=0;i<files.length;i++){
        setNotice(`Saving photo ${i+1} of ${files.length}…`);
        try{
          const blob=await prepareGaragePhoto(files[i]);
          const file=new File([blob],files[i].name.replace(/\.[^.]+$/,'')+(blob.type==='image/webp'?'.webp':'.jpg'),{type:blob.type});
          const form=new FormData();form.append('vehicle_id',vehicle);form.append('upload_id',crypto.randomUUID());form.append('kind',photoKind);form.append('caption',caption);form.append('is_hero',String(isHero));form.append('cover_for',coverFor);form.append('showroom','false');form.append('file',file,file.name);
          const result=await garageRequest('/api/garage/photo',{method:'POST',body:form});
          setCustomers(list=>mergeSavedPhoto(list,result));saved++;
        }catch{failed++}
      }
    }finally{
      setNotice(`Saved ${saved} photo${saved===1?'':'s'}${failed?`. ${failed} could not be saved, so please choose those again`:''}.`);
      if(failed)setError(`${failed} photo${failed===1?'':'s'} could not be saved.`);
      setPhotoStatus(failed?'error':'saved');
      if(fileInput.current)fileInput.current.value='';
      actionLock.current=false;setBusy(false);await load();
    }
  }
  async function upload(e){
    e.preventDefault();if(actionLock.current||!pendingUpload.current)return;actionLock.current=true;setBusy(true);setError('');
    try{await savePreparedPhoto(pendingUpload.current)}catch(err){setPhotoStatus('error');setNotice('');setError(`Photo not saved. ${err.message} Tap RETRY SAVE below.`)}finally{actionLock.current=false;setBusy(false)}
  }
  async function addAppointment(e){e.preventDefault();if(!selectedVehicle||!apptDate||!apptTime)return;try{const d=await action({action:'appointment',vehicle_id:vehicle,starts_at:easternDateTime(apptDate,apptTime),service_label:apptService,status:apptStatus},'Appointment saved.');if(d){setApptDate('');setApptTime('')}}catch(err){setError(err.message)}}
  function dashboardPhoto(clientId,vehicleId){selectClient(clientId);setVehicle(vehicleId);requestAnimationFrame(()=>document.getElementById('admin-upload')?.scrollIntoView({behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth',block:'start'}))}
  return <main className="garage-shell admin-shell">
    <header className="garage-top"><a className="garage-brand" href="/"><img src="/assets/logo.jpg" alt=""/> VVM DETAILS <span className="admin-pill">ADMIN</span></a><div className="garage-account"><a href="/garage">CUSTOMER VIEW</a><button className="g-text-button" disabled={busy} onClick={signOut}>SIGN OUT</button></div></header>
    <div className="garage-heading"><div><p className="g-eyebrow">A LITTLE CARE. ALL IN ORDER.</p><h1>The Garage.</h1><p className="g-muted">Client. Vehicle. Photos. You’re in control.</p></div><span className="admin-count">{loading?'Loading clients…':`${customers.length} client${customers.length===1?'':'s'}`}</span></div>
    <nav className="admin-tabs" aria-label="Admin sections">{[['bookings','Bookings',bookings.filter(b=>b.status==='requested').length],['clients','Clients',0],['rewards','Rewards',0],['directory','Directory',0],['homepage','Homepage',0],['jobs','Recent Jobs',0]].map(([id,label,n])=><button key={id} type="button" className={section===id?'is-active':''} aria-pressed={section===id} onClick={()=>setSection(id)}>{label}{n>0&&<b>{n}</b>}</button>)}</nav>
    {section==='clients'&&<ol className="admin-steps" aria-label="Garage setup"><li className={client?'is-complete':'is-current'}><b>{client?'✓':'01'}</b> Client</li><li className={selectedVehicle?'is-complete':client?'is-current':''}><b>{selectedVehicle?'✓':'02'}</b> Vehicle</li><li className={selectedVehicle?'is-current':''}><b>03</b> Photos</li><li><b>04</b> Optional details</li></ol>}
    <div className="admin-feedback" aria-live="polite">{error&&<p className="g-alert" role="alert">{error}{/sign in/i.test(error)&&<> <a href="/admin">Sign in as admin</a></>} <button type="button" className="g-text-button" disabled={busy||loading} onClick={()=>{setError('');setLoading(true);load()}}>REFRESH</button></p>}{notice&&<p className="g-notice" role="status"><button type="button" className="g-text-button admin-dismiss" aria-label="Dismiss notification" onClick={()=>setNotice('')}>×</button>{notice}</p>}</div>
    <div style={{display:section==='homepage'?undefined:'none'}}><AdminHomepage active={section==='homepage'}/></div>
    <div style={{display:section==='jobs'?undefined:'none'}}><AdminJobs active={section==='jobs'}/></div>
    <div style={{display:section==='bookings'?undefined:'none'}}><AdminBookings bookings={bookings} busy={busy||loading} onAction={action}/></div>
    <fieldset className="admin-workspace" style={{display:section==='clients'?undefined:'none'}} disabled={busy||loading} aria-busy={busy||loading}>
      <section className="g-panel admin-step" aria-labelledby="client-step">
        <div className="admin-section-head"><div><p className="g-eyebrow">01 / START HERE</p><h2 id="client-step">Choose your client.</h2></div><button type="button" className="g-button admin-add" aria-expanded={creatingClient} onClick={()=>setCreatingClient(v=>!v)}>{creatingClient?'CANCEL':'+ NEW CLIENT'}</button></div>
        <div className="g-form"><label>Find a client<input type="search" placeholder="Search by name or email" value={query} onChange={e=>setQuery(e.target.value)}/></label><label htmlFor="admin-client">Client name</label><select id="admin-client" value={customer} onChange={e=>selectClient(e.target.value)}><option value="">Select a client</option>{[...new Map([...matches,...(client?[client]:[])].map(c=>[c.user_id,c])).values()].map(c=><option key={c.user_id} value={c.user_id}>{c.display_name||c.email}{c.display_name?` · ${c.email}`:''}</option>)}</select></div>
        {!loading&&!matches.length&&<p className="g-inline-help">{customers.length?'No clients match your search. Try another name or create a client.':'Your first client starts here. Choose + New client to create their login.'}</p>}
        {client&&<a className="g-button admin-preview-link" href={`/garage?client=${encodeURIComponent(client.user_id)}`}>OPEN CLIENT GARAGE →</a>}{client&&<p className="admin-selection"><span aria-hidden="true">✓</span><strong>{client.display_name||client.email}</strong><span>{client.email}</span></p>}
        {client&&<form className="g-form admin-inline-form" onSubmit={changePassword}><h3>Customer password</h3><label>New password<div className="admin-password-wrap"><input type={showNewPassword?'text':'password'} minLength={8} value={newPassword} onChange={e=>setNewPassword(e.target.value)} required/><button type="button" className="g-text-button" onClick={()=>setShowNewPassword(v=>!v)}>{showNewPassword?'HIDE':'SHOW'}</button></div></label><button className="g-button" disabled={busy}>{busy?'SAVING…':'SAVE PASSWORD'}</button></form>}
        {creatingClient&&<form className="g-form admin-inline-form" onSubmit={addCustomer}><h3>Meet your new client.</h3><div className="g-form-row"><label>Client name<input value={name} onChange={e=>setName(e.target.value)} autoComplete="name" required maxLength={120}/></label><label>Email address<input type="email" value={email} onChange={e=>setEmail(e.target.value)} autoComplete="email" required maxLength={200}/></label></div><label>Garage password<div className="admin-password-wrap"><input type={showPassword?'text':'password'} autoComplete="new-password" minLength={8} value={password} onChange={e=>setPassword(e.target.value)} required/><button type="button" className="g-text-button" onClick={()=>setShowPassword(v=>!v)}>{showPassword?'HIDE':'SHOW'}</button></div></label><p className="g-inline-help">This password opens the customer’s Garage.</p><button className="g-button">{busy?'CREATING…':'CREATE & SELECT CLIENT'}</button></form>}
      </section>
      <section className={`g-panel admin-step${!client?' admin-locked':''}`} aria-labelledby="vehicle-step">
        <div className="admin-section-head"><div><p className="g-eyebrow">02 / THEIR RIDE</p><h2 id="vehicle-step">Choose a vehicle.</h2></div>{client&&<button type="button" className="g-button admin-add" disabled={!vehiclesLoaded} aria-expanded={creatingVehicle} onClick={()=>setCreatingVehicle(v=>!v)}>{creatingVehicle?'CANCEL':'+ ADD VEHICLE'}</button>}</div>
        {!client?<p className="g-muted">Select a client above to see their vehicles.</p>:<><div className="g-form"><label htmlFor="admin-vehicle">Vehicle for {client.display_name||client.email}</label><select id="admin-vehicle" value={vehicle} onChange={e=>selectVehicle(e.target.value)}><option value="">Select their vehicle</option>{vehicles.map(v=><option key={v.id} value={v.id}>{vehicleLabel(v)}</option>)}</select></div>{!vehiclesLoaded&&<p className="g-inline-help">Vehicle list could not refresh. Refresh above before adding another vehicle.</p>}{vehiclesLoaded&&!vehicles.length&&<p className="g-inline-help">No vehicles yet. Add their first one below.</p>}
        {vehiclesLoaded&&(creatingVehicle||!vehicles.length)&&<form className="g-form admin-inline-form" onSubmit={addVehicle}><h3>Add their vehicle.</h3><p className="g-inline-help">Just the model is required. Leave year and make blank if you’re unsure.</p><div className="g-form-row"><label>Year <span className="admin-optional">Optional</span><input type="number" min="1900" max={new Date().getFullYear()+1} step="1" placeholder="2024" value={year} onChange={e=>setYear(e.target.value)}/></label><label>Make <span className="admin-optional">Optional</span><input placeholder="Lexus" value={make} onChange={e=>setMake(e.target.value)} maxLength={80}/></label></div><div className="g-form-row"><label>Model<input placeholder="IS 350" value={model} onChange={e=>setModel(e.target.value)} required maxLength={100}/></label><label>Color <span className="admin-optional">Optional</span><input value={color} onChange={e=>setColor(e.target.value)} maxLength={60}/></label></div><button className="g-button">{busy?'SAVING…':'ADD & SELECT VEHICLE'}</button></form>}
        {client&&!!client.garage_vehicles?.length&&<div className="admin-vehicle-list"><h3>Vehicles on this account <span>({client.garage_vehicles.length})</span></h3>{client.garage_vehicles.map(v=><div key={v.id} className={`admin-vehicle-row${v.id===vehicle?' is-selected':''}`}><button type="button" className="g-text-button admin-vehicle-pick" onClick={()=>selectVehicle(v.id)}>{vehicleLabel(v)}{v.id===vehicle&&<span> · selected</span>}</button><button type="button" className="g-button admin-delete-btn" disabled={busy} onClick={()=>{if(confirm(`Delete ${vehicleLabel(v)} for good? Its photos, services and appointments will be removed.`))action({action:'delete_vehicle',vehicle_id:v.id},'Vehicle deleted.').then(d=>{if(d&&vehicle===v.id)setVehicle('')})}}>DELETE</button></div>)}</div>}
        {selectedVehicle&&<p className="admin-selection"><span aria-hidden="true">✓</span><strong>{vehicleLabel(selectedVehicle)}</strong><span>Selected for {client.display_name||client.email}</span></p>}</>}
      </section>
      <section id="admin-upload" className={`g-panel admin-step${!selectedVehicle?' admin-locked':''}`} aria-labelledby="photo-step">
        <p className="g-eyebrow">03 / MAKE IT THEIRS</p><h2 id="photo-step">Bring on the photos.</h2>
        {!selectedVehicle?<p className="g-muted">Choose a vehicle above to add its photos.</p>:<><p className="admin-context">{client.display_name||client.email}<span aria-hidden="true"> / </span><strong>{vehicleLabel(selectedVehicle)}</strong></p><form className="g-form admin-photo-form" onSubmit={upload}><p className="g-inline-help">Choose a photo and we save it immediately to this vehicle. Resizing, WebP conversion and location-data removal happen automatically.</p><details className="admin-photo-options"><summary>Photo options <span className="admin-optional">Optional · choose before uploading</span></summary><fieldset disabled={!!photo} className="admin-photo-options-fields"><div className="g-form-row"><label>Photo type<select value={photoKind} onChange={e=>setPhotoKind(e.target.value)}><option value="hero">Cover</option><option value="before">Before</option><option value="after">After</option><option value="gallery">Gallery</option></select></label><label>Caption <span className="admin-optional">Optional</span><input value={caption} onChange={e=>setCaption(e.target.value)} maxLength={160} placeholder="Fresh from a little VVM love"/></label></div><label className="g-check"><input type="checkbox" checked={isHero} onChange={e=>setIsHero(e.target.checked)}/> Use as their Garage cover</label>{isHero&&<label>Show this cover on<select value={coverFor} onChange={e=>setCoverFor(e.target.value)}><option value="desktop">Desktop (computer and tablet)</option><option value="mobile">Phone only</option></select></label>}</fieldset></details><label className="admin-dropzone">{preview?<img className="admin-photo-preview" src={preview} alt="Selected upload preview"/>:<span className="admin-upload-icon" aria-hidden="true">+</span>}<strong>{photo?photo.name:'Choose photo · saves automatically'}</strong><span>JPEG, PNG, WebP or HEIC · up to 20 MB</span><input ref={fileInput} type="file" multiple accept="image/jpeg,image/png,image/webp,image/heic,image/heif" onChange={e=>chooseMany(Array.from(e.target.files||[]))}/></label><p className={`admin-upload-status is-${photoStatus}`} role="status">{photoStatus==='preparing'?'Preparing photo…':photoStatus==='saving'?'Saving to this vehicle… Please keep this page open.':photoStatus==='saved'?'✓ Saved to this vehicle. You can choose another photo.':photoStatus==='error'?'Photo not saved. Retry below or choose another photo.':'Ready. Your next photo saves automatically as the Garage cover.'}</p>{photo&&photoStatus==='error'&&<button className="g-button admin-save" disabled={busy}>RETRY SAVE</button>}</form>
        {!!selectedVehicle.garage_photos?.length&&<PhotoLayout vehicle={selectedVehicle} busy={busy} action={action} onSave={(ids,show)=>action({action:'save_photo_layout',vehicle_id:vehicle,photo_ids:ids,show},'Photo order and visibility saved.')}/>}
        </>}
      </section>
      <section className={`g-panel admin-step${!selectedVehicle?' admin-locked':''}`} aria-labelledby="preview-step"><p className="g-eyebrow">PREVIEW</p><h2 id="preview-step">See what they see.</h2>{!selectedVehicle?<p className="g-muted">Choose a vehicle above to preview its Garage.</p>:<ClientPreview clientId={customer} vehicleId={vehicle} vehicle={selectedVehicle} busy={busy} onSaveSizing={f=>action({action:'update_vehicle',vehicle_id:vehicle,...f},'Showroom size saved.')} sig={JSON.stringify([selectedVehicle.desktop_scale,selectedVehicle.desktop_x,selectedVehicle.desktop_y,selectedVehicle.phone_scale,selectedVehicle.phone_x,selectedVehicle.phone_y,selectedVehicle.mobile_hero_photo_id,selectedVehicle.protection_type,selectedVehicle.headlights_done,selectedVehicle.paint_correction,selectedVehicle.recommend_ceramic,selectedVehicle.show_headlights,selectedVehicle.show_paint,selectedVehicle.show_protection,selectedVehicle.show_ceramic_rec,selectedVehicle.ceramic_years,selectedVehicle.hero_photo_id,selectedVehicle.garage_photos?.length,selectedVehicle.garage_services?.length,client?.has_logo])}/>}</section>
      <section className="g-panel admin-speed" aria-labelledby="speed-step"><p className="g-eyebrow">FASTER LOADING</p><h2 id="speed-step">Speed up older photos.</h2><p className="g-muted">Makes a smaller copy of every photo saved before this update, so clients’ Garages load faster. Run it once. New photos are already fast.</p><SpeedUp onNotice={setNotice} onError={setError} onDone={load}/></section>
      <section className="admin-extras" aria-labelledby="optional-step"><p className="g-eyebrow">04 / WHEN YOU NEED IT</p><h2 id="optional-step">The extra details.</h2><p className="g-muted">All optional. Add what matters, whenever you’re ready.</p>
        {!selectedVehicle?<p className="g-inline-help">Choose a vehicle to add service history, appointments or a showroom cover.</p>:<div key={vehicle} className="admin-details-list">
          <details className="g-panel admin-disclosure" open={client.garage_enabled===false}><summary><span>Garage {client.garage_enabled===false?'is OFF':'is ON'}<small>Turn the client's Garage on or off</small></span><b aria-hidden="true">+</b></summary><GarageSwitch client={client} busy={busy} onSet={enabled=>action({action:'garage_enable',customer_id:customer,enabled})}/></details>
          <details className="g-panel admin-disclosure" open><summary><span>Garage health<small>Protection, done ticks and what the client sees</small></span><b aria-hidden="true">+</b></summary><GiftPanel vehicle={selectedVehicle} busy={busy} onAction={action} /><VehicleStatus vehicle={selectedVehicle} busy={busy} onSave={f=>action({action:'update_vehicle',vehicle_id:vehicle,...f})}/></details>
          <details className="g-panel admin-disclosure"><summary><span>Client phone and location<small>Filled in for them when they book</small></span><b aria-hidden="true">+</b></summary><ClientContact client={client} busy={busy} onSave={(phone,location,loyal)=>action({action:'set_contact',customer_id:customer,phone,location,loyal},'Client details saved.')}/></details>
          <details className="g-panel admin-disclosure"><summary><span>Client logo<small>Shown top center in their My Garage</small></span><b aria-hidden="true">+</b></summary><ClientLogo client={client} busy={busy} onChanged={load} onError={setError} onNotice={setNotice}/></details>
          <details className="g-panel admin-disclosure"><summary><span>Completed detail & protection<small>Service history, notes and protection applied</small></span><b aria-hidden="true">+</b></summary><div className="admin-service-list">{!!selectedVehicle.garage_services?.length&&<><h3>Completed services</h3>{[...selectedVehicle.garage_services].sort((a,b)=>b.service_date.localeCompare(a.service_date)).map(sv=><div key={sv.id} className="admin-vehicle-row"><span><strong>{sv.title}</strong> · {fmtDate(sv.service_date)}</span><button type="button" className="g-button admin-delete-btn" disabled={busy} onClick={()=>{if(confirm(`Delete "${sv.title}" from ${fmtDate(sv.service_date)}?`))action({action:'delete_service',service_id:sv.id},'Service deleted.')}}>DELETE</button></div>)}</>}</div><form className="g-form" onSubmit={addService}><p className="admin-context">For {vehicleLabel(selectedVehicle)}</p><div className="g-form-row"><label>Completed on<input type="date" max={today()} value={serviceDate} onChange={e=>setServiceDate(e.target.value)} required/></label><label>Service name<input value={title} onChange={e=>setTitle(e.target.value)} required maxLength={140}/></label></div><label>Notes <span className="admin-optional">Optional</span><textarea value={description} onChange={e=>setDescription(e.target.value)} rows="3" maxLength={1500}/></label><div className="g-check-grid"><label><input type="checkbox" checked={sealant} onChange={e=>setSealant(e.target.checked)}/> Paint Ceramic Sealant Applied</label><label><input type="checkbox" checked={coating} onChange={e=>setCoating(e.target.checked)}/> True Ceramic Coating Applied</label><label><input type="checkbox" checked={leather} onChange={e=>setLeather(e.target.checked)}/> Leather Protection Applied</label><label><input type="checkbox" checked={fabric} onChange={e=>setFabric(e.target.checked)}/> Fabric Protection Applied</label></div>{sealant&&<p className="g-inline-help">Starts a new 3-month maintenance cycle, replaces the previous offer and schedules maintenance reminders.</p>}<button className="g-button">SAVE COMPLETED DETAIL</button></form></details>
          <details className="g-panel admin-disclosure"><summary><span>Appointment<small>Add a requested or confirmed visit</small></span><b aria-hidden="true">+</b></summary><form className="g-form" onSubmit={addAppointment}><p className="admin-context">For {vehicleLabel(selectedVehicle)}</p><div className="g-form-row"><label>Date (Eastern)<input type="date" value={apptDate} onChange={e=>setApptDate(e.target.value)} required/></label><label>Time (Eastern)<input type="time" value={apptTime} onChange={e=>setApptTime(e.target.value)} required/></label></div><label>Service<input value={apptService} onChange={e=>setApptService(e.target.value)} required maxLength={140}/></label><label>Status<select value={apptStatus} onChange={e=>setApptStatus(e.target.value)}><option value="confirmed">Confirmed</option><option value="requested">Requested</option></select></label><button className="g-button">SAVE APPOINTMENT</button></form></details>
        </div>}
      </section>
    </fieldset>
    <div className="admin-rewards" style={{display:section==='rewards'?undefined:'none'}}><div className="admin-section-head"><div><p className="g-eyebrow">GROW THE BUSINESS</p><h2>Codes &amp; rewards.</h2></div></div><DiscountCodes codes={discountCodes} busy={busy} onAction={action}/><ReferralLeaders leaders={leaders} customers={customers} busy={busy} partners={partners} onSaveCode={(customer_id,name)=>action({action:'set_referral_code',customer_id,name},'Referral code made.')} onAddPartner={(name,code)=>action({action:'partner_create',name,code},'Referral person added.')} onRedeemPartner={id=>action({action:'partner_redeem',partner_id:id},'Free detail marked used.')}/><EmailList bookings={bookings}/></div>
    <details open style={{display:section==='directory'?undefined:'none'}} className="g-panel admin-disclosure admin-directory"><summary><span>Client directory & history<small>Browse every client, vehicle and photo by date</small></span><b aria-hidden="true">+</b></summary>{loading?<p className="g-muted">Loading clients…</p>:<ClientDashboard customers={sortedCustomers} busy={busy} vehiclesLoaded={vehiclesLoaded} onAddPhoto={dashboardPhoto}/>}</details>
    <footer className="g-footer"><span>A little love. Every detail.</span><a href="/">Back to VVM Details →</a></footer>
  </main>;
}
