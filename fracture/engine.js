/* Small-deformation central-force lattice. Coordinates are mm; the loading and
   breaking thresholds are illustrative. The separate research replay uses PD. */
globalThis.createFractureEngine = function createFractureEngine() {
  const pitch=5, limit=.027, nx=41, ny=31;
  const index=new Int32Array(nx*ny).fill(-1), nodes=[], bonds=[];
  for(let j=0;j<ny;j++)for(let i=0;i<nx;i++){
    const x=(i-20)*pitch,y=(j-15)*pitch;
    if(y===0 && Math.abs(x)>60)continue;
    index[j*nx+i]=nodes.length;
    nodes.push({x,y,ux:0,uy:0,level:0,damage:0,degree:0});
  }
  for(let j=0;j<ny;j++)for(let i=0;i<nx;i++){
    const a=index[j*nx+i];if(a<0)continue;
    for(const [di,dj] of [[1,0],[0,1],[-1,1],[1,1]]){
      const ii=i+di,jj=j+dj;if(ii<0||ii>=nx||jj>=ny)continue;
      const b=index[jj*nx+ii];if(b<0)continue;
      const length=pitch*Math.hypot(di,dj);
      bonds.push({a,b,length,ex:pitch*di/length,ey:pitch*dj/length,alive:true});
      nodes[a].degree++;nodes[b].degree++;
    }
  }
  const n=nodes.length, vx=new Float64Array(n),vy=new Float64Array(n);
  const fx=new Float64Array(n),fy=new Float64Array(n),lost=new Uint16Array(n);
  const target={pull:0,shear:0,rotation:0},applied={...target},broken=[];
  let maxLevel=0,residual=0,maxVelocity=0;
  function reset(){
    for(const a of [vx,vy,fx,fy,lost])a.fill(0);
    for(const node of nodes){node.ux=0;node.uy=0;node.level=0;node.damage=0;}
    for(const bond of bonds)bond.alive=true;
    for(const key of Object.keys(target))target[key]=applied[key]=0;
    broken.length=0;maxLevel=0;residual=0;maxVelocity=0;
  }
  function setLoad(input){
    for(const key of Object.keys(target)){
      if(Number.isFinite(input[key]))target[key]=Math.max(key==="pull"?0:-1,Math.min(1,input[key]));
    }
  }
  function step(count=1){
    for(let it=0;it<count;it++){
      const increments={};
      for(const key of Object.keys(target)){
        const delta=Math.max(-.0025,Math.min(.0025,target[key]-applied[key]));
        applied[key]+=delta;increments[key]=delta;
      }
      fx.fill(0);fy.fill(0);maxLevel=0;residual=0;maxVelocity=0;
      for(const node of nodes){
        // Lift a change of prescribed displacement continuously into the interior.
        const t=(node.y+75)/150;
        node.ux+=t*increments.shear*7.5;
        node.uy+=t*(increments.pull*5.7+increments.rotation*node.x*.046);
        node.level=0;
      }
      for(const bond of bonds){
        if(!bond.alive)continue;
        const a=nodes[bond.a],b=nodes[bond.b];
        const extension=(b.ux-a.ux)*bond.ex+(b.uy-a.uy)*bond.ey;
        const ratio=extension/(bond.length*limit);
        if(ratio>1){
          bond.alive=false;lost[bond.a]++;lost[bond.b]++;
          broken.push({x1:a.x,y1:a.y,x2:b.x,y2:b.y});
          continue;
        }
        a.level=Math.max(a.level,ratio);b.level=Math.max(b.level,ratio);maxLevel=Math.max(maxLevel,ratio);
        const k=(bond.ex !== 0 && bond.ey !== 0) ? .72 : 1;
        const sx=k*extension*bond.ex,sy=k*extension*bond.ey;
        fx[bond.a]+=sx;fy[bond.a]+=sy;fx[bond.b]-=sx;fy[bond.b]-=sy;
      }
      for(let i=0;i<n;i++){
        const node=nodes[i];node.damage=lost[i]/node.degree;
        if(Math.abs(node.y)===75)continue;
        vx[i]=.86*vx[i]+.14*fx[i];vy[i]=.86*vy[i]+.14*fy[i];
        node.ux+=vx[i];node.uy+=vy[i];maxVelocity=Math.max(maxVelocity,Math.abs(vx[i]),Math.abs(vy[i]));
        residual=Math.max(residual,Math.abs(fx[i]),Math.abs(fy[i]));
      }
    }
  }
  function snapshot(){const settled=residual<1e-5 && maxVelocity<1e-5 && Object.keys(target).every(k=>Math.abs(applied[k]-target[k])<1e-8);return {nodes,broken,brokenCount:broken.length,maxLevel,residual,settled};}
  return {setLoad,reset,step,snapshot};
};
