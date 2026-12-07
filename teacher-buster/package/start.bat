@echo off
rem Teacher Buster - start script (Windows). Extra arguments go to VICE, e.g. start.bat -fullscreen
cd /d "%~dp0"
start "" "vice\x64sc.exe" -default -autostartprgmode 1 -autostart "%~dp0teacherbuster.prg" %*
