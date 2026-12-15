param(
    [int]$Port = 8765,
    [switch]$NoBrowser
)

$ErrorActionPreference = "Stop"
$RootDir = Split-Path -Parent $MyInvocation.MyCommand.Path
$IndexPath = Join-Path $RootDir "index.html"
$DataPath = Join-Path $RootDir "submissions.json"

if (-not (Test-Path $IndexPath)) {
    Write-Host "找不到 index.html：$IndexPath" -ForegroundColor Red
    exit 1
}

function Load-Submissions {
    if (Test-Path $DataPath) {
        try {
            $raw = Get-Content -Raw -Encoding UTF8 $DataPath
            if ($raw.Trim()) {
                $parsed = $raw | ConvertFrom-Json
                if ($parsed -is [System.Array]) { return ,$parsed }
                if ($null -ne $parsed) { return ,@($parsed) }
            }
        } catch {}
    }
    return ,@()
}

function Save-Submissions($list) {
    $json = ConvertTo-Json -InputObject @($list) -Depth 12
    [System.IO.File]::WriteAllText($DataPath, $json, [System.Text.Encoding]::UTF8)
}

function Send-Response($ctx, [int]$StatusCode, [string]$ContentType, [byte[]]$Bytes) {
    $res = $ctx.Response
    $res.StatusCode = $StatusCode
    $res.ContentType = $ContentType
    $res.Headers.Add("Access-Control-Allow-Origin", "*")
    $res.Headers.Add("Cache-Control", "no-cache")
    $res.ContentLength64 = $Bytes.Length
    $res.OutputStream.Write($Bytes, 0, $Bytes.Length)
    $res.OutputStream.Close()
}

function Send-Json($ctx, [int]$StatusCode, $Obj) {
    $json = $Obj | ConvertTo-Json -Depth 12 -Compress
    $bytes = [System.Text.Encoding]::UTF8.GetBytes($json)
    Send-Response $ctx $StatusCode "application/json; charset=utf-8" $bytes
}

$listener = New-Object System.Net.HttpListener
$lanMode = $true
try {
    $listener.Prefixes.Add("http://+:$Port/")
    $listener.Start()
} catch {
    $lanMode = $false
    $listener.Close()
    $listener = New-Object System.Net.HttpListener
    $listener.Prefixes.Add("http://localhost:$Port/")
    $listener.Start()
}

Write-Host ""
Write-Host "============================================================" -ForegroundColor Green
Write-Host "  植物整枝修剪互動模擬實驗室 - 課堂即時同步伺服器已啟動" -ForegroundColor Green
Write-Host "============================================================" -ForegroundColor Green
Write-Host "  教師本機網址： http://localhost:$Port/" -ForegroundColor Cyan

if ($lanMode) {
    $ips = Get-NetIPAddress -AddressFamily IPv4 -ErrorAction SilentlyContinue |
        Where-Object { $_.IPAddress -notlike "127.*" -and $_.IPAddress -notlike "169.254.*" } |
        Select-Object -ExpandProperty IPAddress
    foreach ($ip in $ips) {
        Write-Host "  學生區網網址： http://${ip}:$Port/" -ForegroundColor Yellow
    }
} else {
    Write-Host "  [提示] 目前以一般權限啟動，僅限本機連線 (localhost)。" -ForegroundColor Yellow
    Write-Host "         若需讓同 Wi-Fi 學生連線，請以「系統管理員身分」執行本程式。" -ForegroundColor Yellow
}
Write-Host "  資料儲存檔案： $DataPath" -ForegroundColor Gray
Write-Host "  按 Ctrl + C 可停止伺服器。" -ForegroundColor Gray
Write-Host ""

if (-not $NoBrowser) {
    Start-Process "http://localhost:$Port/"
}

try {
    while ($listener.IsListening) {
        $ctx = $listener.GetContext()
        $req = $ctx.Request
        $path = $req.Url.AbsolutePath.ToLower()
        $method = $req.HttpMethod.ToUpper()

        try {
            if ($method -eq "OPTIONS") {
                $ctx.Response.Headers.Add("Access-Control-Allow-Origin", "*")
                $ctx.Response.Headers.Add("Access-Control-Allow-Methods", "GET, POST, DELETE, OPTIONS")
                $ctx.Response.Headers.Add("Access-Control-Allow-Headers", "Content-Type")
                $ctx.Response.StatusCode = 204
                $ctx.Response.Close()
                continue
            }

            if ($method -eq "GET" -and ($path -eq "/" -or $path -eq "/index.html")) {
                $htmlBytes = [System.IO.File]::ReadAllBytes($IndexPath)
                Send-Response $ctx 200 "text/html; charset=utf-8" $htmlBytes
            }
            elseif ($method -eq "GET" -and $path -eq "/api/health") {
                $list = Load-Submissions
                Send-Json $ctx 200 @{ ok = $true; mode = "classroom-server"; count = $list.Count }
            }
            elseif ($method -eq "GET" -and $path -eq "/api/submissions") {
                $list = Load-Submissions
                Send-Json $ctx 200 @{ ok = $true; submissions = @($list) }
            }
            elseif ($method -eq "POST" -and $path -eq "/api/submissions") {
                $reader = New-Object System.IO.StreamReader($req.InputStream, [System.Text.Encoding]::UTF8)
                $body = $reader.ReadToEnd()
                $reader.Close()
                $item = $body | ConvertFrom-Json

                $list = [System.Collections.ArrayList]@()
                foreach ($existing in (Load-Submissions)) {
                    if ($existing.id -ne $item.id) {
                        [void]$list.Add($existing)
                    }
                }
                [void]$list.Insert(0, $item)
                Save-Submissions $list
                Write-Host ("[{0}] 收到作品：{1} ({2})" -f (Get-Date -Format "HH:mm:ss"), $item.studentName, $item.modeId) -ForegroundColor Cyan
                Send-Json $ctx 200 @{ ok = $true; count = $list.Count }
            }
            elseif ($method -eq "DELETE" -and $path -eq "/api/submissions") {
                $delId = $req.QueryString["id"]
                $list = @(Load-Submissions | Where-Object { $_.id -ne $delId })
                Save-Submissions $list
                Send-Json $ctx 200 @{ ok = $true; count = $list.Count }
            }
            elseif ($method -eq "POST" -and $path -eq "/api/submissions/clear") {
                Save-Submissions @()
                Send-Json $ctx 200 @{ ok = $true; count = 0 }
            }
            else {
                Send-Json $ctx 404 @{ ok = $false; error = "Not Found" }
            }
        } catch {
            Write-Host "請求處理錯誤: $_" -ForegroundColor Red
            try { Send-Json $ctx 500 @{ ok = $false; error = "$_" } } catch {}
        }
    }
} finally {
    $listener.Stop()
    $listener.Close()
}
