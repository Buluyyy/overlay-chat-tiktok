@echo off
title LayarChat Desktop (Electron)
echo Menjalankan LayarChat versi Desktop...
call npm install --legacy-peer-deps
call npm run build
pushd electron
call npm install
call npm start
popd
