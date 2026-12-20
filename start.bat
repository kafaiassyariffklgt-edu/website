@echo off
setlocal EnableExtensions
chcp 65001 >nul

rem ==========================================================================
rem  start.bat - Mulakan pelayan statik laman KAFAI As-Syariff Telok Datok
rem              di latar belakang. Padanan Windows untuk start.sh.
rem
rem  Penggunaan:
rem    start.bat              # port lalai 6573
rem    start.bat 7000         # port lain
rem    start.bat --stop       # hentikan pelayan yang dimulakan skrip ini
rem
rem  Log  : server.log
rem  PID  : .server.pid
rem ==========================================================================

cd /d "%~dp0"

set "HOST=127.0.0.1"
set "DEFAULT_PORT=6573"
set "ENV_PORT=%PORT%"
set "PID_FILE=%~dp0.server.pid"
set "LOG_FILE=%~dp0server.log"
set "SERVER=%~dp0tools\serve.mjs"

set "PORT="
if /i "%~1"=="--stop" goto :stop
if not "%~1"=="" set "PORT=%~1"
if not defined PORT if defined ENV_PORT set "PORT=%ENV_PORT%"
if not defined PORT set "PORT=%DEFAULT_PORT%"

rem --- Semak port sah (1-65535) ---
if "%PORT%"=="" goto :port_salah
for /f "delims=0123456789" %%A in ("%PORT%") do goto :port_salah
:buang_sifar
if not "%PORT:~0,1%"=="0" goto :sifar_ok
if "%PORT%"=="0" goto :port_salah
set "PORT=%PORT:~1%"
goto :buang_sifar
:sifar_ok
if %PORT% LSS 1 goto :port_salah
if %PORT% GTR 65535 goto :port_salah

rem --- Semak Node.js dan fail pelayan ---
if not exist "%SERVER%" goto :tiada_server
where node >nul 2>nul
if errorlevel 1 goto :tiada_node

rem --- Sudah berjalan melalui skrip ini? ---
if not exist "%PID_FILE%" goto :semak_port
set "OLD_PID="
for /f "usebackq tokens=*" %%P in ("%PID_FILE%") do set "OLD_PID=%%P"
call :is_pid %OLD_PID%
if errorlevel 1 goto :buang_pid
call :is_our_server %OLD_PID% %PORT%
if not errorlevel 1 (
    echo Pelayan sudah berjalan ^(PID %OLD_PID%^): http://%HOST%:%PORT%/
    exit /b 0
)
:buang_pid
echo Fail PID lama tidak sah dibuang.
del /q "%PID_FILE%" >nul 2>nul

:semak_port
rem --- Port sudah digunakan proses lain? ---
call :port_open %PORT%
if not errorlevel 1 (
    >&2 echo Ralat: port %PORT% sudah digunakan oleh proses lain.
    >&2 echo Hentikan proses itu dahulu, atau jalankan dengan port lain: start.bat ^<port^>
    exit /b 1
)

rem --- Mulakan pelayan di latar belakang ---
echo Memulakan pelayan...
del /q "%PID_FILE%" >nul 2>nul
powershell -NoProfile -Command "$p = Start-Process -FilePath 'cmd.exe' -ArgumentList '/d','/c','node tools/serve.mjs %PORT% >> server.log 2>&1' -WorkingDirectory '%CD%' -WindowStyle Hidden -PassThru; Set-Content -LiteralPath '%PID_FILE%' -Value $p.Id -Encoding Ascii" >nul 2>nul

set "NEW_PID="
if exist "%PID_FILE%" for /f "usebackq tokens=*" %%P in ("%PID_FILE%") do set "NEW_PID=%%P"
call :is_pid %NEW_PID%
if errorlevel 1 (
    >&2 echo Ralat: pelayan gagal dimulakan.
    del /q "%PID_FILE%" >nul 2>nul
    exit /b 1
)

set /a N=0
:menunggu
call :is_alive %NEW_PID%
if errorlevel 1 goto :mati
call :probe %PORT%
if not errorlevel 1 goto :berjaya
set /a N+=1
if %N% GEQ 10 goto :tidak_menjawab
ping -n 2 127.0.0.1 >nul
goto :menunggu

:mati
>&2 echo Ralat: pelayan mati sebaik sahaja dimulakan. Log terakhir:
call :tunjuk_log
del /q "%PID_FILE%" >nul 2>nul
exit /b 1

:tidak_menjawab
>&2 echo Ralat: pelayan tidak menjawab dalam 10 saat. Log terakhir:
call :tunjuk_log
taskkill /PID %NEW_PID% /T /F >nul 2>nul
del /q "%PID_FILE%" >nul 2>nul
exit /b 1

:berjaya
echo Pelayan dimulakan (PID %NEW_PID%)
echo   URL  : http://%HOST%:%PORT%/
echo   Log  : %LOG_FILE%
echo   Henti: start.bat --stop
exit /b 0

:port_salah
>&2 echo Ralat: port tidak sah: %PORT%
exit /b 1

:tiada_server
>&2 echo Ralat: %SERVER% tiada.
exit /b 1

:tiada_node
>&2 echo Ralat: Node.js tidak dijumpai dalam PATH.
exit /b 1

rem ==========================================================================
rem  Mod --stop
rem ==========================================================================
:stop
if not exist "%PID_FILE%" (
    echo Pelayan tidak berjalan ^(fail PID tiada^).
    exit /b 0
)
set "OLD_PID="
for /f "usebackq tokens=*" %%P in ("%PID_FILE%") do set "OLD_PID=%%P"
call :is_pid %OLD_PID%
if errorlevel 1 goto :sudah_berhenti
call :is_alive %OLD_PID%
if errorlevel 1 goto :sudah_berhenti
call :is_our_server %OLD_PID%
if errorlevel 1 goto :bukan_pelayan

taskkill /PID %OLD_PID% /T /F >nul 2>nul
set /a N=0
:tunggu_henti
call :is_alive %OLD_PID%
if errorlevel 1 goto :dihentikan
set /a N+=1
if %N% GEQ 5 goto :gagal_henti
ping -n 2 127.0.0.1 >nul
goto :tunggu_henti

:dihentikan
del /q "%PID_FILE%" >nul 2>nul
echo Pelayan dihentikan (PID %OLD_PID%).
exit /b 0

:sudah_berhenti
del /q "%PID_FILE%" >nul 2>nul
echo Pelayan sudah berhenti (fail PID lama dibuang).
exit /b 0

:bukan_pelayan
>&2 echo AMARAN: PID %OLD_PID% bukan pelayan serve.mjs; tidak dihentikan.
del /q "%PID_FILE%" >nul 2>nul
exit /b 1

:gagal_henti
>&2 echo AMARAN: pelayan (PID %OLD_PID%) masih berjalan.
exit /b 1

rem ==========================================================================
rem  Subrutin
rem ==========================================================================

:is_pid
rem %1 = nilai; pulangkan 0 jika hanya digit 0-9
if "%1"=="" exit /b 1
for /f "delims=0123456789" %%A in ("%1") do exit /b 1
exit /b 0

:is_alive
rem %1 = PID; pulangkan 0 jika proses masih wujud
if "%1"=="" exit /b 1
tasklist /fi "PID eq %1" /nh 2>nul | findstr /r /c:"[ ]%1[ ]" >nul
exit /b %errorlevel%

:is_our_server
rem %1 = PID, %2 = port (pilihan; jika diberi, mesti sepadan)
if "%1"=="" exit /b 1
set "PS_CMD=$p = Get-CimInstance Win32_Process -Filter 'ProcessId=%1' -ErrorAction SilentlyContinue; if (-not $p) { exit 1 }; if (-not $p.CommandLine -or $p.CommandLine -notmatch 'serve\.mjs') { exit 1 }; "
if not "%2"=="" set "PS_CMD=%PS_CMD%if ($p.CommandLine -notmatch '(^|\s)%2(\s|$)') { exit 1 }; "
set "PS_CMD=%PS_CMD%exit 0"
powershell -NoProfile -Command "%PS_CMD%" >nul 2>nul
exit /b %errorlevel%

:port_open
rem %1 = port; pulangkan 0 jika port sedang digunakan (boleh disambung)
node -e "const net=require('net');const s=net.connect({host:'127.0.0.1',port:+process.argv[1]});s.setTimeout(500);s.on('connect',()=>process.exit(0));s.on('error',()=>process.exit(1));s.on('timeout',()=>process.exit(1));" %1 >nul 2>nul
exit /b %errorlevel%

:probe
rem %1 = port; pulangkan 0 jika pelayan menjawab URL utama
set "URL=http://127.0.0.1:%1/"
where curl.exe >nul 2>nul
if errorlevel 1 goto :probe_node
curl.exe -fsS --max-time 1 "%URL%" >nul 2>nul
exit /b %errorlevel%
:probe_node
node -e "fetch(process.argv[1]).then(r=>process.exit(r.ok?0:1),()=>process.exit(1))" "%URL%" >nul 2>nul
exit /b %errorlevel%

:tunjuk_log
powershell -NoProfile -Command "Get-Content -LiteralPath '%LOG_FILE%' -Tail 20 -ErrorAction SilentlyContinue" 1>&2
exit /b 0
