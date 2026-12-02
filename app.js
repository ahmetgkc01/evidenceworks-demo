const $=id=>document.getElementById(id);
const stop=new Set('the a an is are what how does do for of to in and on with this'.split(' '));
function tokens(text){return new Set((text.toLowerCase().match(/[\p{L}\p{N}_]+/gu)||[]).filter(t=>!stop.has(t)))}
function retrieve(question,documents){
 const query=tokens(question),corpus=[];
 for(const doc of documents){const words=doc.text.trim().split(/\s+/);for(let start=0;start<words.length;start+=140){corpus.push({id:`${doc.id}:${start/140}`,document:doc.id,title:doc.title,text:words.slice(start,start+180).join(' ')})}}
 const terms=corpus.map(c=>tokens(c.text));
 return corpus.map((c,i)=>({...c,score:[...query].filter(t=>terms[i].has(t)).reduce((sum,t)=>sum+Math.log(1+corpus.length/(1+terms.filter(s=>s.has(t)).length)),0)})).filter(c=>c.score>0).sort((a,b)=>b.score-a.score).slice(0,3);
}
function extract(evidence){
 const fields=[],types=new Set();
 const rules=[['invoice_number',/Invoice\s+(INV-\d+)/i],['amount',/Invoice amount:\s*(\d+(?:\.\d+)?)/i],['currency',/Invoice amount:\s*\d+(?:\.\d+)?\s+([A-Z]{3})/],['payment_deadline',/Invoice payment deadline:\s*([^.!?]+)/i],['retention_period',/documents are retained for\s+(\d+ days)/i],['deletion_period',/Deletion requests are completed within\s+(\d+ days)/i]];
 for(const c of evidence){if(/Invoice INV-\d+/i.test(c.text))types.add('invoice');if(/DEMO POLICY/i.test(c.text))types.add('policy');for(const [field,rule] of rules){const m=c.text.match(rule);if(m&&!fields.some(f=>f.field===field)){fields.push({field,value:m[1],chunk_id:c.id,quote:m[0]})}}}
 return {method:'Explicit rules, no LLM inference',classification:types.size>1?'mixed':([...types][0]||'unknown'),fields};
}
function validate(documents){
 if(!Array.isArray(documents)||!documents.length||documents.length>10)throw Error('Provide between 1 and 10 documents.');
 const ids=new Set();for(const d of documents){if(!d||typeof d.id!=='string'||!/^[-\p{L}\p{N}_]{1,80}$/u.test(d.id)||ids.has(d.id))throw Error('Document IDs must be unique, 1–80 letters, numbers, hyphens or underscores.');ids.add(d.id);if(typeof d.title!=='string'||!d.title.trim()||d.title.length>200)throw Error('Each document needs a title (up to 200 characters).');if(typeof d.text!=='string'||!d.text.trim()||d.text.length>100000)throw Error('Each document needs text (up to 100,000 characters).')}
}
fetch('sample.json').then(r=>{if(!r.ok)throw Error('Sample could not be loaded.');return r.json()}).then(s=>{$('question').value=s.question;$('documents').value=JSON.stringify(s.documents,null,2)}).catch(e=>{$('status').textContent=e.message});
$('run').onclick=()=>{
 $('run').disabled=true;$('status').className='';$('evidence').replaceChildren();$('output').textContent='';$('metrics').textContent='';
 try{const question=$('question').value.trim();if(!question||question.length>2000)throw Error('Enter a question (up to 2,000 characters).');const docs=JSON.parse($('documents').value);validate(docs);const start=performance.now();const evidence=retrieve(question,docs);const result=$('mode').value==='extract'?extract(evidence):null;const ms=performance.now()-start;
 $('status').textContent=!evidence.length?'Insufficient evidence. No model called.':result?'Rule-based classification and extraction completed. No model called.':'Relevant passages retrieved. No model called.';
 $('metrics').textContent=`${ms.toFixed(2)} ms browser processing · ${evidence.length} passages · lexical retrieval`;
 for(const c of evidence){const el=document.createElement('div');el.className='evidence';const title=document.createElement('strong');title.textContent=c.title+' ['+c.id+']';const p=document.createElement('p');p.textContent=c.text;el.append(title,p);$('evidence').append(el)}
 $('output').textContent=result?JSON.stringify(result,null,2):'Choose rule-based extraction to inspect sample fields and exact source quotes.';
 }catch(e){$('status').className='error';$('status').textContent=e.message}finally{$('run').disabled=false}
};
