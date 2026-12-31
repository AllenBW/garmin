/* The wall's drawing (WebGL): paint (and, near a piece, its own textured paper),  shelf and round faces with their shadows. Near enough, a face is drawn as
   the watch's screen is made: 454 x 454 points of light, each a green one between a red and a blue. */
const WALL_VS=`attribute vec2 a;uniform vec4 box;uniform vec2 res;varying vec2 q;
void main(){q=a;vec2 p=box.xy+a*box.zw;gl_Position=vec4(p.x/res.x*2.-1.,1.-p.y/res.y*2.,0.,1.);}`;
const WALL_BG=`precision highp float;varying vec2 q;uniform vec2 res,cam;uniform float z,paper,tile;uniform vec3 paint;uniform vec2 at;uniform sampler2D t;
float h(vec2 p){return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453);}
void main(){vec2 s=(q*.5+.5)*res;vec2 w=cam+(s-res*.5)/z;
float l=1.;for(int i=-2;i<3;i++){float x=(floor(w.x/3.7)+float(i)+.5)*3.7;vec2 d=(w-vec2(x,1.2))/vec2(2.4,4.6);l+=.055*exp(-dot(d,d)*1.6);}
l-=.045*smoothstep(2.,15.,w.y);float g=(h(floor(s*.7))-.5)*.012;vec3 c=paint;if(paper>.004){float k=texture2D(t,(w-at)/tile+.5).r;vec3 e=mix(2.*c*k,1.-2.*(1.-c)*(1.-k),step(.5,k));c=mix(c,e,paper);}
gl_FragColor=vec4(c*(l-.03)+g,1.);}`;
const WALL_FS=`precision highp float;varying vec2 q;uniform sampler2D t;uniform vec4 cell;uniform vec2 org;uniform float dot_,px,shelf,hook,fade;
const float N=454.;
vec3 pic(vec2 u){u=clamp(u,.002,.998);return texture2D(t,cell.xy+u*cell.zw).rgb;}
void main(){vec2 p=q*1.7;float r=length(p);
/* an empty hook: a nail, its shadow and the ring a face would fill */
if(hook>.5){float a=atan(p.y,p.x),w=1.6/px;float ring=(1.-smoothstep(w,w*2.,abs(r-.96)))*step(.45,fract(a*40./6.2831853));
 float n=1.-smoothstep(.07,.07+w*2.,length(p-vec2(0.,-.5)));float ns=.45*(1.-smoothstep(.03,.2,length((p-vec2(.07,-.38))*vec2(1.2,.8))));
 float hi=1.-smoothstep(.02,.04,length(p-vec2(-.02,-.52)));vec3 c=mix(vec3(0.),vec3(.35)+.55*hi,n);float al=max(n,max(ns,ring*.42));gl_FragColor=vec4(c*n,al)*fade;return;}
/* shadow on the wall */
vec2 sp=p-vec2(.05,.13);float sh=.42*(1.-smoothstep(.72,1.34,length(sp)));
if(shelf>.5){vec2 e=(p-vec2(0.,1.02))/vec2(.62,.075);sh=.18*(1.-smoothstep(.7,1.25,length(p-vec2(.04,.06))))+.5*exp(-dot(e,e));}
float aa=1.2/px;float inside=1.-smoothstep(1.-aa,1.+aa,r);
vec3 c=vec3(0.);
if(inside>0.){vec2 u=p*.5+.5;c=pic(u);
 if(dot_>2.6){vec2 g=org+gl_FragCoord.xy*vec2(1.,-1.)/dot_;float w=.8/dot_;
  vec2 f=fract(g)-.5;vec3 k=pic((floor(g)+.5)/N);
  vec3 dots=k*(1.35*(1.-smoothstep(.4-w,.4+w,length(f)))+.22*exp(-dot(f,f)*7.));
  vec2 g2=g+.5;vec2 f2=fract(g2)-.5;vec2 c2=floor(g2);vec3 k2=pic(c2/N);float par=mod(c2.x+c2.y,2.);
  float dia=abs(f2.x)+abs(f2.y);float rb=1.-smoothstep(.37-w,.37+w,dia);float rg=exp(-dia*dia*9.)*.3;
  float ge=length(f/vec2(.17,.27));float gr=1.-smoothstep(1.-w*4.,1.+w*4.,ge);float gg=exp(-ge*ge*.6)*.22;
  vec3 em=vec3(0.);em+=(par<.5?vec3(1.,.13,.1)*k2.r:vec3(.16,.28,1.)*k2.b)*(rb*1.25+rg);em+=vec3(.12,1.,.32)*k.g*(gr*1.1+gg);
  c=mix(c,dots,smoothstep(2.6,5.5,dot_));c=mix(c,em,smoothstep(9.,17.,dot_));}
 float rim=smoothstep(.975,.995,r);c=mix(c,vec3(.09)+.35*smoothstep(.2,1.,-p.y*.8-p.x*.5),rim*.9*(1.-smoothstep(8.,14.,dot_)));
}
float a=max(inside,sh*(1.-inside));gl_FragColor=vec4(c*inside,a)*fade;}`;
const WALL_SHELF=`precision mediump float;varying vec2 q;uniform vec3 paint;
void main(){float y=q.y*.5+.5;vec3 c=y<.16?paint*1.18:y<.4?paint:vec3(0.);float a=y<.4?1.:.30*(1.-smoothstep(.4,1.,y));gl_FragColor=vec4(c*step(y,.4),a);}`;

class WallScene{
 constructor(gl,env,ids){this.gl=gl;this.env=env;this.tex={};this.paint=[.955,.957,.953];this.shelfPaint=[.90,.25,.14];
  const sh=(ty,s)=>{const o=gl.createShader(ty);gl.shaderSource(o,s);gl.compileShader(o);if(!gl.getShaderParameter(o,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(o));return o};
  const prog=fs=>{const p=gl.createProgram();gl.attachShader(p,sh(gl.VERTEX_SHADER,WALL_VS));gl.attachShader(p,sh(gl.FRAGMENT_SHADER,fs));gl.bindAttribLocation(p,0,'a');gl.linkProgram(p);
   const u={};return{p,u:n=>u[n]??(u[n]=gl.getUniformLocation(p,n))}};
  this.bg=prog(WALL_BG);this.disc=prog(WALL_FS);this.sh=prog(WALL_SHELF);
  gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer());gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,1,-1,-1,1,1,1]),gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0);gl.vertexAttribPointer(0,2,gl.FLOAT,false,0,0);gl.enable(gl.BLEND);gl.blendFunc(gl.ONE,gl.ONE_MINUS_SRC_ALPHA);
  this.index=Object.fromEntries(ids.map((id,i)=>[id,i]))}
 get(url,mip=true){let t=this.tex[url];if(!t){t=this.tex[url]={ok:false,at:0};this.env.load(url,url.includes('all.webp')?2048:url.startsWith('walls/')?1024:512,src=>{const gl=this.gl;t.t=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,t.t);this.env.upload(gl,src);
   gl.generateMipmap(gl.TEXTURE_2D);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);this.clamp();t.ok=true;this.env.dirty()})}t.at=++this.tick;return t}
 clamp(){const gl=this.gl;for(const k of[gl.TEXTURE_WRAP_S,gl.TEXTURE_WRAP_T])gl.texParameteri(gl.TEXTURE_2D,k,gl.CLAMP_TO_EDGE)}
 video(v){const gl=this.gl;let t=v._gl===gl&&v._tex;if(!t){v._gl=gl;t=v._tex=gl.createTexture();(v.free=v.free||[]).push(()=>gl.deleteTexture(t));gl.bindTexture(gl.TEXTURE_2D,t);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);this.clamp()}
  gl.bindTexture(gl.TEXTURE_2D,t);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGB,gl.RGB,gl.UNSIGNED_BYTE,v);return t}
 /* since: what this drawing used is kept, however many. With more than sixteen large pieces in sight (a whole wall on a
    dense screen, most families' addresses) the oldest thrown out were ones just drawn: made again the next frame, five
    of them, for ever, paused or not */
 trim(most=16,since=1/0){const k=Object.keys(this.tex).filter(u=>this.tex[u].ok&&!u.includes('all.webp')&&this.tex[u].at<=since);const all=Object.keys(this.tex).filter(u=>this.tex[u].ok&&!u.includes('all.webp')).length;if(all>most){k.sort((a,b)=>this.tex[a].at-this.tex[b].at);for(const u of k.slice(0,Math.max(0,all-most+2))){this.gl.deleteTexture(this.tex[u].t);delete this.tex[u]}}}
 /* cam: x, y the middle of the view on the wall; z device pixels to one unit of wall */
 draw(cam,W,H,hang,videos={}){const gl=this.gl;this.tick=this.tick||0;const t0=this.tick;gl.viewport(0,0,W,H);
  let P=this.bg;gl.useProgram(P.p);gl.uniform4f(P.u('box'),W/2,H/2,W/2,H/2);gl.uniform2f(P.u('res'),W,H);gl.uniform2f(P.u('cam'),cam.x,cam.y);gl.uniform1f(P.u('z'),cam.z);gl.uniform3fv(P.u('paint'),this.paint);
  const pp=this.paper&&this.paper.k>.004?this.get('walls/'+this.paper.t+'.webp'):null;if(pp&&pp.ok){gl.bindTexture(gl.TEXTURE_2D,pp.t);for(const k of[gl.TEXTURE_WRAP_S,gl.TEXTURE_WRAP_T])gl.texParameteri(gl.TEXTURE_2D,k,gl.REPEAT);gl.uniform1i(P.u('t'),0);gl.uniform2f(P.u('at'),this.paper.x,this.paper.y);gl.uniform1f(P.u('tile'),this.paper.tile)}gl.uniform1f(P.u('paper'),pp&&pp.ok?this.paper.k:0);gl.drawArrays(gl.TRIANGLE_STRIP,0,4);
  P=this.sh;gl.useProgram(P.p);gl.uniform2f(P.u('res'),W,H);gl.uniform3fv(P.u('paint'),this.shelfPaint);
  for(const y of hang.shelves){const h=.17,cy=(y+h/2-cam.y)*cam.z+H/2;gl.uniform4f(P.u('box'),(hang.w/2-cam.x)*cam.z+W/2,cy,(hang.w/2+40)*cam.z,h/2*cam.z);gl.drawArrays(gl.TRIANGLE_STRIP,0,4)}
  P=this.disc;gl.useProgram(P.p);gl.uniform2f(P.u('res'),W,H);gl.uniform1i(P.u('t'),0);const vis=[];
  for(const p of hang.p){const R=p.r*cam.z,X=(p.x-cam.x)*cam.z+W/2,Y=(p.y-cam.y)*cam.z+H/2;if(X+R*1.7<0||X-R*1.7>W||Y+R*1.7<0||Y-R*1.7>H)continue;vis.push({p,R,X,Y})}
  /* the sheet of small pictures waits until the piece you stand at is there: on a slow line they share it */
  const sheet='gallery/all.webp',atlas=this.tex[sheet]||vis.every(v=>v.p.id[0]!=='+'&&v.R>95&&this.get('faces/'+v.p.id+'.webp').ok)||vis.some(v=>v.R<=95)?this.get(sheet):{ok:false};
  for(const{p,R,X,Y}of vis){gl.uniform1f(P.u('fade'),this.fade?this.fade(p.id):1);gl.uniform1f(P.u('hook'),p.id[0]==='+'?1:0);if(p.id[0]==='+'){gl.uniform4f(P.u('box'),X,Y,R*1.7,R*1.7);gl.uniform1f(P.u('px'),R);gl.drawArrays(gl.TRIANGLE_STRIP,0,4);continue}
   const i=this.index[p.id],A=this.env.across||8;let t=atlas,cell=[i%A/A+.001,Math.floor(i/A)/A+.001,1/A-.002,1/A-.002];
   const v=videos[p.id];if(R>95){const s=this.get('faces/'+p.id+'.webp');if(s.ok){t=s;cell=[0,0,1,1]}}
   if(v&&v.readyState>=2&&!v.dead){t={ok:true,t:this.video(v)};cell=[0,0,1,1]}
   if(!t.ok)continue;gl.bindTexture(gl.TEXTURE_2D,t.t);const d=R*2/454;
   gl.uniform4f(P.u('box'),X,Y,R*1.7,R*1.7);gl.uniform4f(P.u('cell'),...cell);gl.uniform1f(P.u('dot_'),d);gl.uniform1f(P.u('px'),R);gl.uniform1f(P.u('shelf'),p.shelf?1:0);
   gl.uniform2f(P.u('org'),227-X/d,227+(H-Y)/d);gl.drawArrays(gl.TRIANGLE_STRIP,0,4)}
  this.trim(16,t0);return vis}
}
if(typeof module!=='undefined')module.exports={WallScene};
