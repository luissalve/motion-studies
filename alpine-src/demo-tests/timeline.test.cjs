const {test} = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const vm = require("node:vm");
const win = {};
vm.runInNewContext(fs.readFileSync(__dirname+"/../timeline.js","utf8"),{window:win});
const {level,scene,backdrop,progress,labels,project,clock} = win.Ride;
test("the ride settles below the overshoot, in either direction",()=>{
  for (const [t,n] of [[0,0],[4.35,1],[5.66,36],[5.76,32],[6.45,32],[7.5,48],[10,48],[6.5,32],[5.56,34],[4,0]]) assert.equal(level(t),n);
  assert.equal(progress(-1,1000),0);assert.equal(progress(960,1000),10);assert.equal(progress(1000,1000),10);
  assert.equal(progress(0,0),0);
});
test("no uncovered edge and no empty backdrop through the full ascent",()=>{
  for(const [w,h] of [[320,690],[390,844],[1440,900],[1800,600],[768,1024]]){
    for (let j=0;j<=1000;j++){
      const layers=backdrop(j/100,w,h);
      assert.ok(layers.some(l=>l.alpha===1));
      for(const l of layers){
        assert.ok(l.iw*l.scale>=w+2*Math.abs(l.dx)-.001);
        assert.ok(l.ih*l.scale>=h+2*Math.abs(l.dy)-.001);
      }
    }
    const night=scene(6,10,w,h);
    const [x,y]=project(night,.7715,.17,w,h,false);
    assert.ok(x>0 && x<w);
    assert.ok(y<project(night,.7715,.875,w,h,false)[1]);
  }
});
test("time, altitude and positions remain deterministic",()=>{
  assert.equal(labels.length,9);
  assert.equal(clock(5.6),'16:00');assert.equal(clock(9.25),'20:30');
  const hero=scene(0,0,1440,900);
  assert.equal(hero.alpha,1);assert.equal(hero.scale,1);
  assert.equal(scene(6,10,390,844).alpha,1);
  assert.equal(project(hero,.5,.5,1440,900,true)[0],720);
});
