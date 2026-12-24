const STAGES={report:"Report",contain:"Contain",investigate:"Investigate",recover:"Recover",verify:"Check",closed:"Stay safe"};
const view=document.getElementById("view"),errorBox=document.getElementById("error");
let incident=null,asking=false;
const esc=s=>String(s).replace(/[&<>"']/g,c=>`&#${c.charCodeAt(0)};`);
const chips=ids=>ids.map(id=>`<button class="ev" data-ev="${esc(id)}">Proof ${esc(id)}</button>`).join("");

function problem(detail){
  if(typeof detail==="string")return detail;
  if(Array.isArray(detail)&&detail.length)return detail[0].msg.replace("Value error, ","")+` (${detail[0].loc.slice(1).join(" ")}).`;
  return "The request was refused.";
}
async function call(path,body,method="POST"){
  errorBox.textContent="";
  try{
    const r=await fetch(path,body===undefined?{}:{method,headers:{"Content-Type":"application/json"},body:JSON.stringify(body)});
    const data=await r.json();
    if(!r.ok){fail(problem(data.detail));return null}
    return data;
  }catch(e){fail("Can’t reach the server. Check that it is running, then try again.");return null}
}
function fail(text){errorBox.textContent=text;errorBox.scrollIntoView({block:"center"})}
async function act(path,body={}){
  const next=await call(`/api/incidents/${incident.id}/${path}`,body);
  if(next){incident=next;draw()}
}
function draw(){
  const stage=incident?incident.stage:"report";
  document.getElementById("track").innerHTML=Object.entries(STAGES).map(([k,v])=>`<li ${k===stage?'aria-current="step"':""}>${v}</li>`).join("");
  asking&&!incident?questions():SCREENS[stage]();
  view.focus({preventScroll:true});scrollTo(0,0);
}
function map(m){
  const cols={},pos={};
  const others=m.accounts.filter(a=>a.id!==m.start.id);
  if(!others.length)return `<p>We found no route from ${esc(m.start.label)} to your other accounts.</p>`;
  others.forEach(a=>(cols[a.hops]??=[]).push(a));
  const n=Math.max(...Object.keys(cols).map(Number)),rows=Math.max(...Object.values(cols).map(c=>c.length));
  const H=rows*84+20,step=(720-170)/n;
  pos[m.start.id]={x:0,y:H/2-28};
  for(const h in cols)cols[h].forEach((a,i)=>pos[a.id]={x:h*step,y:(i+.5)*H/cols[h].length-28});
  const lines=m.links.filter(l=>pos[l.from]&&pos[l.to]).map(l=>{
    const a=pos[l.from],b=pos[l.to];
    const d=a.x===b.x?`M${a.x+85} ${a.y<b.y?a.y+56:a.y}L${b.x+85} ${a.y<b.y?b.y:b.y+56}`:`M${a.x+170} ${a.y+28}L${b.x} ${b.y+28}`;
    return `<path d="${d}" fill="none" stroke="var(--quiet)" stroke-width="${l.basis==="proven"?4:2}" ${l.basis==="possible"?'stroke-dasharray="6 5"':""}/>`}).join("");
  const box=(p,t,s,c)=>`<rect x="${p.x+1}" y="${p.y}" width="168" height="56" rx="6" fill="var(--page)" stroke="var(${c})" stroke-width="2.5"/><text x="${p.x+12}" y="${p.y+24}" font-weight="700">${esc(t.length>17?t.slice(0,16)+"…":t)}</text><text class="sub" x="${p.x+12}" y="${p.y+43}">${esc(s)}</text>`;
  return `<div class="map"><svg viewBox="0 0 720 ${H}" role="img" aria-label="Map from the hacked device to the accounts it could open. The recovery steps list the same accounts in order.">${lines}${box(pos[m.start.id],m.start.label,`Hacked ${m.start.kind}`,"--ink")}${others.map(a=>box(pos[a.id],a.label,`${a.risk} risk${a.two_factor?", two-factor on":""}`,"--"+a.risk)).join("")}</svg></div><p class="quiet">Thick line: evidence shows sign-in details were read. Thin line: malware ran, so they may have been. Dashed line: possible route, based on how your accounts are set up.</p>${m.not_reached.length?`<p>No route found to: ${m.not_reached.map(esc).join(", ")}.</p>`:""}`;
}
function findings(){
  const sure={confirmed:"Confirmed",likely:"Likely",possible:"Possible"};
  return `<p><a href="/api/incidents/${incident.id}/report" target="_blank" rel="noopener">Open the incident report</a> to print or share.</p><h2>What happened</h2><p class="quiet">${incident.written_by==="ai"?"AI worded these findings. Rules checked them against the evidence.":"Written by fixed rules, without AI."}</p><ul class="rows">${incident.claims.length?"":"<li>We don’t have enough evidence to say.</li>"}${incident.claims.map(c=>`<li><span class="how">${sure[c.confidence]}:</span> ${esc(c.text)}<br>${chips(c.evidence)}</li>`).join("")}</ul>
  <h2>What the attacker could reach</h2>${map(incident.map)}
  <h2>Timeline</h2><ol class="rows">${incident.timeline.map(e=>`<li class="time" id="ev-${esc(e.id)}" tabindex="-1"><span class="quiet">${{collected_at:"Seen ",reported_at:"Reported "}[e.time_meaning]||""}${new Date(e.time).toLocaleString([],{month:"short",day:"numeric",hour:"2-digit",minute:"2-digit"})}</span><span>${esc(e.detail)} <span class="quiet">(${esc(e.id)})</span></span></li>`).join("")}</ol>`;
}
const TYPES={email:"Email",bank:"Bank or payments",work:"Work",shopping:"Shopping",social:"Social media",other:"Something else"};
const tick=(name,text)=>`<label class="tick"><input type="checkbox" data-f="${name}"><span>${text}</span></label>`;
function accountCard(){
  const d=document.createElement("div");d.className="acc";
  d.innerHTML=`<div class="two"><label>Account name<input type="text" data-f="name" maxlength="60" placeholder="Gmail"></label>
  <label>Type<select data-f="type">${Object.entries(TYPES).map(([k,v])=>`<option value="${k}">${v}</option>`).join("")}</select></label></div>
  ${tick("two_factor","Two-factor login is on")}${tick("signed_in_on_device","I was signed in on the affected device")}${tick("saved_on_device","Its password was saved on the affected device")}${tick("strange_activity","I’ve seen activity I don’t recognise")}
  <div class="two"><label>Password resets go to<select data-f="resets_through" data-names></select></label><label>Same password as<select data-f="same_password_as" data-names></select></label></div>
  <button type="button" class="plain small" style="margin:8px 0 0" data-remove>Remove account</button>`;
  return d;
}
function refreshNames(){
  const names=[...view.querySelectorAll('[data-f=name]')].map(i=>i.value.trim()).filter(Boolean);
  view.querySelectorAll("[data-names]").forEach(s=>{
    const own=s.closest(".acc")?.querySelector("[data-f=name]").value.trim(),keep=s.value;
    s.innerHTML=`<option value="">${s.id==="hacked"?"The device itself":"None, or not sure"}</option>`+names.filter(n=>n!==own).map(n=>`<option>${esc(n)}</option>`).join("");
    s.value=names.includes(keep)&&keep!==own?keep:"";
  });
}
function questions(){
  view.innerHTML=`<h1>Tell us what you know</h1><p>Guesses are fine. <b>Never type a password here.</b> Your answers are saved on this computer, without encryption.</p>
  <label>What happened, in your own words<textarea id="story" rows="3" maxlength="1000"></textarea></label>
  <label>Name of the affected device<input type="text" id="device" maxlength="60" value="My computer"></label>
  ${tick("ran_suspicious_program","I ran a program or file I don’t trust")}${tick("files_locked","My files won’t open, or something is demanding payment")}
  <fieldset><legend>Your important accounts</legend><p>Start with email and banking.</p><div id="accounts"></div><button class="plain" data-add>Add another account</button></fieldset>
  <fieldset><legend>Where it started</legend><label>What was hacked first?<select id="hacked" data-names></select></label></fieldset>
  <fieldset><legend>Evidence file, if you have one</legend><label>File from the collector (.json)<input type="file" id="file" accept=".json"></label></fieldset>
  <button class="go" data-submit>Start recovery</button><button class="plain" data-again>Cancel</button>`;
  document.getElementById("accounts").append(accountCard(),accountCard());refreshNames();
}
async function readFile(){
  const f=document.getElementById("file").files[0];if(!f)return [];
  try{const data=JSON.parse(await f.text());if(Array.isArray(data))return data}catch{}
  fail("That file isn’t a list of evidence. Choose the .json file the collector made.");return null;
}
async function submitQuestions(){
  const val=el=>el.type==="checkbox"?el.checked:el.value.trim()||null;
  const accounts=[...view.querySelectorAll(".acc")].map(c=>Object.fromEntries([...c.querySelectorAll("[data-f]")].map(e=>[e.dataset.f,val(e)]))).filter(a=>a.name);
  if(!accounts.length)return fail("Add at least one account name.");
  const evidence=await readFile();if(!evidence)return;
  const body={description:document.getElementById("story").value.trim(),device:document.getElementById("device").value.trim()||"My computer",hacked_account:document.getElementById("hacked").value||null,accounts,evidence};
  for(const k of ["ran_suspicious_program","files_locked"])body[k]=view.querySelector(`[data-f=${k}]`).checked;
  const n=await call("/api/incidents",body);if(n){incident=n;asking=false;draw()}
}
view.addEventListener("input",e=>{if(e.target.dataset.f==="name")refreshNames()});
const SCREENS={
  async report(){
    const [list,old]=[await call("/api/scenarios"),await call("/api/incidents")];if(!list||!old)return;
    view.innerHTML=`<h1>What happened to you?</h1><p>If you can, use a device that wasn’t hacked.</p>
    <button class="go" data-ask>Describe your own incident</button>
    <h2>Or practise with a made-up attack</h2>${list.map(s=>`<button class="pick" data-start="${esc(s.id)}"><b>${esc(s.title)}</b>“${esc(s.user_report)}”</button>`).join("")}
    ${old.length?`<h2>Saved on this computer</h2><ul class="rows">${old.map(o=>`<li class="saved"><span>${esc(o.title)}${o.practice?" (practice)":""}, ${new Date(o.created).toLocaleString()}: ${STAGES[o.stage]}</span><span><button class="plain small" data-open="${o.id}">Open</button><button class="plain small" data-delete="${o.id}">Delete</button></span></li>`).join("")}</ul>`:""}`;
  },
  contain(){
    view.innerHTML=`<h1>Stop the damage first</h1>${incident.verification?`<p class="high how">${esc(incident.verification)}</p>`:""}<ol>${incident.containment.map(c=>`<li><p>${esc(c)}</p></li>`).join("")}</ol><button class="go" data-act="contain">I’ve done this</button>`;
  },
  investigate(){view.innerHTML=`<h1>Find out what happened</h1><p>We’ll read the evidence from the affected device and build a timeline. This doesn’t change anything on it.</p><button class="go" data-act="investigate">Investigate</button>`},
  recover(){
    const s=incident.severity,i=incident.plan.findIndex(p=>!p.done),step=incident.plan[i];
    view.innerHTML=`<h1>${s.route==="escalate"?"You need a person to help with this":"You can recover from this step by step"}</h1>
    <p>Severity: <span class="how ${s.level}">${s.level}</span> (${s.score} out of 100). ${s.reasons.map(esc).join(" ")}</p>
    <div class="now"><p class="quiet">Step ${i+1} of ${incident.plan.length}</p><h2>${esc(step.title)}</h2><p>${esc(step.detail)}</p>${chips(step.evidence)}<div><button class="go" data-act="steps/${step.id}/done">I’ve done this</button></div></div>${i+1<incident.plan.length?`<p class="quiet">After this: ${incident.plan.slice(i+1).map(p=>esc(p.title)).join(", ")}.</p>`:""}${findings()}`;
  },
  verify(){view.innerHTML=`<h1>Check that it worked</h1><p>${incident.practice?"This is practice, so choose the result you want to see.":"Look again for strange sign-ins, unknown programs and anything else you noticed at the start."}</p><button class="go" data-rescan="clean">Nothing found</button><button class="plain" data-rescan="threat_remains">Threat still there</button>${incident.practice?"":`<h2>Have a new evidence file?</h2><label>Evidence file from the collector (.json)<input type="file" id="file" accept=".json"></label><button class="plain" data-upload>Check this file</button>`}`},
  closed(){view.innerHTML=`<h1>Recovery finished</h1><p>${esc(incident.verification)}</p><h2>Keep it from happening again</h2><ul>${incident.hardening.map(h=>`<li><p>${esc(h)}</p></li>`).join("")}</ul><button class="plain" data-again>Start again</button>${findings()}`}
};
view.addEventListener("click",async e=>{
  const b=e.target.closest("button");if(!b)return;const d=b.dataset;
  if(d.ev){
    document.querySelectorAll(".lit").forEach(x=>x.classList.remove("lit"));
    const row=document.getElementById("ev-"+d.ev);row.classList.add("lit");row.focus({preventScroll:true});row.scrollIntoView({block:"center"});return}
  b.disabled=true;
  if(d.start){const n=await call("/api/incidents/practice",{scenario:d.start});if(n){incident=n;draw()}}
  else if(d.act)await act(d.act);
  else if(d.rescan)await act("verify",{outcome:d.rescan});
  else if("again" in d){incident=null;asking=false;draw()}
  else if("ask" in d){asking=true;draw()}
  else if("add" in d){document.getElementById("accounts").append(accountCard());refreshNames();view.querySelector(".acc:last-child input").focus()}
  else if("remove" in d){b.closest(".acc").remove();refreshNames()}
  else if("submit" in d)await submitQuestions();
  else if("upload" in d){if(!document.getElementById("file").files.length)fail("Choose an evidence file first.");else{const evidence=await readFile();if(evidence)await act("verify",{evidence})}}
  else if(d.open){const n=await call("/api/incidents/"+d.open);if(n){incident=n;draw()}}
  else if(d.delete){
    if(b.textContent==="Delete"){b.textContent="Delete for good"}
    else if(await call("/api/incidents/"+d.delete,{},"DELETE"))draw()}
  b.disabled=false;
});
draw();
