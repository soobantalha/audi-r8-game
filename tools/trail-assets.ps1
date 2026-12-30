$ErrorActionPreference = 'Stop'
$headers = @{'User-Agent'='AurevoltDrive/1.0 game material importer'}
foreach ($asset in 'gravel_road','forest_floor'){
 $manifest=Invoke-RestMethod -Uri "https://api.polyhaven.com/files/$asset" -Headers $headers
 foreach ($map in 'Diffuse','nor_gl','arm'){
   $res=if ($map -eq 'Diffuse') {'8k'} else {'4k'}
   $file=$manifest.$map.$res.jpg
   if(!$file.url -or $file.url -notlike 'https://dl.polyhaven.org/*'){throw "Missing $map"}
   $local=".qa/${asset}_${map}.jpg"
   if(!(Test-Path $local) -or (Get-Item $local).Length -ne $file.size){
     Invoke-WebRequest -Uri $file.url -OutFile $local -Headers $headers
   }
   if((Get-Item $local).Length -ne $file.size){throw "Incomplete $local"}
   node -e "let sharp=require('sharp'),im=sharp(process.argv[1]);Promise.all([512,2048,4096].map(x=>im.clone().resize(x).webp({quality:87}).toFile('public/'+process.argv[2]+(x===512?'_s':x===4096?'_4k':'')+'.webp')))" $local "${asset}_${map}"
   if ($LASTEXITCODE) {throw "Failed to encode $local"}
   Write-Output "$local $res ready"
 }
}
