import {build} from 'esbuild'
import {existsSync} from 'node:fs'
import {readFile,mkdir,writeFile} from 'node:fs/promises'
const art=(await readFile('art/station.jpg')).toString('base64')
const css=(await readFile('style.css','utf8')).replace('art/station.jpg','data:image/jpeg;base64,'+art)
const license=await readFile('node_modules/three/LICENSE','utf8')
const template=(await readFile('index.html','utf8'))
  .replace(/<script type="importmap">.*?<\/script>/,'')
  .replace('<link rel="stylesheet" href="style.css">',()=>'<style>'+css+'</style>')
const meta='<meta name="description" content="На полярной станции вас шестеро. Седьмой знает, как тебя зовут в семье. Хоррор от третьего лица для компьютера."><meta name="theme-color" content="#0c141a">'
await mkdir('build/pages',{recursive:true})
const standard=process.argv.includes('--release')
const local=!standard&&existsSync('src/test-console.js')
const desktop=standard?'build/standard/THE-SEVENTH.html':'build/THE-SEVENTH.html'
if(standard)await mkdir('build/standard',{recursive:true})
for(const [path,publish] of [[desktop,false],['build/pages/index.html',true]]){
  if(publish&&process.argv.includes('--local'))continue
  const tester=local&&!publish
  const result=await build({entryPoints:['src/main.js'],bundle:true,format:'iife',platform:'browser',target:'es2022',
    inject:tester?['src/test-console.js']:[],
    charset:'utf8',minify:true,write:false,define:{__PUBLIC_BUILD__:String(publish),...(!tester?{testConsole:'undefined'}:{})}})
  const code=result.outputFiles[0].text.replaceAll('</script','<\\/script')
  const html=template.replace('<title>',(publish?meta:'')+'<title>')
    .replace('<script type="module" src="src/main.js"></script>',()=>'<script>'+code+'</script>\n<!-- Three.js\n'+license+'-->')
  if(html.includes('window.expedition')===publish||!html.includes('<!-- Three.js')||html.includes('qa-console-style')!==tester||
     !tester&&/Пульт тестировщика|#tester|qa-go-chapter/.test(html))throw Error('Release check failed for '+path)
  await writeFile(path,html)
  console.log(path,Buffer.byteLength(html),'bytes')
}
if(local)await writeFile('build/TESTER.html','<!doctype html><html lang="ru"><meta charset="utf-8"><title>СЕДЬМОЙ · Тестовая смена</title><meta http-equiv="refresh" content="0;url=./THE-SEVENTH.html#tester"><a href="./THE-SEVENTH.html#tester">Открыть пульт тестировщика</a></html>')
