'use strict';
async function loadWorld(canvas) {
 const gl=canvas.getContext('webgl2',{alpha:false,antialias:false,preserveDrawingBuffer:false});
 if(!gl)throw Error('请在支持 WebGL 2 的浏览器中打开');
 const g=gl, T=g.TEXTURE_2D, FB=g.FRAMEBUFFER;
 async function get(url){
  const r=await fetch(url); if(!r.ok)throw Error(url+' '+r.status);return r;
 }
 const photo=new Image();photo.src='ink.jpg';
 const [shaders,raw]=await Promise.all([get('shaders.txt').then(r=>r.text()),get('hall.gz').then(r=>r.arrayBuffer()),photo.decode()]);
 const compressed=new Uint8Array(raw)[0]===31;
 const data=compressed?await new Response(new Blob([raw]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer():raw;
 const counts=new Uint32Array(data,0,5),count=counts.reduce((a,b)=>a+b,0);
 if(count*192+20!==data.byteLength)throw Error('模型未下载完整');
 const parts=shaders.trim().split(/\r?\n---\r?\n/);
 function program(i){
  const p=g.createProgram();
  for(let j=0;j<2;j++){
   let s=g.createShader(j?g.FRAGMENT_SHADER:g.VERTEX_SHADER);g.shaderSource(s,parts[i+j]);g.compileShader(s);
   if(!g.getShaderParameter(s,g.COMPILE_STATUS))throw Error(g.getShaderInfoLog(s));
   g.attachShader(p,s);
  }
  g.linkProgram(p);if(!g.getProgramParameter(p,g.LINK_STATUS))throw Error(g.getProgramInfoLog(p));return p;
 }
 const p=program(0),post=program(2),u={};
 for(const k of ['eye','fw','rt','up','lens','res','mirror','t'])u[k]=g.getUniformLocation(p,k);
 const fade=g.getUniformLocation(post,'fade');
 const idx=new Uint32Array(count*6);
 for(let i=0;i<count;i++){const a=i*4;idx.set([a,a+1,a+2,a,a+2,a+3],6*i)}
 g.bindBuffer(g.ARRAY_BUFFER,g.createBuffer());g.bufferData(g.ARRAY_BUFFER,new Float32Array(data,20),g.STATIC_DRAW);
 g.bindBuffer(g.ELEMENT_ARRAY_BUFFER,g.createBuffer());g.bufferData(g.ELEMENT_ARRAY_BUFFER,idx,g.STATIC_DRAW);
 [3,3,2,3,1].forEach((size,i)=>{g.enableVertexAttribArray(i);g.vertexAttribPointer(i,size,g.FLOAT,false,48,[0,12,24,32,44][i])});
 function makeTex(w,h,img){
  const k=g.createTexture();g.bindTexture(T,k);
  for(const a of [g.TEXTURE_WRAP_S,g.TEXTURE_WRAP_T])g.texParameteri(T,a,g.CLAMP_TO_EDGE);
  g.texParameteri(T,g.TEXTURE_MIN_FILTER,g.LINEAR_MIPMAP_LINEAR);g.texParameteri(T,g.TEXTURE_MAG_FILTER,g.LINEAR);
  if(img)g.texImage2D(T,0,g.RGBA,g.RGBA,g.UNSIGNED_BYTE,img);
  else g.texImage2D(T,0,g.RGBA,w,h,0,g.RGBA,g.UNSIGNED_BYTE,null);
  g.generateMipmap(T);return k;
 }
 function target(w,h){
  let fb=g.createFramebuffer(),tx=makeTex(w,h),depth=g.createRenderbuffer();
  g.bindFramebuffer(FB,fb);g.framebufferTexture2D(FB,g.COLOR_ATTACHMENT0,T,tx,0);
  g.bindRenderbuffer(g.RENDERBUFFER,depth);g.renderbufferStorage(g.RENDERBUFFER,g.DEPTH_COMPONENT24,w,h);
  g.framebufferRenderbuffer(FB,g.DEPTH_ATTACHMENT,g.RENDERBUFFER,depth);
  if(g.checkFramebufferStatus(FB)!==g.FRAMEBUFFER_COMPLETE)throw Error('显存不足');
  return {fb,tx,w,h,depth}
 }
 const atlas=makeTex(0,0,photo);let targets=[];
 function resize(){
  const w=innerWidth,h=innerHeight,scale=Math.min(devicePixelRatio||1,2,Math.sqrt(2300000/(w*h)),2400/Math.max(w,h));
  canvas.width=Math.round(w*scale);canvas.height=Math.round(h*scale);
  for(const a of targets){g.deleteFramebuffer(a.fb);g.deleteRenderbuffer(a.depth);g.deleteTexture(a.tx)}
  targets=[target(Math.ceil(canvas.width*.45),Math.ceil(canvas.height*.45)),target(canvas.width,canvas.height)]
 }
 resize();addEventListener('resize',resize);
 g.clearColor(.163,.15,.16,1);g.blendFunc(g.SRC_ALPHA,g.ONE_MINUS_SRC_ALPHA);
 g.useProgram(p);g.uniform1i(u.mirror,1);
 function draw(start,len){g.drawElements(g.TRIANGLES,len*6,g.UNSIGNED_INT,start*24)}
 return function render(t,eye,yaw,pitch,fov){
  const c=Math.cos(yaw),s=Math.sin(yaw),v=Math.cos(pitch),z=Math.sin(pitch);
  const aspect=canvas.width/canvas.height,zoom=1/Math.tan(fov*Math.PI/360);
  const floor=5.35*Math.min(3,Math.floor(eye[2]/5.35));
  g.useProgram(p);g.uniform3fv(u.eye,eye);g.uniform3f(u.fw,s*v,c*v,z);g.uniform3f(u.rt,c,-s,0);g.uniform3f(u.up,-s*z,-c*z,v);g.uniform1f(u.t,t);
  g.activeTexture(g.TEXTURE0);g.bindTexture(T,atlas);g.activeTexture(g.TEXTURE1);g.bindTexture(T,atlas);
  g.enable(g.DEPTH_TEST);
  for(let i=0;i<2;i++){
   const {fb,tx,w,h}=targets[i];g.bindFramebuffer(FB,fb);g.viewport(0,0,w,h);g.clear(g.COLOR_BUFFER_BIT|g.DEPTH_BUFFER_BIT);
   g.uniform4f(u.lens,zoom/aspect,zoom,floor,1-i);g.uniform2f(u.res,w,h);draw(0,counts[0]);
   g.enable(g.BLEND);g.depthMask(false);if(i)draw(counts[0],counts[1]+counts[2]);
   g.depthMask(true);draw(count-counts[3]-counts[4],counts[3]+counts[4]);g.disable(g.BLEND);
   g.bindTexture(T,tx);g.generateMipmap(T);
  }
  g.bindFramebuffer(FB,null);g.viewport(0,0,canvas.width,canvas.height);g.disable(g.DEPTH_TEST);
  g.activeTexture(g.TEXTURE0);g.bindTexture(T,targets[1].tx);g.useProgram(post);g.uniform1f(fade,1);g.drawArrays(g.TRIANGLES,0,3);
 }
}
