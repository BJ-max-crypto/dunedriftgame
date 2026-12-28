import base64,subprocess,pathlib
subprocess.run(['npm','run','build'],check=True)
s=open('index.html').read().replace('<script src=game.js>','<script>window.duneMaps={};'+open('game.js').read())
urls={}
for path in pathlib.Path('materials').glob('*.webp'):
 urls[str(path)]='data:image/webp;base64,'+base64.b64encode(path.read_bytes()).decode()
import json
s=s.replace('window.duneMaps={}', 'window.duneMaps='+json.dumps(urls))
for file,mime in [('type.woff2','font/woff2'),('sunset.jpg','image/jpeg')]:
 s=s.replace(file,'data:'+mime+';base64,'+base64.b64encode(open(file,'rb').read()).decode())
open('Dune-Drift.html','w').write(s+'<!-- Poly Haven CC0: Belfast Sunset (Pure Sky), Red Sand, Gravelly Sand, Rock Face 03, Denim Fabric. '+open('font-license.txt').read()+open('three-license.txt').read()+'-->')
