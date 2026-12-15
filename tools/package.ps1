# Build an offline source bundle. No browser profiles, caches or external dependencies.
$ErrorActionPreference = 'Stop'
$root = (Resolve-Path -LiteralPath (Join-Path $PSScriptRoot '..')).Path
Push-Location -LiteralPath $root
try {
    node tools/build.mjs --release
    if ($LASTEXITCODE -ne 0) { throw 'Release build failed' }
    $standard = 'build/standard/THE-SEVENTH.html'
    $privateFiles = @('test-console.js','test-jump.js','test-route.js','test-console.mjs','tester-start.mjs','test-route.test.js','jump-check.js')
    $files = @(
        Get-Item -LiteralPath README.md, index.html, style.css, package.json, package-lock.json, .gitignore, art/station.jpg, $standard
        Get-ChildItem -LiteralPath src, tests, tools -File | Where-Object { $_.Name -notin $privateFiles }
        Get-Item -LiteralPath docs/guide-ru.md, docs/verification-v3.md, docs/annotation.md, qa/before/entry.json, build/pages/index.html
        Get-Item -LiteralPath .gitattributes, qa/v3/recheck/bench.json
        Get-ChildItem -LiteralPath qa/after -File | Where-Object { $_.Extension -in '.jpg','.json' }
        Get-ChildItem -LiteralPath qa/v3/final, qa/v3/matrix, qa/v3/ordeal -File | Where-Object { $_.Name -ne 'failure.jpg' }
        Get-ChildItem -LiteralPath qa/v3 -File | Where-Object {
            $_.Name -match '^(compare\.html|comparison\.jpg|council\.jpg|response\.jpg|pane\.jpg|pacing\.json|arrival.*\.jpg|(route38|route39|route40|continuity|pacing|desktop|matrix|unit|timing|ordeal|arrival|recheck|pages)\.log|route-(38|39|40)-.+\.jpg)$'
        }
    )
    $target = Join-Path $root 'build/THE-SEVENTH-3.1-source.zip'
    $zip = [IO.Compression.ZipArchive]::new([IO.File]::Open($target, [IO.FileMode]::Create, [IO.FileAccess]::Write), [IO.Compression.ZipArchiveMode]::Create)
    try {
        foreach ($file in $files) {
            $entry = $file.FullName.Substring($root.Length+1).Replace('\','/')
            if ($entry -eq $standard) { $entry = 'build/THE-SEVENTH.html' }
            [void][IO.Compression.ZipFileExtensions]::CreateEntryFromFile($zip,$file.FullName,$entry,[IO.Compression.CompressionLevel]::Optimal)
        }
    } finally { $zip.Dispose() }
    $check = [IO.Compression.ZipFile]::OpenRead($target)
    try {
        if ($check.Entries.Count -ne $files.Count) { throw 'Incorrect entry count' }
        foreach ($entry in $check.Entries) {
            if ($entry.FullName -match '(^/|^\.\.|^\.tools/|^node_modules/)') { throw 'Invalid entry' }
            $stream = $entry.Open()
            try { $a = (Get-FileHash -InputStream $stream -Algorithm SHA256).Hash }
            finally { $stream.Dispose() }
            $source = if ($entry.FullName -eq 'build/THE-SEVENTH.html') { $standard } else { $entry.FullName }
            $b = (Get-FileHash -LiteralPath $source -Algorithm SHA256).Hash
            if ($a -ne $b) { throw "Invalid checksum $($entry.FullName)" }
        }
        Write-Output "SHA-256 verified for $($check.Entries.Count) files"
    } finally { $check.Dispose() }
    $site = Join-Path $root 'build/THE-SEVENTH-pages.zip'
    Compress-Archive -LiteralPath 'build/pages/index.html' -DestinationPath $site -Force
    $check = [IO.Compression.ZipFile]::OpenRead($site)
    try {
        if ($check.Entries.Count -ne 1 -or $check.Entries[0].FullName -ne 'index.html') { throw 'Unexpected site content' }
        $stream = $check.Entries[0].Open()
        try { $a = (Get-FileHash -InputStream $stream -Algorithm SHA256).Hash }
        finally { $stream.Dispose() }
        if ($a -ne (Get-FileHash -LiteralPath 'build/pages/index.html' -Algorithm SHA256).Hash) { throw 'Invalid site archive' }
    } finally { $check.Dispose() }
    $standalone = Join-Path $root 'build/THE-SEVENTH-3.1-offline.zip'
    Compress-Archive -LiteralPath $standard -DestinationPath $standalone -Force
    $check = [IO.Compression.ZipFile]::OpenRead($standalone)
    try {
        if ($check.Entries.Count -ne 1 -or $check.Entries[0].FullName -ne 'THE-SEVENTH.html') { throw 'Unexpected offline content' }
        $stream = $check.Entries[0].Open()
        try { $a = (Get-FileHash -InputStream $stream -Algorithm SHA256).Hash }
        finally { $stream.Dispose() }
        if ($a -ne (Get-FileHash -LiteralPath $standard -Algorithm SHA256).Hash) { throw 'Invalid standalone game archive' }
    } finally { $check.Dispose() }
    Get-Item -LiteralPath $target,$site,$standalone,$standard | Select-Object Name,Length
} finally { Pop-Location }
