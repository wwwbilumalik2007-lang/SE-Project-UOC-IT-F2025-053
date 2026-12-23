@echo off
cd /d "%~dp0"
echo ============================================================
echo  Give the latest products to sellers (removes all old products)
echo  Make sure MySQL is running and the website server is STOPPED.
echo ============================================================
echo.
echo --- Preview (changes nothing) ---
node database\reset_products_by_sellers.js
echo.
set /p ok=Type YES and press Enter to apply (a backup is made first): 
if /i "%ok%"=="YES" (
  node database\reset_products_by_sellers.js --apply
) else (
  echo Cancelled. Nothing was changed.
)
echo.
pause
