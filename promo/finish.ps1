$ErrorActionPreference = 'Stop'
Set-Location $PSScriptRoot
ffmpeg -v error -y -i silent.mp4 -i score.wav -map 0:v:0 -map 1:a:0 -c:v copy -c:a aac -b:a 256k -movflags +faststart Curio.mp4
if ($LASTEXITCODE) {throw 'Mux failed'}
ffmpeg -v error -y -ss 41.5 -i Curio.mp4 -frames:v 1 cover.png
if ($LASTEXITCODE) {throw 'Cover failed'}
ffprobe -v error -show_entries stream=codec_name,width,height,r_frame_rate,nb_frames,duration,sample_rate,channels -of json Curio.mp4
ffmpeg -v error -xerror -i Curio.mp4 -f null -
if ($LASTEXITCODE) {throw 'Decode failed'}
