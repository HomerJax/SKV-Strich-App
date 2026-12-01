/* eslint-disable @next/next/no-img-element */
import type { ExtendedResultShareData } from "./result-share.types";

export default function PersonalWinnerCard({data,story=false}:{data:ExtendedResultShareData;story?:boolean}) {
  const name=data.personalWinnerName || "strikr";
  const en=data.locale==="en";
  const logo=data.strikrLogoUrl || data.branding.appLogoUrl;
  const club=data.clubName || data.branding.clubName;
  const accent="#baf36a";
  const team=data.personalTeamName || (en?"Winning team":"Siegerteam");
  const focusX=Math.max(0,Math.min(1,data.winnerPhotoFocusX??0.5));
  const focusY=Math.max(0,Math.min(1,data.winnerPhotoFocusY??0.5));
  const zoom=Math.max(0.75,Math.min(2.5,data.winnerPhotoZoom??1))*100;
  return <div style={{display:"flex",flexDirection:"column",width:1080,height:story?1920:1350,background:"#101511",color:"#f8faf5",padding:story?"285px 54px 285px":"48px 54px",overflow:"hidden"}}>
    <div style={{display:"flex",alignItems:"center",justifyContent:"space-between",marginBottom:30}}>
      <div style={{display:"flex",flexDirection:"column",gap:6}}><span style={{fontSize:24,letterSpacing:3,fontWeight:800,color:accent}}>{en?"MY TRAINING WIN":"MEIN TRAININGSSIEG"}</span><span style={{fontSize:24,color:"#b7c0b7"}}>{club}</span></div>
      <div style={{display:"flex",alignItems:"center",gap:10}}>{logo?<img src={logo} width={52} height={52} style={{borderRadius:12}} alt="strikr"/>:null}<span style={{fontSize:34,fontWeight:900}}>strikr</span></div>
    </div>
    <div style={{display:"flex",alignItems:"center",gap:28,marginBottom:34}}>
      <div style={{display:"flex",width:174,height:174,borderRadius:87,border:"3px solid "+accent,background:"#29372b",overflow:"hidden",alignItems:"center",justifyContent:"center",flexShrink:0}}>{data.personalPhotoUrl?<img src={data.personalPhotoUrl} width={168} height={168} style={{width:168,height:168,objectFit:"cover"}} alt={name}/>:<span style={{fontSize:62,fontWeight:900,color:accent}}>{name.slice(0,2).toUpperCase()}</span>}</div>
      <div style={{display:"flex",flexDirection:"column",flex:1,minWidth:0,gap:12}}>
        <span style={{fontSize:name.length>20?46:name.length>14?56:72,fontWeight:900,letterSpacing:-2,lineHeight:1.04}}>{name}</span>
        <div style={{display:"flex",alignItems:"center",gap:16,fontSize:30,fontWeight:700,color:"#c4cdc3"}}><span>{team}</span><span style={{color:accent,fontSize:40,fontWeight:900}}>{data.goalsA}:{data.goalsB}</span></div>
        <span style={{fontSize:23,color:"#a6b0a7"}}>{data.date}</span>
      </div>
    </div>
    <div style={{display:"flex",position:"relative",flex:1,minHeight:0,overflow:"hidden",borderRadius:24,background:"#1b231d",alignItems:"center",justifyContent:"center"}}>
      {data.winnerPhotoUrl?<img src={data.winnerPhotoUrl} width={972} height={800} style={{position:"absolute",left:((100-zoom)*focusX)+"%",top:((100-zoom)*focusY)+"%",width:zoom+"%",height:zoom+"%",objectFit:"contain"}} alt={en?"Winning team":"Siegerteam"}/>:<span style={{fontSize:32,color:"#a6b0a7"}}>{en?"Winning team":"Siegerfoto"}</span>}
    </div>
    <div style={{display:"flex",alignItems:"center",justifyContent:"space-between",paddingTop:22,fontSize:22,color:"#a6b0a7"}}><span>@getstrikr</span><span style={{color:accent,fontWeight:800}}>strikr.team</span></div>
  </div>;
}
