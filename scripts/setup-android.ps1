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

Set-Content -Encoding ASCII $gradleProps $content
Write-Host "Updated android/gradle.properties"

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
