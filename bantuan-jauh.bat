@echo off
setlocal EnableExtensions
chcp 65001 >nul
cd /d "%~dp0"

echo ============================================================
echo   BANTUAN JAUH - Tailscale + OpenCode (projek KAFAI)
echo ============================================================
echo.

where tailscale >nul 2>nul
if errorlevel 1 (
  echo [RALAT] Tailscale tidak dijumpai. Pasang dari https://tailscale.com
  pause & exit /b 1
)

set "TS_IP="
for /f "usebackq tokens=*" %%I in (`tailscale ip -4 2^>nul`) do if not defined TS_IP set "TS_IP=%%I"
if not defined TS_IP (
  echo [RALAT] Tailscale belum disambung.
  echo Buka aplikasi Tailscale dan log masuk dengan akaun Gmail yang SAMA
  echo dengan developer, kemudian jalankan semula fail ini.
  pause & exit /b 1
)

echo Tailscale OK  : %TS_IP%
echo.

echo [1/2] Memulakan pelayan laman tempatan (6573)...
call "%~dp0start.bat"

echo.
echo [2/2] Memulakan OpenCode untuk bantuan jauh pada IP Tailscale sahaja...
echo       URL untuk developer : http://%TS_IP%:4096
echo       (Hanya peranti dalam Tailscale yang SAMA akaun boleh capai)
echo.
echo       Beritahu IP ini kepada developer melalui WhatsApp.
echo       Tutup tetingkap ini selepas bantuan selesai.
echo.
call opencode.cmd serve --hostname %TS_IP% --port 4096
pause
