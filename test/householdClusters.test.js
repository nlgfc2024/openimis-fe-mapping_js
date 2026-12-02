// NODE_PATH=../openimis-fe_js/node_modules node test/householdClusters.test.js
const assert=require('assert');
const path=require('path');
const {JSDOM}=require('jsdom');
const dom=new JSDOM('<html><body></body></html>',{pretendToBeVisual:true});
global.window=dom.window;global.document=dom.window.document;global.navigator=dom.window.navigator;
const React=require('react'),ReactDOM=require('react-dom');
const {act}=require('react-dom/test-utils');
const {default:Clusters,householdClusterData}=require('./load')(path.resolve(__dirname,'../src/geo/HouseholdClusters.js'));
const groups=[{id:'same',members:[{id:'h1',name:'Household H1',latitude:-14,longitude:33},{id:'h2',name:'Household H2',latitude:-14,longitude:33}]},
  {id:'near',members:[{id:'h3',name:'Household H3',latitude:-14.00001,longitude:33.00001}]}];
const original=JSON.stringify(groups);
const data=householdClusterData(groups);
assert.deepEqual(data.features.map(row=>row.properties.household_count),[2,1]);
assert(!JSON.stringify(data).includes('Household H1'));
assert.equal(JSON.stringify(groups),original);
const root=document.createElement('div'),mapContainer=document.createElement('div');document.body.append(root,mapContainer);
let features=[{geometry:{coordinates:[33,-14]},properties:{cluster:true,cluster_id:1,point_count:2,household_count:3}}],zoom=19,selected=null,error=null,eased=null;
const events={};let source=null;
const map={addSource:(id,value)=>{source={...value,getClusterExpansionZoom:()=>Promise.resolve(zoom),getClusterLeaves:()=>Promise.resolve(data.features)};},
 addLayer:()=>{},getSource:()=>source,isSourceLoaded:()=>true,querySourceFeatures:()=>features,project:()=>({x:0,y:0}),getContainer:()=>mapContainer,
 getMaxZoom:()=>22,easeTo:options=>{eased=options;},on:(event,callback)=>{events[event]=callback;},off:event=>{delete events[event];},
 getLayer:()=>true,getStyle:()=>({}),removeLayer:()=>{},removeSource:()=>{source=null;}};
class Marker{constructor({element}){this.el=element;}setLngLat(){return this;}addTo(){mapContainer.append(this.el);return this;}remove(){this.el.remove();}}
const render=(input=groups)=>act(()=>{ReactDOM.render(React.createElement(Clusters,{map,library:{Marker},groups:input,onSelect:value=>{selected=value;},onError:value=>{error=value;}}),root);});
(async()=>{
 render();
 assert.equal(source.clusterProperties.household_count[0],'+');
 assert.equal(mapContainer.querySelector('button').textContent,'3');
 await act(async()=>{mapContainer.querySelector('button').click();await Promise.resolve();});
 assert.equal(eased.zoom,19);
 features=data.features;
 act(()=>events.render());
 assert.equal(mapContainer.querySelectorAll('button').length,2);
 assert.equal(mapContainer.querySelector('button').textContent,'2');
 await act(async()=>{mapContainer.querySelector('button').click();await Promise.resolve();});
 assert.equal(selected.members.length,2);
 features=[{geometry:{coordinates:[33,-14]},properties:{cluster:true,cluster_id:1,point_count:2,household_count:3}}];
 act(()=>events.render());zoom=23;
 await act(async()=>{mapContainer.querySelector('button').click();await Promise.resolve();await Promise.resolve();});
 assert.equal(selected.members.length,3);assert.equal(selected.spatial,true);
 // A pending worker answer must not reopen old household data after scope changes.
 let resolve;source.getClusterExpansionZoom=()=>new Promise(done=>{resolve=done;});
 selected=null;eased=null;
 act(()=>mapContainer.querySelector('button').click());
 render([]);
 await act(async()=>{resolve(18);await Promise.resolve();});
 assert.equal(selected,null);assert.equal(eased,null);assert.equal(mapContainer.children.length,0);
 assert.equal(error,null);assert.equal(JSON.stringify(groups),original);
 act(()=>{ReactDOM.unmountComponentAtNode(root);});dom.window.close();
 console.log('Weighted clustering, shared GPS chooser, zoom expansion, maximum-zoom inspection and stale worker cancellation passed.');process.exit(0);
})().catch(err=>{console.error(err);dom.window.close();process.exit(1);});
