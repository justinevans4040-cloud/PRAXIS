$ErrorActionPreference = 'Stop'
Set-StrictMode -Version Latest
$root = Split-Path -Parent $MyInvocation.MyCommand.Path
$sdk = Join-Path $env:LOCALAPPDATA 'Android\Sdk'
$tools = Join-Path $sdk 'build-tools\35.0.0'
$androidJar = Join-Path $sdk 'platforms\android-35\android.jar'
$javaHome = Join-Path $env:USERPROFILE 'jdk17\jdk-17.0.20.1+1'
if ($env:JAVA_HOME -and (Test-Path (Join-Path $env:JAVA_HOME 'bin\javac.exe'))) { $javaHome = $env:JAVA_HOME }
$javac = Join-Path $javaHome 'bin\javac.exe'
$keytool = Join-Path $javaHome 'bin\keytool.exe'
$env:JAVA_HOME = $javaHome
$env:PATH = (Join-Path $javaHome 'bin') + ';' + $env:PATH
$stage = Join-Path $root 'build\stage'
$classes = Join-Path $root 'build\classes'
$dex = Join-Path $root 'build\dex'
$apk = Join-Path $root 'PRAXIS-S24-v0.4.0.apk'
foreach ($item in @($tools,$androidJar,$javac,$keytool)) { if (!(Test-Path $item)) { throw "Missing Android build dependency: $item" } }
foreach ($item in @($stage,$classes,$dex)) { New-Item -ItemType Directory -Path $item -Force | Out-Null }
foreach ($item in @($stage,$classes,$dex)) { Get-ChildItem $item -Force | Remove-Item -Recurse -Force -ErrorAction SilentlyContinue }

Write-Host 'GATE 1: Structural and security regression tests'
& python (Join-Path $root 'tests\praxis_acceptance.py')
if ($LASTEXITCODE -ne 0) { throw 'Structural tests failed' }
& python (Join-Path $root 'tests\praxis_security.py')
if ($LASTEXITCODE -ne 0) { throw 'Security tests failed' }
& python (Join-Path $root 'tests\android\praxis_network_contract.py')
if ($LASTEXITCODE -ne 0) { throw 'Android network contract failed' }

Write-Host 'GATE 2: UI command and hostile-input smoke tests'
& 'C:\Program Files\nodejs\node.exe' (Join-Path $root 'tests\praxis-smoke.cjs')
if ($LASTEXITCODE -ne 0) { throw 'UI smoke tests failed' }

Write-Host 'GATE 3: Compile Android Java'
$javaSources = @(Get-ChildItem (Join-Path $root 'app\src\main\java') -Recurse -Filter '*.java' -File | Select-Object -ExpandProperty FullName)
if ($javaSources.Count -lt 3) { throw 'Missing native PRAXIS gateway classes' }
& $javac --release 8 -encoding UTF-8 -classpath $androidJar -d $classes @javaSources
if ($LASTEXITCODE -ne 0) { throw 'Java compile failed' }

Write-Host 'GATE 4: Resource + DEX generation'
& (Join-Path $tools 'aapt2.exe') compile --dir (Join-Path $root 'app\src\main\res') -o (Join-Path $stage 'resources.zip')
if ($LASTEXITCODE -ne 0) { throw 'Resource compile failed' }
& (Join-Path $tools 'aapt2.exe') link -o (Join-Path $stage 'unsigned.apk') --manifest (Join-Path $root 'app\src\main\AndroidManifest.xml') -I $androidJar --auto-add-overlay -R (Join-Path $stage 'resources.zip') --min-sdk-version 26 --target-sdk-version 35 --version-code 4 --version-name 0.4.0
if ($LASTEXITCODE -ne 0) { throw 'Android resource link failed' }
$compiled = @(Get-ChildItem $classes -Recurse -Filter '*.class' -File | Select-Object -ExpandProperty FullName)
if ($compiled.Count -lt 2) { throw 'Java classes are missing' }
& (Join-Path $tools 'd8.bat') --min-api 26 --lib $androidJar --output $dex @compiled
if ($LASTEXITCODE -ne 0) { throw 'DEX conversion failed' }

Write-Host 'GATE 5: Offline asset packaging'
New-Item -ItemType Directory -Path (Join-Path $stage 'assets') -Force | Out-Null
Copy-Item (Join-Path $root 'app\src\main\assets\index.html') (Join-Path $stage 'assets\index.html')
Copy-Item (Join-Path $dex 'classes.dex') (Join-Path $stage 'classes.dex')
Push-Location $stage
try {
    & (Join-Path $tools 'aapt.exe') add 'unsigned.apk' 'classes.dex' 'assets/index.html'
    if ($LASTEXITCODE -ne 0) { throw 'Offline assets missing' }
} finally { Pop-Location }

Write-Host 'GATE 6: Zipalign + hardened local signing identity'
& (Join-Path $tools 'zipalign.exe') -f -p 4 (Join-Path $stage 'unsigned.apk') (Join-Path $stage 'aligned.apk')
if ($LASTEXITCODE -ne 0) { throw 'APK zip alignment failed' }
$signRoot = Join-Path $env:LOCALAPPDATA 'ForgeFront\PraxisSigning'
New-Item -ItemType Directory -Path $signRoot -Force | Out-Null
$keystore = Join-Path $signRoot 'praxis-v3.keystore'
$passwordFile = Join-Path $signRoot 'signing-secret.dpapi.txt'
if (!(Test-Path $passwordFile)) {
    $bytes = New-Object byte[] 32
    $rng = [System.Security.Cryptography.RandomNumberGenerator]::Create()
    try { $rng.GetBytes($bytes) } finally { $rng.Dispose() }
    $newPassword = [Convert]::ToBase64String($bytes)
    $newPassword | ConvertTo-SecureString -AsPlainText -Force | ConvertFrom-SecureString | Set-Content -Path $passwordFile -Encoding ASCII
    Write-Host 'New per-user encrypted signing secret generated outside project folder.'
}
$secure = (Get-Content -Raw $passwordFile).Trim() | ConvertTo-SecureString
$ptr = [Runtime.InteropServices.Marshal]::SecureStringToBSTR($secure)
try { $env:PRAXIS_SIGNING_PASSWORD = [Runtime.InteropServices.Marshal]::PtrToStringBSTR($ptr) }
finally { [Runtime.InteropServices.Marshal]::ZeroFreeBSTR($ptr) }
try {
    if (!(Test-Path $keystore)) {
        & $keytool -genkeypair -noprompt -keystore $keystore -alias praxisv3 -keyalg RSA -keysize 3072 -validity 10950 '-storepass:env' 'PRAXIS_SIGNING_PASSWORD' '-keypass:env' 'PRAXIS_SIGNING_PASSWORD' -dname 'CN=PRAXIS Android V3, OU=ForgeFront, O=Local, C=US'
        if ($LASTEXITCODE -ne 0) { throw 'Signing key generation failed' }
    }
    & (Join-Path $tools 'apksigner.bat') sign --ks $keystore --ks-key-alias praxisv3 --ks-pass env:PRAXIS_SIGNING_PASSWORD --key-pass env:PRAXIS_SIGNING_PASSWORD --out $apk (Join-Path $stage 'aligned.apk')
    if ($LASTEXITCODE -ne 0) { throw 'APK signature failed' }
} finally {
    Remove-Item Env:PRAXIS_SIGNING_PASSWORD -ErrorAction SilentlyContinue
}

Write-Host 'GATE 7: Signature, package ID, permissions and ZIP structure'
& (Join-Path $tools 'apksigner.bat') verify --verbose $apk
if ($LASTEXITCODE -ne 0) { throw 'APK signature validation failed' }
$badging = & (Join-Path $tools 'aapt.exe') dump badging $apk
if ($LASTEXITCODE -ne 0) { throw 'APK manifest validation failed' }
$badging | Select-Object -First 16
if (-not ($badging | Select-String -Quiet "package: name='com.forgefront.praxis'")) { throw 'Wrong Android package ID' }
if (-not ($badging | Select-String -Quiet 'android.permission.INTERNET')) { throw 'Required INTERNET permission is missing' }
if (-not ($badging | Select-String -Quiet "application-label:'PRAXIS'")) { throw 'Wrong launcher label' }
& (Join-Path $tools 'zipalign.exe') -c -p 4 $apk
if ($LASTEXITCODE -ne 0) { throw 'APK alignment recheck failed' }
$hash = (Get-FileHash $apk -Algorithm SHA256).Hash
$size = (Get-Item $apk).Length
Write-Host "VERIFIED_APK=$apk"
Write-Host "SHA256=$hash"
Write-Host "BYTES=$size"
Write-Host 'HARDENED BUILD GATES: PASSED'
