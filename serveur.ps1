# Petit serveur local pour l'Espace d'étude VR (aucune installation nécessaire).
# Il sert les fichiers de ce dossier sur http://localhost:PORT/ et ouvre le navigateur.
# Fermer cette fenêtre arrête le serveur.
$ErrorActionPreference = 'Stop'
$root = Split-Path -Parent $MyInvocation.MyCommand.Path
$types = @{
  '.html'='text/html; charset=utf-8'; '.js'='text/javascript; charset=utf-8'; '.mjs'='text/javascript; charset=utf-8'
  '.css'='text/css; charset=utf-8'; '.json'='application/json; charset=utf-8'; '.md'='text/plain; charset=utf-8'
  '.png'='image/png'; '.jpg'='image/jpeg'; '.jpeg'='image/jpeg'; '.svg'='image/svg+xml'; '.ico'='image/x-icon'
  '.wasm'='application/wasm'; '.glb'='model/gltf-binary'; '.gltf'='model/gltf+json'; '.txt'='text/plain; charset=utf-8'
}
$listener = $null
foreach ($port in 8080..8090) {
  try { $l = New-Object System.Net.HttpListener; $l.Prefixes.Add("http://localhost:$port/"); $l.Start(); $listener = $l; break } catch { }
}
if (-not $listener) { Write-Host "Impossible d'ouvrir un port entre 8080 et 8090." -ForegroundColor Red; Read-Host 'Entrée pour fermer'; exit 1 }
$url = "http://localhost:$port/"
Write-Host ""
Write-Host "  Espace d'étude VR : $url" -ForegroundColor Cyan
Write-Host "  Laisse cette fenêtre ouverte pendant que tu travailles. Ferme-la pour arrêter."
Write-Host ""
Start-Process $url
$rootFull = [System.IO.Path]::GetFullPath($root)
while ($listener.IsListening) {
  try { $ctx = $listener.GetContext() } catch { break }
  $res = $ctx.Response
  try {
    $rel = [System.Uri]::UnescapeDataString($ctx.Request.Url.AbsolutePath.TrimStart('/'))
    if ($rel -eq '') { $rel = 'index.html' }
    $path = [System.IO.Path]::GetFullPath((Join-Path $rootFull $rel))
    if (-not $path.StartsWith($rootFull, [System.StringComparison]::OrdinalIgnoreCase) -or -not (Test-Path -LiteralPath $path -PathType Leaf)) {
      $res.StatusCode = 404; $b = [System.Text.Encoding]::UTF8.GetBytes('Introuvable'); $res.OutputStream.Write($b, 0, $b.Length)
    } else {
      $ext = [System.IO.Path]::GetExtension($path).ToLower()
      $res.ContentType = if ($types.ContainsKey($ext)) { $types[$ext] } else { 'application/octet-stream' }
      $res.Headers.Add('Cache-Control', 'no-cache')
      $bytes = [System.IO.File]::ReadAllBytes($path); $res.ContentLength64 = $bytes.Length; $res.OutputStream.Write($bytes, 0, $bytes.Length)
    }
  } catch { try { $res.StatusCode = 500 } catch { } }
  finally { try { $res.OutputStream.Close() } catch { } }
}
