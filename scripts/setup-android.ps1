# Configures local Android build files after expo prebuild.
# Run automatically via `npm run dev:android`, or manually after prebuild.

$ErrorActionPreference = "Stop"

$projectRoot = Resolve-Path (Join-Path $PSScriptRoot "..")
$androidDir = Join-Path $projectRoot "android"

if (-not (Test-Path $androidDir)) {
  Write-Host "android/ not found. Running expo prebuild..."
  Push-Location $projectRoot
  npx expo prebuild --platform android --no-install
  Pop-Location
} else {
  Write-Host "Syncing Android launcher icons from app.json..."
  Push-Location $projectRoot
  node scripts/sync-android-icons.mjs
  Pop-Location
}

$sdkPath = Join-Path $env:LOCALAPPDATA "Android\Sdk"
if (-not (Test-Path $sdkPath)) {
  Write-Error "Android SDK not found at $sdkPath. Install Android Studio first."
}

$jbrPath = "C:\Program Files\Android\Android Studio\jbr"
if (-not (Test-Path $jbrPath)) {
  Write-Warning "Android Studio JBR not found at $jbrPath. Build may fail if system Java is too new (use JDK 17-21)."
  $jbrPath = $null
}

# local.properties
$escapedSdk = $sdkPath -replace "\\", "\\"
@"
sdk.dir=$escapedSdk
"@ | Set-Content -Encoding ASCII (Join-Path $androidDir "local.properties")
Write-Host "Wrote android/local.properties (sdk.dir=$sdkPath)"

# gradle.properties patches
$gradleProps = Join-Path $androidDir "gradle.properties"
$content = Get-Content $gradleProps -Raw

if ($content -notmatch "android\.enableLongPaths=true") {
  $content = $content -replace "android\.useAndroidX=true", "android.useAndroidX=true`nandroid.enableLongPaths=true"
}

if ($jbrPath -and $content -notmatch "org\.gradle\.java\.home=") {
  $escapedJbr = $jbrPath -replace "\\", "\\"
  $content = $content -replace "org\.gradle\.jvmargs=", "org.gradle.java.home=$escapedJbr`norg.gradle.jvmargs="
}

if ($content -notmatch "--enable-native-access=ALL-UNNAMED") {
  $content = $content -replace "org\.gradle\.jvmargs=(-Xmx\d+m -XX:MaxMetaspaceSize=\d+m)", 'org.gradle.jvmargs=$1 --enable-native-access=ALL-UNNAMED'
}

# Release lint (e.g. react-native-reanimated:lintVitalAnalyzeRelease) can exhaust Metaspace on Windows.
if ($content -match "MaxMetaspaceSize=(\d+)m" -and [int]$Matches[1] -lt 1024) {
  $content = $content -replace "MaxMetaspaceSize=\d+m", "MaxMetaspaceSize=1024m"
}
if ($content -match "-Xmx(\d+)m" -and [int]$Matches[1] -lt 4096) {
  $content = $content -replace "-Xmx\d+m", "-Xmx4096m"
}
if ($content -notmatch "android\.lint\.checkReleaseBuilds=") {
  $content += "`nandroid.lint.checkReleaseBuilds=false`n"
}

Set-Content -Encoding ASCII $gradleProps $content
Write-Host "Updated android/gradle.properties"

# Ninja 1.10.x (bundled with Android SDK CMake) fails on Windows paths >260 chars even
# when LongPathsEnabled=1. Upgrade to 1.12+ and point Gradle at the new binary.
$ninjaMinVersion = [version]"1.12.0"
$ninjaUrl = "https://github.com/ninja-build/ninja/releases/download/v1.12.1/ninja-win.zip"
$ninjaBin = $null

Get-ChildItem (Join-Path $sdkPath "cmake") -Directory -ErrorAction SilentlyContinue | ForEach-Object {
  $candidate = Join-Path $_.FullName "bin\ninja.exe"
  if (-not (Test-Path $candidate)) { return }

  $versionText = (& $candidate --version 2>$null | Select-Object -First 1)
  $version = $null
  [version]::TryParse($versionText, [ref]$version) | Out-Null
  if ($version -and $version -ge $ninjaMinVersion) {
    if (-not $ninjaBin) { $ninjaBin = $candidate }
    return
  }

  Write-Host "Upgrading Ninja at $candidate (was $versionText)..."
  $zipPath = Join-Path $env:TEMP "ninja-win.zip"
  Invoke-WebRequest -Uri $ninjaUrl -OutFile $zipPath
  Expand-Archive -Path $zipPath -DestinationPath $env:TEMP -Force
  Copy-Item -Path (Join-Path $env:TEMP "ninja.exe") -Destination $candidate -Force
  Remove-Item $zipPath -Force -ErrorAction SilentlyContinue
  Remove-Item (Join-Path $env:TEMP "ninja.exe") -Force -ErrorAction SilentlyContinue
  $ninjaBin = $candidate
  Write-Host "Upgraded Ninja to $(& $candidate --version)"
}

if ($ninjaBin) {
  $escapedNinja = $ninjaBin -replace "\\", "\\"
  if ($content -match "android\.ninjaPath=.*") {
    $content = $content -replace "android\.ninjaPath=.*", "android.ninjaPath=$escapedNinja"
  } else {
    $content += "`nandroid.ninjaPath=$escapedNinja`n"
  }
  Set-Content -Encoding ASCII $gradleProps $content
  Write-Host "Set android.ninjaPath=$ninjaBin"
}

$appBuildGradle = Join-Path $androidDir "app\build.gradle"
if (Test-Path $appBuildGradle) {
  $gradle = Get-Content $appBuildGradle -Raw
  $patch = @"
        // windows-long-paths (setup-android.ps1)
        externalNativeBuild {
            cmake {
                def ninjaPath = (findProperty('android.ninjaPath') ?: '').replace("\\", "/")
                if (ninjaPath) {
                    arguments "-DCMAKE_MAKE_PROGRAM=`${ninjaPath}",
                              "-DCMAKE_OBJECT_PATH_MAX=1024"
                }
            }
        }

"@
  if ($gradle -notmatch "windows-long-paths \(setup-android\.ps1\)") {
    $gradle = $gradle -replace "(buildConfigField `"String`", `"REACT_NATIVE_RELEASE_LEVEL`".*\r?\n)", "`$1$patch"
    Set-Content -Encoding ASCII $appBuildGradle $gradle
    Write-Host "Patched android/app/build.gradle for Windows long paths"
  }
}

# Shorter paths help avoid Windows MAX_PATH issues during native builds
if (-not $env:GRADLE_USER_HOME) {
  $env:GRADLE_USER_HOME = "C:\gradle"
  New-Item -ItemType Directory -Force -Path $env:GRADLE_USER_HOME | Out-Null
}
if ($jbrPath) {
  $env:JAVA_HOME = $jbrPath
}

Write-Host "Ready. GRADLE_USER_HOME=$env:GRADLE_USER_HOME"
if ($jbrPath) { Write-Host "JAVA_HOME=$env:JAVA_HOME" }
