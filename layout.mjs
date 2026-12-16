// Verify desktop menu reachability at laptop, desktop and ultrawide sizes.
import {chromium} from 'playwright-core';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import assert from 'node:assert/strict';

const b=await chromium.launch({channel:'chrome',headless:true});
try{
  const p=await b.newPage({offline:true,viewport:{width:1280,height:720}});
  const errors=[];
  p.on('pageerror',err=>errors.push(err.message));
  await p.goto(pathToFileURL(resolve('qa/test.html')).href+'#freeze',{timeout:95000});
  await p.waitForFunction(()=>window.ready,undefined,{timeout:70000});
  await p.evaluate(()=>{game.resetPhoto();game.settings.quality='low';game.settings.reduced=true;game.apply()});
  for(const [width,height] of [[1280,720],[1920,1080],[1440,900],[2560,1080],[1024,576],[960,690],[800,600]]){
    await p.setViewportSize({width,height});
    const report=await p.evaluate(async()=>{
      const g=game,issues=[],visited=[];
      for(const [page,k,list] of [
        ['home',null,['']],['credits',null,['']],['pause',null,['']],['photo',null,['']],
        ['garage','garageTab',['cars','tune','setup','dyno','parts','look','slots']],
        ['garage','tuneTab',['suspension','motor','ratios']],
        ['settings','settingsTab',['driver','steer','chassis','keys','visual']],
        ['help','helpTab',['keys','pad','city']],
        ['career','careerTab',['clubs','stats','tasks','homes','data']],
        ['map','mapTab',['service','race','jobs','collect','speed','travel']],
        ['service','serviceTab',['fluids','tires']],
        ['races','selected',['drag','circuit','elite','sprint','haru','gym','zones','tandem']],
        ['property','site',['home','garage']]
      ]){
        for(const tab of list){
          const id=page+' '+tab;
          g.page=page;
          if(k==='tuneTab')g.garageTab='setup';
          if(k)g[k]=tab;
          if(page==='map')g.pin=({service:'home',race:'race_tandem',jobs:'job3',collect:'stamp1',speed:'radar1'})[tab];
          g.renderMenu();await document.fonts.ready;
          visited.push(id);
          for(const panel of document.querySelectorAll('.dialog,.tune-panel,.key-grid,.map-list,.records,.trophies,.photo-panel,.menu')){
            const r=panel.getBoundingClientRect();
            if(r.left<-.5||r.right>innerWidth+.5||r.width<30||(getComputedStyle(panel).overflowX!=='visible'&&panel.scrollWidth>panel.clientWidth+4))issues.push([id,panel.className,panel.scrollWidth-panel.clientWidth,Math.round(r.left),Math.round(r.right)]);
            if(['home','photo'].includes(page)&&(r.top<0||r.bottom>innerHeight+1))issues.push([id,'vertical',Math.round(r.top),Math.round(r.bottom)]);
          }
          for(const el of document.querySelectorAll('#layer button, #layer input')){
            const r=el.getBoundingClientRect();
            if(!r.width||!r.height||getComputedStyle(el).visibility==='hidden')continue;
            if(r.left<-1||r.right>innerWidth+1||r.height<(el.matches('input')?10:15)||r.width<13)issues.push([id,el.dataset.action||el.id,Math.round(r.width),Math.round(r.height)]);
            if(el.getAttribute('aria-label')==='undefined')issues.push([id,'missing label',el.dataset.action]);
          }
        }
      }
      return {issues,views:visited.length};
    });
    console.log(width,height,report.views,'views',JSON.stringify(report.issues.slice(0,15)));
    if(report.issues.length)errors.push([width,height,report.issues.slice(0,2)]);
  }
  assert.deepEqual(errors,[]);
}finally{await b.close()}
