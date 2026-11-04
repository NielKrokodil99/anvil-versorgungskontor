// Shared three.js viewer for the optional structure models (planner detail panel and goods catalog).
// Served as /model-viewer.js and imported on demand; three.js comes from /vendor/three/ without an import map.
import * as THREE from '/vendor/three/build/three.module.min.js';
import {GLTFLoader} from '/vendor/three/examples/jsm/loaders/GLTFLoader.js';
import {OrbitControls} from '/vendor/three/examples/jsm/controls/OrbitControls.js';
import {MeshoptDecoder} from '/vendor/three/examples/jsm/libs/meshopt_decoder.module.js';

// One renderer per page: panels are re-rendered often, so callers move its canvas into the newest panel.
export function createViewer(){
 const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
 const renderer=new THREE.WebGLRenderer({antialias:true});
 renderer.setPixelRatio(Math.min(devicePixelRatio||1,2));renderer.outputColorSpace=THREE.SRGBColorSpace;renderer.toneMapping=THREE.ACESFilmicToneMapping;
 const canvas=renderer.domElement;canvas.setAttribute('role','img');canvas.tabIndex=0;
 const scene=new THREE.Scene();scene.background=new THREE.Color('#17271e');
 scene.add(new THREE.HemisphereLight('#f3f0e2','#3b4a35',2.2));
 const sun=new THREE.DirectionalLight('#fff4dc',2.4);sun.position.set(4,8,6);scene.add(sun);
 const camera=new THREE.PerspectiveCamera(40,1,0.05,5000);
 const controls=new OrbitControls(camera,canvas);controls.enableDamping=!reduced;controls.screenSpacePanning=true;
 const loader=new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
 let model=null,grid=null,url='',home=null,frame=0,host=null;
 const render=()=>{cancelAnimationFrame(frame);frame=requestAnimationFrame(()=>{if(controls.update())render();renderer.render(scene,camera);});};
 controls.addEventListener('change',render);
 const resize=()=>{if(!host)return;const w=Math.max(1,host.clientWidth),h=Math.max(1,host.clientHeight);renderer.setSize(w,h,false);camera.aspect=w/h;camera.updateProjectionMatrix();render();};
 const observer=new ResizeObserver(resize);
 const dispose=object=>object?.traverse(o=>{o.geometry?.dispose();for(const m of [].concat(o.material||[])){for(const value of Object.values(m))if(value?.isTexture)value.dispose();m.dispose();}});
 const frameModel=()=>{
  const box=new THREE.Box3().setFromObject(model),size=box.getSize(new THREE.Vector3()),center=box.getCenter(new THREE.Vector3());
  model.position.sub(new THREE.Vector3(center.x,box.min.y,center.z));
  const radius=Math.max(size.length()/2,0.5);
  if(grid){scene.remove(grid);grid.geometry.dispose();grid.material.dispose();}
  const span=Math.ceil(Math.max(size.x,size.z)*1.6+2);grid=new THREE.GridHelper(span,Math.min(60,span),'#58704c','#2f4229');scene.add(grid);
  // Look across the longer horizontal side so walls and bridges are seen from the side, not end-on.
  const side=size.x>=size.z?new THREE.Vector3(0.9,0,2.4):new THREE.Vector3(2.4,0,0.9);
  camera.near=radius/200;camera.far=radius*60;camera.position.set(side.x*radius,radius*0.9+size.y*0.35,side.z*radius);
  controls.target.set(0,size.y*0.4,0);controls.update();home={position:camera.position.clone(),target:controls.target.clone()};camera.updateProjectionMatrix();
 };
 return {
  attach(element,label){host=element;element.appendChild(canvas);canvas.setAttribute('aria-label',label);observer.disconnect();observer.observe(element);resize();},
  async show(next){
   if(next===url&&model){render();return;}
   const gltf=await loader.loadAsync(next);
   if(model){scene.remove(model);dispose(model);}
   model=gltf.scene;url=next;scene.add(model);frameModel();resize();
  },
  reset(){if(!home)return;camera.position.copy(home.position);controls.target.copy(home.target);controls.update();render();},
 };
}
