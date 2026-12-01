/* eslint-disable @next/next/no-img-element */
import type { ExtendedResultShareData } from "./result-share.types";
import { pickResultShareColorway } from "./result-share.colorways";

export default function PersonalWinnerCard({data,story=false}:{data:ExtendedResultShareData;story?:boolean}) {
  const name=data.personalWinnerName || "strikr";
  const en=data.locale==="en";
  const logo=data.strikrLogoUrl || data.branding.appLogoUrl;
  const club=data.clubName || data.branding.clubName;
  const color=pickResultShareColorway(data.sessionId);
  const team=data.personalTeamName || (en?"Winning team":"Siegerteam");
  const h=data.personalHighlight;
  const highlight=h?.kind==="streak"?(en?`${h.value} WINS IN A ROW`:`${h.value}. SIEG IN FOLGE`):h?.kind==="milestone"?(en?`${h.value} SEASON WINS`:`${h.value}. SAISONSIEG`):h?.kind==="first"?(en?"FIRST SEASON WIN.":"ERSTER SAISONSIEG."):h?.kind==="rate"?(en?`${h.value}% WIN RATE`:`${h.value} % SIEGQUOTE`):null;
  return <div style={{display:"flex",width:1080,height:story?1920:1350,background:"#020617",position:"relative",color:"white"}}>
    <div style={{display:"flex",position:"absolute",left:20,top:story?305:20,width:1040,height:1310,overflow:"hidden",borderRadius:32,background:"#020617"}}>
      <div style={{display:"flex",position:"absolute",top:0,left:0,width:1040,height:310,background:color.topBackground}}/>
      <div style={{display:"flex",position:"absolute",left:40,right:40,top:20,height:88,alignItems:"center",justifyContent:"space-between"}}>
        <div style={{display:"flex",flexDirection:"column",gap:4}}><span style={{fontSize:36,fontWeight:900,letterSpacing:-0.8}}>{en?"YES. TRAINING WIN.":"YES. TRAININGSSIEG."}</span><span style={{fontSize:23}}>{club}</span></div>
        <div style={{display:"flex",alignItems:"center",gap:10}}>{logo?<img src={logo} width={48} height={48} style={{borderRadius:10}} alt="strikr"/>:null}<span style={{fontSize:32,fontWeight:900}}>strikr</span></div>
      </div>
      <div style={{display:"flex",position:"absolute",left:40,right:40,top:116,height:160,alignItems:"center",gap:25}}>
        <div style={{display:"flex",width:150,height:150,borderRadius:18,background:"#172033",alignItems:"center",justifyContent:"center",flexShrink:0,overflow:"hidden"}}>
          {data.personalPhotoUrl?<img src={data.personalPhotoUrl} width={150} height={150} style={{width:150,height:150,objectFit:"cover",borderRadius:18}} alt={name}/>:<span style={{fontSize:58,fontWeight:900}}>{name.slice(0,2).toUpperCase()}</span>}
        </div>
        <div style={{display:"flex",flexDirection:"column",flex:1,minWidth:0,gap:10}}><span style={{fontSize:name.length>20?46:name.length>14?58:86,fontWeight:900,letterSpacing:-2,lineHeight:1}}>{name}</span><span style={{fontSize:27,fontWeight:700}}>{en?`Won with ${team}`:`Mit ${team} gewonnen`} · {data.date}</span></div>
      </div>
      <div style={{display:"flex",position:"absolute",left:0,top:310,width:1040,height:790,background:"#101827",alignItems:"center",justifyContent:"center"}}>
        {data.winnerPhotoUrl?<img src={data.winnerPhotoUrl} width={1040} height={790} style={{width:1040,height:790,objectFit:"contain"}} alt={en?"Winning team":"Siegerteam"}/>:<span style={{fontSize:32,color:"#94a3b8"}}>{en?"No team photo available":"Kein Siegerfoto vorhanden"}</span>}
      </div>
      <div style={{display:"flex",position:"absolute",left:38,right:38,top:1110,height:132,alignItems:"center",justifyContent:"space-between"}}>
        <span style={{fontSize:156,fontWeight:900,lineHeight:1,letterSpacing:-5,color:color.accent}}>{data.goalsA}:{data.goalsB}</span>
        <span style={{fontSize:highlight?40:48,fontWeight:900,color:color.accent,letterSpacing:-1}}>{highlight || (en?"MY NIGHT.":"MEIN ABEND.")}</span>
      </div>
      <div style={{display:"flex",position:"absolute",left:42,right:42,bottom:22,justifyContent:"space-between",fontSize:22,color:"#cbd5e1"}}><span>@getstrikr</span><span style={{color:color.accent,fontWeight:800}}>strikr.team</span></div>
    </div>
  </div>;
}
