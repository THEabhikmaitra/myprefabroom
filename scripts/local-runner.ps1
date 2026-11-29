param(
    [Parameter(Mandatory = $true)]
    [ValidateSet("server", "autopublish", "ollama")]
    [string]$Mode
)

$ErrorActionPreference = "Continue"
$RootDir = "C:\portadesign"
if (-not (Test-Path $RootDir)) {
    $RootDir = Split-Path -Parent $PSScriptRoot
}
Set-Location $RootDir

$LogsDir = Join-Path $RootDir "logs"
if (-not (Test-Path $LogsDir)) {
    New-Item -ItemType Directory -Path $LogsDir -Force | Out-Null
}

$NodeDir = "C:\Program Files\nodejs"
if ((Test-Path $NodeDir) -and ($env:Path -notlike "*$NodeDir*")) {
    $env:Path = "$NodeDir;$env:Path"
}

if ($Mode -eq "server") {
    $ServerLog = Join-Path $LogsDir "local-server.log"
    $NextDir = Join-Path $RootDir ".next"

    # Stop any prior MyPrefabRoom local Next.js server / cmd wrapper holding port 3005 or log lock
    Get-CimInstance Win32_Process -ErrorAction SilentlyContinue |
        Where-Object {
            ($_.Name -eq "node.exe" -and $_.CommandLine -like "*$RootDir*next*start*") -or
            ($_.Name -eq "cmd.exe" -and $_.CommandLine -like "*$RootDir*local-server.log*")
        } |
        ForEach-Object { Stop-Process -Id $_.ProcessId -Force -ErrorAction SilentlyContinue }
    Start-Sleep -Milliseconds 500

    Add-Content -Path $ServerLog -Value "[$((Get-Date).ToString('o'))] Starting local server runner in $RootDir on port 3005..."

    if (-not (Test-Path $NextDir)) {
        Add-Content -Path $ServerLog -Value "[$((Get-Date).ToString('o'))] .next missing - running npm.cmd run build..."
        & cmd.exe /c "npm.cmd run build >> `"$ServerLog`" 2>&1"
        if ($LASTEXITCODE -ne 0) {
            Add-Content -Path $ServerLog -Value "[$((Get-Date).ToString('o'))] npm.cmd run build failed (exit $LASTEXITCODE)."
            exit $LASTEXITCODE
        }
    }

    & cmd.exe /c "set PORT=3005&& npm.cmd run start >> `"$ServerLog`" 2>&1"
    exit $LASTEXITCODE
}

if ($Mode -eq "ollama") {
    $OllamaExe = Join-Path $env:LOCALAPPDATA "Programs\Ollama\ollama.exe"
    $OllamaLog = Join-Path $LogsDir "ollama-serve.log"
    if (-not (Test-Path $OllamaExe)) {
        Add-Content -Path $OllamaLog -Value "[$((Get-Date).ToString('o'))] ollama.exe not found at $OllamaExe"
        exit 1
    }
    Get-CimInstance Win32_Process -Filter "Name='ollama.exe'" -ErrorAction SilentlyContinue |
        Where-Object { $_.CommandLine -like "*serve*" } |
        ForEach-Object { Stop-Process -Id $_.ProcessId -Force -ErrorAction SilentlyContinue }
    Start-Sleep -Milliseconds 300
    Add-Content -Path $OllamaLog -Value "[$((Get-Date).ToString('o'))] Starting headless ollama serve..."
    & cmd.exe /c "`"$OllamaExe`" serve >> `"$OllamaLog`" 2>&1"
    exit $LASTEXITCODE
}

if ($Mode -eq "autopublish") {
    $AutoLog = Join-Path $LogsDir "auto-publish.log"
    Add-Content -Path $AutoLog -Value "[$((Get-Date).ToString('o'))] Launching headless auto-publish runner..."
    $env:AUTO_PUBLISH_CONSOLE_ONLY = "1"
    $TsxBin = Join-Path $RootDir "node_modules\.bin\tsx.cmd"
    if (Test-Path $TsxBin) {
        & cmd.exe /c "`"$TsxBin`" scripts/auto-publish-guide.ts --sync-pending >> `"$AutoLog`" 2>&1"
    } else {
        & cmd.exe /c "npx.cmd tsx scripts/auto-publish-guide.ts --sync-pending >> `"$AutoLog`" 2>&1"
    }
    $exitCode = $LASTEXITCODE
    Add-Content -Path $AutoLog -Value "[$((Get-Date).ToString('o'))] Headless auto-publish runner exited with code $exitCode."
    exit $exitCode
}
