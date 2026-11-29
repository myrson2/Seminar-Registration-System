param(
    [switch]$RequireCleanTree
)

$ErrorActionPreference = "Stop"

try {
    $repoRoot = (git rev-parse --show-toplevel).Trim()
} catch {
    Write-Host "[FAIL] Not inside a git repository" -ForegroundColor Red
    exit 1
}

Push-Location $repoRoot

try {
    # 1. Clean tree check (optional)
    if ($RequireCleanTree) {
        $status = git status --porcelain
        if ($status) {
            Write-Host "[FAIL] DIRTY_WORKING_TREE: Working tree has uncommitted changes" -ForegroundColor Red
            exit 1
        }
    }

    # 2. Verify credentials/ ignore rules (both root and backend/credentials/)
    git check-ignore -q credentials/probe.json
    $rootIgnored = ($LASTEXITCODE -eq 0)

    git check-ignore -q backend/credentials/probe.json
    $backendIgnored = ($LASTEXITCODE -eq 0)

    if (-not $rootIgnored -or -not $backendIgnored) {
        Write-Host "[FAIL] CREDENTIALS_NOT_IGNORED: credentials/ and/or backend/credentials/ must be ignored by git" -ForegroundColor Red
        exit 1
    }

    # 3. Gather candidate files (tracked + untracked non-ignored)
    $files = git ls-files --cached --others --exclude-standard
    if (-not $files) {
        Write-Host "[FAIL] NO_FILES_FOUND: No candidate files found to scan" -ForegroundColor Red
        exit 1
    }

    # Patterns
    $privateKeyPattern = "-----BEGIN (RSA |EC |DSA |OPENSSH )?PRIVATE KEY-----"
    $googleApiKeyPattern = "AIza[0-9A-Za-z_-]{35}"
    $resendKeyPattern = "re_[A-Za-z0-9]{20,}"

    $violations = @()
    $scannedCount = 0

    foreach ($file in $files) {
        if (-not (Test-Path -LiteralPath $file -PathType Leaf)) {
            continue
        }

        # Skip binary files by reading up to the first 8000 bytes
        $resolvedPath = (Resolve-Path -LiteralPath $file).Path
        $stream = [System.IO.File]::OpenRead($resolvedPath)
        $isBinary = $false
        try {
            $buffer = New-Object byte[] 8000
            $readCount = $stream.Read($buffer, 0, 8000)
            for ($i = 0; $i -lt $readCount; $i++) {
                if ($buffer[$i] -eq 0) {
                    $isBinary = $true
                    break
                }
            }
        } finally {
            $stream.Dispose()
        }

        if ($isBinary) {
            continue
        }

        $scannedCount++
        $lines = [System.IO.File]::ReadAllLines($resolvedPath)
        $lineNum = 0

        foreach ($line in $lines) {
            $lineNum++

            if ([System.Text.RegularExpressions.Regex]::IsMatch($line, $privateKeyPattern)) {
                $violations += "[FAIL] PRIVATE_KEY in ${file}:${lineNum}"
            }
            if ([System.Text.RegularExpressions.Regex]::IsMatch($line, $googleApiKeyPattern)) {
                $violations += "[FAIL] GOOGLE_API_KEY in ${file}:${lineNum}"
            }
            if ([System.Text.RegularExpressions.Regex]::IsMatch($line, $resendKeyPattern)) {
                $violations += "[FAIL] RESEND_API_KEY in ${file}:${lineNum}"
            }
        }
    }

    if ($violations.Count -gt 0) {
        foreach ($v in $violations) {
            Write-Host $v -ForegroundColor Red
        }
        exit 1
    }

    Write-Host "[OK] Secret scan passed ($scannedCount files checked, 0 violations)" -ForegroundColor Green
    exit 0
} finally {
    Pop-Location
}
