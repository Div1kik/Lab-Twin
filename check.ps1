param(
  [string]$Message = "chore: update project structure, docs, and check script",
  [switch]$Push
)

$ErrorActionPreference = "Stop"
Set-Location $PSScriptRoot

Write-Host "Checking JavaScript syntax in src/..." -ForegroundColor Cyan
Get-ChildItem -Path "src" -Filter "*.js" -Recurse | ForEach-Object {
  node --check $_.FullName
  Write-Host "  OK: $($_.FullName)" -ForegroundColor Green
}

git status -s

if ($Push) {
  $changes = git status --porcelain
  if ($changes) {
    git add -A
    git commit -m $Message
    git push
    Write-Host "Pushed to remote." -ForegroundColor Green
  } else {
    Write-Host "No changes to commit." -ForegroundColor Yellow
  }
}