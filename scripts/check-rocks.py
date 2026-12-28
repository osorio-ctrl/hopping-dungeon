"""Check the game's actual WebGL2 stone function using a fixed test light.

Requires Node and Playwright for Python with Chromium installed.
Set CHROMIUM to use a Chromium executable already installed on this machine.
"""
import os
from pathlib import Path
from subprocess import check_output
from playwright.sync_api import sync_playwright

source = check_output(['node', '--input-type=module', '-e', """
import {groundSource} from './web/grass/ground.js';
import {mineralSource} from './web/rocks/stone.js';
console.log(groundSource+mineralSource);
"""], cwd=Path(__file__).resolve().parents[1], text=True)

with sync_playwright() as playwright:
    browser = playwright.chromium.launch(executable_path=os.getenv("CHROMIUM"),
        args=['--enable-unsafe-swiftshader', '--use-angle=swiftshader'])
    page = browser.new_page()
    result = page.evaluate("""src=>{
      const canvas=document.createElement('canvas');
      canvas.width=canvas.height=256;
      const gl=canvas.getContext('webgl2');
      function render(code,step){
        const program=gl.createProgram();
        function add(type,body){
          const shader=gl.createShader(type);
          gl.shaderSource(shader,'#version 300 es\\nprecision highp float;precision highp int;\\n'+body);
          gl.compileShader(shader);
          if(!gl.getShaderParameter(shader,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(shader));
          gl.attachShader(program,shader);
        }
        add(gl.VERTEX_SHADER,`void main(){
          gl_Position=vec4(gl_VertexID==1?3.:-1.,gl_VertexID==2?3.:-1.,0.,1.);
        }`);
        add(gl.FRAGMENT_SHADER,`const vec3 sunWorld=vec3(.6,0.,.8);
          out vec4 color;
          ${code}
          void main(){
            vec3 p=vec3(gl_FragCoord.xy*${step},.7)+vec3(5.34,1.2,0.);
            vec3 n=vec3(0,0,1);
            color=vec4(hdStone(p,n,vec3(0,1,0),1600.+p.y,${step},vec3(-.6,0.,.8),.65),1.);
          }`);
        gl.linkProgram(program);
        if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(program));
        gl.useProgram(program);
        gl.drawArrays(gl.TRIANGLES,0,3);
        const pixels=new Uint8Array(256*256*4);
        gl.readPixels(0,0,256,256,gl.RGBA,gl.UNSIGNED_BYTE,pixels);
        if(gl.getError()!==gl.NO_ERROR)throw Error('readPixels');
        return pixels;
      }
      const result={};
      for(const [variable,neutral,step] of [['dark','0.',1.8],['crack','0.',.03],['small','0.',.008],
            ['relief','0.',.002],['grain','.5',.002],['rough','.76',.002]]){
        const original=render(src,step);
        const start=src.lastIndexOf('float '+variable+'=');
        if(start<0)throw Error(variable);
        const flat=render(src.slice(0,start)+'float '+variable+'='+neutral+src.slice(src.indexOf(';',start)),step);
        let changed=0;
        for(let i=0;i<flat.length;i+=4)
          if([0,1,2].some(j=>flat[i+j]!==original[i+j]))changed++;
        result[variable]=changed;
      }
      return result;
    }""",source)
    browser.close()
    print('Changed pixels out of 65536 per isolated feature',result)
    assert min(result.values()) > 100
