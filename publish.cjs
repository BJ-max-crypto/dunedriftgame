const fs=require('node:fs')
fs.mkdirSync('dist',{recursive:true})
for(const name of ['index.html','game.js','materials','sunset.jpg','type.woff2','font-license.txt','three-license.txt','intro.mp4']){
 if(fs.existsSync(name))fs.cpSync(name,'dist/'+name,{recursive:true})
}
