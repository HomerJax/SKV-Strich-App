import assert from 'node:assert/strict';
import test from 'node:test';
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { podiumPlace, podiumResult, seasonPodiumTitle } from '../lib/seasons/podium.ts';

test('podium follows competition ranks including shared and skipped places', () => {
 for (const ranks of [[1,2,3,4],[1,1,3,4],[1,2,2,4],[1,2,3,3],[1,1,1,4]]) {
  const rows=ranks.map((rank,i)=>({player_id:i+1,rank}));
  rows.forEach((row)=>assert.deepEqual(podiumResult(rows,row.player_id),{rank:row.rank,place:row.rank<=3?row.rank:null,shared:ranks.filter(r=>r===row.rank).length>1}));
 }
 assert.deepEqual(podiumResult([],1),{rank:null,place:null,shared:false});
 for(const rank of [null,0,-1,4,99,1.5])assert.equal(podiumPlace(rank),null);
});

test('all three original videos retain their approved bytes', () => {
 const sources=JSON.parse(readFileSync(new URL('../public/awards/season-podium-sources.json',import.meta.url)));
 const approved=['cc42c47c313f0e3d7d051302d90056ac56f48bcbefd4beabffc8e3b16f1549fc','0bd285873d0eb3fdff5c94ecbc34f4fde1cff0a056c76a3e3992bad9bd9c0771','734cb8aa985afb2bdae1a8b1c60db4123ea9c9e0476728e362197fdb39a84bab'];
 for (const source of sources) {
  const bytes=readFileSync(new URL('../public/awards/'+source.video,import.meta.url));
  assert.equal(createHash('sha256').update(bytes).digest('hex'),approved[source.place-1]);
 }
});

test('personal season wording includes club, season and tie',()=>{
 assert.equal(seasonPodiumTitle(1,'2026','Saison 2026','SKV Rutesheim AH'),'Du hast die strikr Saison 2026 bei SKV Rutesheim AH gewonnen.');
 assert.match(seasonPodiumTitle(1,'2026','','SKV Rutesheim AH',true),/gemeinsam gewonnen/);
 assert.match(seasonPodiumTitle(2,'2026','','SKV Rutesheim AH',true),/geteilten 2. Platz/);
 assert.match(seasonPodiumTitle(3,'2026','','SKV Rutesheim AH'),/3. Platz/);
 assert.match(seasonPodiumTitle(null,'2026','','SKV Rutesheim AH'),/Das war deine strikr Saison 2026/);
});
