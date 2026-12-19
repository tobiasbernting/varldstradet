const fs=require('fs');const files=Object.fromEntries(fs.readdirSync('assets').map(f=>[f.split('.')[0],'data:image/webp;base64,'+fs.readFileSync('assets/'+f).toString('base64')]))
const html=fs.readFileSync('proto.html','utf8').replace('ASSETS',JSON.stringify(files));new Function(html.split('<script>')[1].split('</script>')[0]);fs.writeFileSync('Varldstradet.html',html)
