import test from "node:test";
import assert from "node:assert/strict";
import { cleanInteractionMetadata, isInteractionEvent } from "../lib/analytics/interaction-events.ts";
test("recognizes new product events but not arbitrary events",()=>{
 assert.equal(isInteractionEvent("recap_all_cards_viewed"),true);
 assert.equal(isInteractionEvent("popup_view"),true);
 assert.equal(isInteractionEvent("arbitrary"),false);
});
test("drops text, user agent, payment amounts, user and club overrides",()=>{
 assert.deepEqual(cleanInteractionMetadata({feature:"season_recap",card:"rank_history",position:4,total:20,year:2026,platform:"ios",name:"Name",text:"Chat",user_agent:"raw",amount:123,user_id:"x",club_id:"y"}),{feature:"season_recap",card:"rank_history",platform:"ios",position:4,total:20,year:2026});
});
test("rejects malformed or missing feature identifiers",()=>{
 for(const value of [null,[],{}, {feature:"text with spaces"},{feature:"hello@example.com"},{feature:"<script>"}])assert.equal(cleanInteractionMetadata(value),null);
});
test("rejects arbitrary field types and invalid numeric bounds",()=>{
 assert.deepEqual(cleanInteractionMetadata({feature:"season_recap",position:1.5,total:-1,year:9999,action:["hello"],format:"a b",platform:"ios"}),{feature:"season_recap",platform:"ios"});
});
