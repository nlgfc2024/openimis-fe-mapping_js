// NODE_PATH=../openimis-fe_js/node_modules node test/summary.test.js
const assert=require('assert');
const path=require('path');
const {JSDOM}=require('jsdom');
const dom=new JSDOM('<html><body></body></html>',{url:'http://localhost',pretendToBeVisual:true});
global.window=dom.window;global.document=dom.window.document;global.navigator=dom.window.navigator;
const React=require('react'),ReactDOM=require('react-dom');
const {act}=require('react-dom/test-utils');
let mode='normal',pending=null;
const operations=[];
const result={status:'available',scope:'district',scopeName:'Dedza',individualCount:12,householdCount:8,householdsWithGps:6,
 projectCount:4,openProjectCount:3,gender:{male:5,female:7,other:0,unknown:0},calculatedAt:'2026-11-30T09:00:00Z'};
const dispatch=action=>{
 operations.push(action);
 if(action.variables.reference==='pending')return new Promise(resolve=>{pending=resolve;});
 if(mode==='error')return Promise.resolve({error:true});
 const summary=mode==='unmatched'?{status:'unmatched',scope:'micro_catchment'}:{...result,
   scopeName:action.variables.project?'Selected project':'Dedza',householdsWithGps:action.variables.gps?6:null,
   individualCount:mode==='restricted'?null:12,gender:mode==='restricted'?null:result.gender};
 return Promise.resolve({payload:{data:{mappingSummary:summary}}});
};
const {default:Summary}=require('./load')(path.resolve(__dirname,'../src/geo/MappingSummary.js'),{
 '@openimis/fe-core':{useModulesManager:()=>({}),useTranslations:()=>({formatDateTimeFromISO:value=>'Core date '+value}),graphqlWithVariables:(query,variables)=>({query,variables})},
 'react-redux':{useDispatch:()=>dispatch,useSelector:fn=>fn({core:{user:{id:'actor',rights:[954001,954004,954005]}}})}
});
const root=document.createElement('div');document.body.append(root);
const render=props=>act(async()=>{ReactDOM.render(React.createElement(Summary,{areaReferenceId:'district',projectAccess:true,householdAccess:true,refresh:0,...props}),root);await Promise.resolve();});
const values=()=>[...root.querySelectorAll('[data-summary-value]')].map(node=>node.textContent);
(async()=>{
 await render();assert.deepEqual(values(),['12','8','6','3']);
 assert(root.textContent.includes('Male 5 · Female 7'));
 assert(root.textContent.includes('Core date 2026-11-30T09:00:00Z'));
 assert(root.textContent.includes('Initiated, preparation or in progress'));
 await render({areaReferenceId:'pending'});
 assert.deepEqual(values(),['—','—','—','—'],'Changing scope immediately hides previous totals');
 assert(root.querySelector('[aria-busy="true"]'));
 await render({projectId:'11111111-1111-4111-8111-111111111111'});
 assert.equal(operations.at(-1).variables.reference,null);
 assert.equal(operations.at(-1).variables.project,'11111111-1111-4111-8111-111111111111');
 await act(async()=>{pending({payload:{data:{mappingSummary:{...result,scopeName:'Stale district',individualCount:999}}}});await Promise.resolve();});
 assert(!root.textContent.includes('Stale district'));assert.deepEqual(values(),['12','8','6','3']);
 await render({householdAccess:false});assert.deepEqual(values(),['12','8','—','3']);assert.equal(operations.at(-1).variables.gps,false);
 mode='restricted';await render({refresh:1});assert.deepEqual(values(),['—','8','6','3']);
 assert(root.textContent.includes('Gender of directly enrolled individuals: Access required'));
 mode='unmatched';await render({areaReferenceId:'unmatched'});assert.deepEqual(values(),['—','—','—','—']);
 assert(root.textContent.includes('Link this catchment to CoreMIS'));
 mode='error';await render({refresh:2});assert(root.querySelector('[role="alert"]'));assert.deepEqual(values(),['—','—','—','—']);
 const count=operations.length;await render({projectAccess:false});assert.equal(root.children.length,0);assert.equal(operations.length,count);
 act(()=>{ReactDOM.unmountComponentAtNode(root);});dom.window.close();
 console.log('Summary cards: scoped totals, field permissions, unmatched scopes, stale response cancellation, errors, project precedence and host date formatting passed.');process.exit(0);
})().catch(error=>{console.error(error);dom.window.close();process.exit(1);});
