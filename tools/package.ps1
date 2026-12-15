# Build an offline source bundle. No browser profiles, caches or external dependencies.
$ErrorActionPreference = 'Stop'
$root = (Resolve-Path -LiteralPath (Join-Path $PSScriptRoot '..')).Path
Push-Location -LiteralPath $root
try {
    $files = @(
        Get-Item -LiteralPath README.md, index.html, style.css, package.json, package-lock.json, .gitignore, art/station.jpg, build/THE-SEVENTH.html
        Get-ChildItem -LiteralPath src, tests, tools -File
        Get-Item -LiteralPath docs/guide-ru.md, docs/verification-v3.md, docs/annotation.md, qa/before/entry.json, build/pages/index.html
        Get-Item -LiteralPath .gitattributes, qa/v3/recheck/bench.json
        Get-ChildItem -LiteralPath qa/after -File | Where-Object { $_.Extension -in '.jpg','.json' }
        Get-ChildItem -LiteralPath qa/v3/final, qa/v3/matrix, qa/v3/ordeal -File | Where-Object { $_.Name -ne 'failure.jpg' }
        Get-ChildItem -LiteralPath qa/v3 -File | Where-Object {
            $_.Name -match '^(compare\.html|comparison\.jpg|council\.jpg|response\.jpg|pane\.jpg|pacing\.json|arrival.*\.jpg|(route38|route39|route40|continuity|pacing|desktop|matrix|unit|timing|ordeal|arrival|recheck|pages)\.log|route-(38|39|40)-.+\.jpg)$'
        }
    )
    $target = Join-Path $root 'build/THE-SEVENTH-3-source.zip'
    $zip = [IO.Compression.ZipArchive]::new([IO.File]::Open($target, [IO.FileMode]::Create, [IO.FileAccess]::Write), [IO.Compression.ZipArchiveMode]::Create)
    try {
        foreach ($file in $files) {
            $entry = $file.FullName.Substring($root.Length+1).Replace('\','/')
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
            $b = (Get-FileHash -LiteralPath $entry.FullName -Algorithm SHA256).Hash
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
    $standalone = Join-Path $root 'build/THE-SEVENTH-3-offline.zip'
    Compress-Archive -LiteralPath 'build/THE-SEVENTH.html' -DestinationPath $standalone -Force
    $check = [IO.Compression.ZipFile]::OpenRead($standalone)
    try {
        if ($check.Entries.Count -ne 1 -or $check.Entries[0].FullName -ne 'THE-SEVENTH.html') { throw 'Unexpected offline content' }
        $stream = $check.Entries[0].Open()
        try { $a = (Get-FileHash -InputStream $stream -Algorithm SHA256).Hash }
        finally { $stream.Dispose() }
        if ($a -ne (Get-FileHash -LiteralPath 'build/THE-SEVENTH.html' -Algorithm SHA256).Hash) { throw 'Invalid standalone game archive' }
    } finally { $check.Dispose() }
    Get-Item -LiteralPath $target,$site,$standalone,build/THE-SEVENTH.html | Select-Object Name,Length
} finally { Pop-Location }
