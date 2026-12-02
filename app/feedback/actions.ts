"use server";
import {getAuthContext} from "@/lib/auth/context";
import {createAdminClient} from "@/lib/supabase/admin";

const categories=["Etwas funktioniert nicht","Verbesserung / Bedienung","Eine Funktion fehlt","Lob / Sonstiges"];
type Input={category:string;message:string;sender:string;contact:string;team:string;origin:string;requestId:string};
type Result={ok:true}|{ok:false;message:string};
export async function sendFeedback(input:Input):Promise<Result>{
 const ctx=await getAuthContext();
 if(!ctx.user)return {ok:false,message:"Bitte melde dich erneut an."};
 const key=process.env.RESEND_FEEDBACK_API_KEY?.trim();
 if(!key)return {ok:false,message:"Direkter Mailversand ist noch nicht verfügbar."};
 if(!input||typeof input!=="object"||Object.values(input).some(v=>typeof v!=="string"))return {ok:false,message:"Ungültige Eingaben."};
 const {category,message,sender,contact,team,origin,requestId}=input;
 if(!categories.includes(category)||typeof message!=="string"||!message.trim()||message.length>1500||typeof sender!=="string"||sender.length>100||typeof team!=="string"||team.length>100||typeof contact!=="string"||contact.length>180||typeof origin!=="string"||!/^\/(?!\/)[a-zA-Z0-9/_-]{0,180}$/.test(origin)||typeof requestId!=="string"||!/^[a-f0-9-]{36}$/i.test(requestId))return {ok:false,message:"Bitte prüfe deine Eingaben."};
 const reply=contact.trim();
 if(reply&&!/^[^\s@<>(),;:\\"]+@[^\s@<>(),;:\\"]+\.[^\s@<>(),;:\\"]+$/.test(reply))return {ok:false,message:"Bitte prüfe deine E-Mail-Adresse."};
 const db=createAdminClient();
 const {data:allowed,error}=await db.rpc("reserve_feedback_mail",{p_user_id:ctx.user.id});
 if(error){console.error("Feedback quota check failed",error.code);return {ok:false,message:"Versand momentan nicht möglich. Bitte versuche es später erneut."};}
 if(allowed!==true)return {ok:false,message:"Das heutige Feedback-Limit ist erreicht. Du kannst dein Feedback kopieren oder per E-Mail senden."};
 const text=[message.trim(),"","---","Name: "+(sender.trim()||"Nicht angegeben"),"Team: "+(team.trim()||"Nicht angegeben"),"Kontakt: "+(reply||"Nicht angegeben"),"Bereich: "+origin].join("\n");
 try{
  const response=await fetch("https://api.resend.com/emails",{method:"POST",headers:{Authorization:"Bearer "+key,"Content-Type":"application/json","Idempotency-Key":"feedback/"+ctx.user.id+"/"+requestId},body:JSON.stringify({from:"strikr Feedback <noreply@strikr.team>",to:["mb1607@gmx.de"],subject:"strikr Feedback – "+category,text,...(reply?{reply_to:reply}:{})}),signal:AbortSignal.timeout(12000)});
  if(!response.ok){console.error("Feedback mail rejected",response.status);return {ok:false,message:"Dein Feedback konnte nicht verschickt werden. Bitte versuche es erneut oder nutze die Mail-Alternative."};}
  const result=await response.json();
  if(!result.id)return {ok:false,message:"Der Versand konnte nicht bestätigt werden."};
  return {ok:true};
 }catch{ return {ok:false,message:"Der Versand konnte nicht bestätigt werden. Bitte versuche es erneut."}; }
}
