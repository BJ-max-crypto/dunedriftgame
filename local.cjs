const http=require('node:http'),fs=require('node:fs'),path=require('node:path'),race=require('./api/race.js')
http.createServer(async(req,res)=>{
 if(req.url==='/api/race'||req.url==='/api/scores'){
   let data=''
   for await(const chunk of req){data+=chunk;if(data.length>2048)return res.end()}
   try{req.body=JSON.parse(data)}catch{}
   res.status=n=>{res.statusCode=n;return res}
   res.json=v=>{res.setHeader('Content-Type','application/json');res.end(JSON.stringify(v))}
   return req.url==='/api/scores'?require('./api/scores.js')(req,res):race(req,res)
 }
 const file=path.resolve('dist','.'+(req.url==='/'?'/index.html':req.url.split('?')[0]))
 if(!file.startsWith(path.resolve('dist')+'/')||!fs.existsSync(file)||!fs.statSync(file).isFile()){res.statusCode=404;return res.end()}
 res.setHeader('Content-Type',({'.html':'text/html','.js':'text/javascript','.jpg':'image/jpeg','.webp':'image/webp','.woff2':'font/woff2','.mp4':'video/mp4'})[path.extname(file)]||'text/plain')
 fs.createReadStream(file).pipe(res)
}).listen(process.env.PORT||5194)
