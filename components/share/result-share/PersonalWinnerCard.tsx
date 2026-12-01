/* eslint-disable @next/next/no-img-element */
import type { ExtendedResultShareData } from "./result-share.types";

export default function PersonalWinnerCard({data,story=false}:{data:ExtendedResultShareData;story?:boolean}) {
  const name=data.personalWinnerName || "strikr";
  const en=data.locale==="en";
  const logo=data.strikrLogoUrl || data.branding.appLogoUrl;
  const club=data.clubName || data.branding.clubName;
  const team=data.personalTeamName || (en?"Winning team":"Siegerteam");
  const accent="#baf36a";
  const portrait=story?570:440;
  return <div style={{display:"flex",flexDirection:"column",width:1080,height:story?1920:1350,background:"#101511",color:"#f8faf5",padding:story?"250px 72px 240px":"58px 64px 60px",position:"relative",overflow:"hidden"}}>
    <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",marginBottom:30}}>
      <div style={{display:"flex",flexDirection:"column",gap:6}}>
        <div style={{display:"flex",fontSize:24,letterSpacing:4,fontWeight:700,color:accent}}>{en?"PERSONAL WIN":"MEIN TRAININGSSIEG"}</div>
        <div style={{display:"flex",fontSize:25,color:"#a6b0a7"}}>{club}</div>
      </div>
      <div style={{display:"flex",alignItems:"center",gap:12}}>{logo?<img src={logo} width={66} height={66} style={{borderRadius:14}} alt="strikr"/>:null}<span style={{fontSize:38,fontWeight:900}}>strikr</span></div>
    </div>
    <div style={{display:"flex",position:"relative",height:portrait+42,flexShrink:0,alignItems:"center",justifyContent:"center",background:"#202a22",borderRadius:28,overflow:"hidden"}}>
      {data.winnerPhotoUrl?<img src={data.winnerPhotoUrl} width={952} height={portrait+42} style={{position:"absolute",left:0,top:0,width:"100%",height:"100%",objectFit:"cover",opacity:0.19}} alt=""/>:null}
      <div style={{display:"flex",width:portrait,height:portrait,borderRadius:portrait/2,background:"#303b30",border:"5px solid "+accent,overflow:"hidden",alignItems:"center",justifyContent:"center"}}>
        {data.personalPhotoUrl?<img src={data.personalPhotoUrl} width={portrait-10} height={portrait-10} style={{width:portrait-10,height:portrait-10,objectFit:"cover"}} alt={name}/>:<span style={{display:"flex",fontSize:portrait*0.32,fontWeight:800,color:accent}}>{name.slice(0,2).toUpperCase()}</span>}
      </div>
    </div>
    <div style={{display:"flex",flexDirection:"column",marginTop:30,gap:8}}>
      <div style={{display:"flex",fontSize:24,color:accent,letterSpacing:3,fontWeight:800}}>{en?"WINNER":"SIEGER"}</div>
      <div style={{display:"flex",fontSize:name.length>20?56:name.length>14?70:94,fontWeight:900,letterSpacing:-2,lineHeight:1.04}}>{name}</div>
      <div style={{display:"flex",fontSize:27,color:"#c4cdc3"}}>{team}</div>
    </div>
    <div style={{display:"flex",alignItems:"center",justifyContent:"space-between",marginTop:36,borderTop:"1px solid #485248",borderBottom:"1px solid #485248",padding:"22px 0"}}>
      <div style={{display:"flex",flexDirection:"column",gap:4}}><span style={{fontSize:20,color:"#a6b0a7",letterSpacing:2}}>{data.personalGameCount && data.personalGameCount>1?(en?"GAMES WON":"SPIELSIEGE"):(en?"RESULT":"ERGEBNIS")}</span><span style={{fontSize:78,fontWeight:900,color:accent,lineHeight:1}}>{data.goalsA}:{data.goalsB}</span></div>
      <div style={{display:"flex",flexDirection:"column",alignItems:"flex-end",gap:10}}><span style={{fontSize:26,fontWeight:700}}>{en?"Training win":"Trainingssieg"}</span><span style={{fontSize:23,color:"#a6b0a7"}}>{data.date}</span></div>
    </div>
    <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",marginTop:"auto",paddingTop:20,fontSize:23,color:"#a6b0a7"}}><span>@getstrikr</span><span style={{color:accent,fontWeight:800}}>strikr.team</span></div>
  </div>;
}
