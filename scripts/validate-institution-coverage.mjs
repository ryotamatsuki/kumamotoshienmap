import{readFileSync,readdirSync}from'node:fs';import{resolve,dirname}from'node:path';import{fileURLToPath}from'node:url';const R=resolve(dirname(fileURLToPath(import.meta.url)),'..'),auditDir=resolve(R,'operations/audits'),latest=readdirSync(auditDir).filter(name=>/^institution-coverage-\d{8}-\d{4}\.json$/u.test(name)).sort().at(-1),a=JSON.parse(readFileSync(resolve(auditDir,latest),'utf8'));const U=x=>new Set(x||[]),req=U(a.required_entities),adj=U(a.adjudicated_entities),mentions=U(a.source_mentions);const miss=[...req].filter(x=>!adj.has(x)),unadj=[...mentions].filter(x=>!adj.has(x)),outside=[...mentions].filter(x=>!req.has(x));if(miss.length)throw new Error('required_entities - adjudicated_entities: '+miss.join(','));if(unadj.length)throw new Error('source_mentions - adjudicated_entities: '+unadj.join(','));if(outside.length)throw new Error('source_mentions outside required_entities: '+outside.join(','));for(const k of ['missing_entities','unadjudicated_source_mentions','blocking_unresolved'])if((a[k]||[]).length)throw new Error(k+' must be empty');if(a.summary.municipalities!==45||a.summary.social_welfare_councils!==45)throw new Error('45 municipalities/councils gate');const ids=new Set((a.sources||[]).map(s=>s.source_id));for(const [sid,entities] of Object.entries(a.source_mention_evidence||{})){if(!ids.has(sid))throw new Error('source mention evidence missing source '+sid);for(const e of entities)if(!req.has(e)||!adj.has(e))throw new Error('unclosed source mention '+sid+'/'+e);}for(const x of a.accepted_unresolved||[])for(const k of ['issue_id','state','reason','owner','source_ids','next_review_at'])if(x[k]===undefined)throw new Error('accepted_unresolved metadata '+k);console.log(JSON.stringify({status:'PASS',entities:req.size,source_mentions:mentions.size,municipalities:45,councils:45,accepted_unknown:(a.accepted_unresolved||[]).length}));

if(a.recipient_coverage_file){
 const coverage=JSON.parse(readFileSync(resolve(R,a.recipient_coverage_file),'utf8'));
 if(coverage.reference_at!==a.reference_at)throw new Error('recipient coverage reference mismatch');
 const municipalities=new Set(coverage.municipalities.map(r=>r.entity));
 const councils=new Set(coverage.municipalities.map(r=>r.social_welfare_council));
 if(municipalities.size!==45||councils.size!==45||coverage.municipalities.length!==45)throw new Error('recipient coverage requires 45 municipality and council records');
 const sourceIds=new Set(coverage.sources.map(r=>r.source_id));
 for(const row of coverage.municipalities){
  if(!req.has(row.entity)||!adj.has(row.entity)||!req.has(row.social_welfare_council)||!adj.has(row.social_welfare_council))throw new Error('recipient institution missing '+row.entity);
  for(const facet of ['damage_and_evacuation','certification_and_livelihood','housing','community_recovery','social_welfare_and_volunteers','staff_dispatch','essential_services_and_debris','agriculture_and_business']){
   const item=row.facets?.[facet];
   if(!item?.state||!item.note||!item.source_ids?.length||item.source_ids.some(id=>!sourceIds.has(id)))throw new Error('recipient facet evidence missing '+row.entity+'/'+facet);
  }
 }
}
