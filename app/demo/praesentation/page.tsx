import DemoApp from "../DemoApp";
import { DEMO_CLUB } from "@/lib/demo/data";
export const metadata={title:"strikr Präsentation",robots:{index:false,follow:false}};
export default function Page(){return <DemoApp logoUrl={DEMO_CLUB.logoUrl} recording/>;}
