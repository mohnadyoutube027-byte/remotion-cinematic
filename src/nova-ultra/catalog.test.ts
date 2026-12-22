import {describe,expect,it} from "vitest";
import {planProduction,studioModes} from "./catalog";
import type {StudioRequest} from "./catalog";
const request:StudioRequest={mode:"stickman",topic:"الاستماع",language:"ar",durationSeconds:60,format:"portrait",budgetMode:"local"};
describe("NOVA Ultra",()=>{
 it("lists eight modes",()=>expect(Object.keys(studioModes)).toHaveLength(8));
 it("plans a 60-second portrait without paid permission",()=>expect(planProduction(request)).toMatchObject({width:1080,height:1920,fps:30,durationInFrames:1800,paidCallsAllowed:false}));
 it("does not claim unimplemented adapters are dispatchable",()=>expect(planProduction({...request,mode:"chalk"}).canDispatch).toBe(false));
 it("rejects empty topics and invalid duration",()=>{
 expect(()=>planProduction({...request,topic:" "})).toThrow();
 expect(()=>planProduction({...request,durationSeconds:0})).toThrow();
 });
});
