import {createServer} from 'node:http'
import {readFile} from 'node:fs/promises'
import path from 'node:path'
import {fileURLToPath} from 'node:url'
const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..')
const types={'.html':'text/html;charset=utf-8','.js':'text/javascript;charset=utf-8','.css':'text/css;charset=utf-8','.jpg':'image/jpeg','.svg':'image/svg+xml','.json':'application/json'}
export function listen(port=4177){
  const server=createServer(async(req,res)=>{
    try{
      const url=new URL(req.url,'http://127.0.0.1')
      const file=decodeURIComponent(url.pathname.slice(1))||'index.html'
      const p=path.resolve(root,file)
      if(!p.startsWith(root+path.sep)||!types[path.extname(p)]||!/^((src|tests|art|node_modules\/three)\/|index\.html$|style\.css$)/.test(file))throw Error()
      const buf=await readFile(p)
      res.writeHead(200,{'Content-Type':types[path.extname(p)],'Cache-Control':'no-store'})
      res.end(buf)
    }catch{res.writeHead(404);res.end()}
  })
  server.listen(port,'127.0.0.1',()=>console.log('http://127.0.0.1:'+server.address().port))
  return server
}
if(path.resolve(process.argv[1])===fileURLToPath(import.meta.url))listen()
