<#
  Instalador de un solo comando - Kimju Hogar · Pruebas automatizadas (Windows)

  Desde cualquier PC con Windows 10/11, en PowerShell:

      irm https://raw.githubusercontent.com/amunozo11/kimju-hogar-pruebas/main/instalar.ps1 | iex

  o, con el repo ya descargado, doble clic en INSTALAR.cmd

  Hace todo solo:
    1. Instala Git y Node.js LTS con winget si no estan (o si Node es < 20).
    2. Clona el repo en el Escritorio (o lo actualiza si ya existe).
    3. Instala las dependencias de raiz, backend y frontend EN PARALELO (npm ci).
    4. Descarga el Chromium de Playwright y el binario de MongoDB en memoria.
    5. Corre todas las pruebas y abre el tablero de resultados.

  Opciones por variables de entorno (antes del comando):
    $env:KIMJU_DESTINO = 'D:\proyectos\kimju'   carpeta de destino
    $env:KIMJU_MODO    = 'rapido' | 'completo' | 'ninguno'   (por defecto: completo)
#>

function Install-KimjuPruebas {
    param(
        [string]$Destino = $(if ($env:KIMJU_DESTINO) { $env:KIMJU_DESTINO } else { Join-Path ([Environment]::GetFolderPath('Desktop')) 'kimju-hogar-pruebas' }),
        [ValidateSet('completo', 'rapido', 'ninguno')]
        [string]$Modo = $(if ($env:KIMJU_MODO) { $env:KIMJU_MODO } else { 'completo' })
    )

    $ErrorActionPreference = 'Stop'
    $REPO = 'https://github.com/amunozo11/kimju-hogar-pruebas.git'
    $reloj = [Diagnostics.Stopwatch]::StartNew()

    function Paso($texto) { Write-Host "`n>> $texto" -ForegroundColor Magenta }
    function Listo($texto) { Write-Host "   OK $texto" -ForegroundColor Green }
    function Refrescar-Path {
        $env:Path = [Environment]::GetEnvironmentVariable('Path', 'Machine') + ';' + [Environment]::GetEnvironmentVariable('Path', 'User')
    }
    function Instalar-ConWinget($id, $nombre) {
        if (-not (Get-Command winget -ErrorAction SilentlyContinue)) {
            throw "Falta $nombre y no hay winget. Instala $nombre manualmente y vuelve a ejecutar."
        }
        Write-Host "   Instalando $nombre con winget..."
        winget install --id $id -e --silent --accept-package-agreements --accept-source-agreements | Out-Null
        Refrescar-Path
    }

    # 1) Requisitos -----------------------------------------------------------
    Paso '1/5 Requisitos (Git y Node.js)'
    Refrescar-Path
    if (-not (Get-Command git -ErrorAction SilentlyContinue)) { Instalar-ConWinget 'Git.Git' 'Git' }
    Listo (git --version)

    $nodeOk = $false
    if (Get-Command node -ErrorAction SilentlyContinue) {
        $mayor = [int]((node --version).TrimStart('v').Split('.')[0])
        $nodeOk = $mayor -ge 20
    }
    if (-not $nodeOk) { Instalar-ConWinget 'OpenJS.NodeJS.LTS' 'Node.js LTS' }
    Listo "Node $(node --version) / npm $(npm --version)"

    # 2) Codigo ----------------------------------------------------------------
    Paso "2/5 Codigo en $Destino"
    if (Test-Path (Join-Path $Destino '.git')) {
        git -C $Destino pull --ff-only
        Listo 'Repositorio actualizado'
    } elseif (Test-Path (Join-Path $Destino 'scripts\ejecutar-todo.js')) {
        Listo 'Se usa la carpeta existente (descargada como ZIP)'
    } else {
        git clone $REPO $Destino
        Listo 'Repositorio clonado'
    }
    Set-Location $Destino

    # 3) Dependencias en paralelo ---------------------------------------------
    Paso '3/5 Dependencias (raiz, backend y frontend en paralelo)'
    $env:npm_config_fund = 'false'
    $env:npm_config_audit = 'false'
    $trabajos = foreach ($carpeta in @('.', 'backend', 'frontend')) {
        Start-Job -Name $carpeta -ArgumentList (Resolve-Path $carpeta).Path, $env:Path -ScriptBlock {
            param($dir, $ruta)
            $env:Path = $ruta
            Set-Location $dir
            $salida = cmd /c "npm ci --prefer-offline --no-audit --no-fund 2>&1"
            [pscustomobject]@{ Dir = $dir; Ok = ($LASTEXITCODE -eq 0); Salida = ($salida | Select-Object -Last 15) -join "`n" }
        }
    }
    $resultados = $trabajos | Wait-Job | Receive-Job
    $trabajos | Remove-Job
    foreach ($r in $resultados) {
        if (-not $r.Ok) { Write-Host $r.Salida; throw "npm ci fallo en $($r.Dir)" }
        Listo "npm ci en $(Split-Path $r.Dir -Leaf)"
    }

    # 4) Navegador y MongoDB ---------------------------------------------------
    Paso '4/5 Chromium de Playwright y MongoDB en memoria'
    cmd /c "npx playwright install chromium 2>&1" | Select-Object -Last 2
    if ($LASTEXITCODE -ne 0) { throw 'No se pudo instalar Chromium de Playwright' }
    Listo 'Chromium'
    node -e "require('mongodb-memory-server').MongoMemoryServer.create().then(m=>m.stop()).then(()=>console.log('   OK MongoDB en memoria listo'))"
    if ($LASTEXITCODE -ne 0) { throw 'No se pudo preparar MongoDB en memoria' }

    Write-Host ("`nInstalacion terminada en {0:N0} s." -f $reloj.Elapsed.TotalSeconds) -ForegroundColor Green

    # 5) Pruebas ---------------------------------------------------------------
    if ($Modo -eq 'ninguno') {
        Write-Host "`nPara correr todo:  cd `"$Destino`"; npm run test:todo -- --abrir"
        return
    }
    Paso "5/5 Corriendo todas las pruebas (modo $Modo)"
    $extra = if ($Modo -eq 'rapido') { '--rapido' } else { '' }
    node scripts/ejecutar-todo.js $extra --abrir
    $codigo = $LASTEXITCODE
    Write-Host ("`nTiempo total (instalacion + pruebas): {0:N0} s" -f $reloj.Elapsed.TotalSeconds) -ForegroundColor Cyan
    if ($codigo -ne 0) { Write-Host 'Alguna etapa fallo: revisa reports\index.html' -ForegroundColor Red }
}

Install-KimjuPruebas
