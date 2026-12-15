import {build} from 'esbuild'
import {readFile,mkdir,writeFile} from 'node:fs/promises'
const art=(await readFile('art/station.jpg')).toString('base64')
const css=(await readFile('style.css','utf8')).replace('art/station.jpg','data:image/jpeg;base64,'+art)
const license=await readFile('node_modules/three/LICENSE','utf8')
const template=(await readFile('index.html','utf8'))
  .replace(/<script type="importmap">.*?<\/script>/,'')
  .replace('<link rel="stylesheet" href="style.css">',()=>'<style>'+css+'</style>')
const meta='<meta name="description" content="На полярной станции вас шестеро. Седьмой знает, как тебя зовут в семье. Хоррор от третьего лица для компьютера."><meta name="theme-color" content="#0c141a">'
await mkdir('build/pages',{recursive:true})
for(const [path,publish] of [['build/THE-SEVENTH.html',false],['build/pages/index.html',true]]){
  const result=await build({entryPoints:['src/main.js'],bundle:true,format:'iife',platform:'browser',target:'es2022',
    charset:'utf8',minify:true,write:false,define:{__PUBLIC_BUILD__:String(publish)}})
  const code=result.outputFiles[0].text.replaceAll('</script','<\\/script')
  const html=template.replace('<title>',(publish?meta:'')+'<title>')
    .replace('<script type="module" src="src/main.js"></script>',()=>'<script>'+code+'</script>\n<!-- Three.js\n'+license+'-->')
  if(html.includes('window.expedition')===publish||!html.includes('<!-- Three.js'))throw Error('Release check failed for '+path)
  await writeFile(path,html)
  console.log(path,Buffer.byteLength(html),'bytes')
}
