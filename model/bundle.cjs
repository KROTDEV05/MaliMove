const esbuild=require('esbuild')
const path=require('node:path')
const common={bundle:true,format:'esm',nodePaths:[path.resolve('work/node_modules')],target:'es2022'}
if(process.argv.includes('--generate'))esbuild.buildSync({...common,entryPoints:['model/generate.mjs'],platform:'node',outfile:'work/generate.mjs'})
else esbuild.buildSync({...common,entryPoints:['model/simulator.mjs'],minify:true,legalComments:'eof',outfile:'public/model/three.js'})
