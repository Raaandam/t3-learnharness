# Installs LearnHarness for T3 Code on Windows. Run it again to update.
#   irm https://raw.githubusercontent.com/Raaandam/t3-learnharness/main/integrations/t3/install.ps1 | iex
# $env:LEARNHARNESS_DIR chooses another folder than t3-learnharness in your user folder.
& {
  $ErrorActionPreference = "Stop"
  $dir = if ($env:LEARNHARNESS_DIR) { $env:LEARNHARNESS_DIR } else { Join-Path $HOME "t3-learnharness" }
  $repo = if ($env:LEARNHARNESS_REPO) { $env:LEARNHARNESS_REPO } else { "https://github.com/Raaandam/t3-learnharness.git" }
  if (-not (Get-Command git -ErrorAction SilentlyContinue)) { throw "Install Git first: https://git-scm.com/downloads" }
  if (-not (Get-Command node -ErrorAction SilentlyContinue) -or -not (Get-Command npm.cmd -ErrorAction SilentlyContinue)) { throw "Install Node.js first: https://nodejs.org" }
  if ([int](node -p "parseInt(process.versions.node)") -lt 20) { throw "LearnHarness needs Node.js 20 or newer: https://nodejs.org" }
  if (Test-Path (Join-Path $dir ".git")) {
    Write-Host "Updating LearnHarness in $dir"
    git -C $dir pull --ff-only
    if ($LASTEXITCODE) { throw "The update could not be downloaded." }
  } elseif (Test-Path $dir) {
    throw "$dir exists already. Set `$env:LEARNHARNESS_DIR to another folder."
  } else {
    Write-Host "Installing LearnHarness in $dir"
    git clone --single-branch --filter=blob:none $repo $dir
    if ($LASTEXITCODE) { throw "LearnHarness could not be downloaded." }
  }
  Push-Location $dir
  try {
    npm.cmd run t3:setup # npm.ps1 is blocked where scripts aren't allowed
    if ($LASTEXITCODE) { throw "Setup stopped. Run the same command again to continue." }
  } finally { Pop-Location }
}
