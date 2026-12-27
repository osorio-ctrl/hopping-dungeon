import {cp,mkdir} from 'node:fs/promises';
const site='outputs/site';
await mkdir(site,{recursive:true});
await cp('web',site,{
  recursive:true,
  filter:path=>!path.endsWith('.test.mjs')&&!path.endsWith('.md')&&!/[\\/]tiles$/.test(path)
});
await cp('node_modules/cesium/Build/Cesium',site+'/cesium',{recursive:true});
await cp('node_modules/cesium/LICENSE.md',site+'/cesium/LICENSE.md');
