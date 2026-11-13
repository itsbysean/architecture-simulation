import { readFile,writeFile } from 'node:fs/promises';
const api=await import('../artifacts/m10-task05/review/engine.mjs');
const model=JSON.parse(await readFile('artifacts/m10-task05/fixtures/late-spike.json','utf8'));
const collector=new api.VisualizationCollector(api.modelHash(model),model.simulation.seed,model),simulation=new api.Simulation(model,{observation:collector.observe});
while(!simulation.terminal)simulation.batch();
const result=simulation.result(),data=collector.finish(result),encoded=api.encodeVisualization(data);
const bins=Array.from({length:10},(_,i)=>({fromUs:i*3000000,toUs:i===9?result.simulatedUntilUs:(i+1)*3000000,arrivals:0,events:0,rejectionCues:0,failureCues:0,e2eCues:0}));
for(const e of data.events){const b=bins[Math.min(9,Math.floor(e.timeUs/3000000))];b.events++;if(e.type==='arrival')b.arrivals++;if(e.phase==='rejected')b.rejectionCues++;if(e.outcome==='failure')b.failureCues++;if(e.type==='e2e-completed')b.e2eCues++;}
await writeFile('artifacts/m10-task05/sampling-coverage.json',JSON.stringify({method:'Actual deterministic DES collector for unchanged30-second late-spike fixture; first nine bins are3s and the final bin includes modeled drain; sampled cues never substitute for exact results. No full unbounded history retained.',modelHash:api.modelHash(model),resultSha256:api.fileHash(api.canonicalJson(result)),visualizationSha256:encoded.manifest.sha256,bytes:encoded.manifest.bytes,coverage:data.coverage,bins,final:{http:result.http,e2e:result.e2e,messages:result.messages,simulatedUntilUs:result.simulatedUntilUs},pass:bins.every(b=>b.arrivals>0)&&bins.at(-1).rejectionCues>0&&encoded.manifest.bytes<=2097152},null,2)+'\n');
