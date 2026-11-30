param(
    [Parameter(Mandatory = $true, Position = 0)]
    [ValidateSet('setup', 'start', 'stop', 'health', 'migrate', 'backup', 'seed', 'test', 'test-backend')]
    [string] $Action,
    [Parameter(ValueFromRemainingArguments = $true)]
    [string[]] $ScriptArguments
)

$ErrorActionPreference = 'Stop'
$wsl = Get-Command 'wsl.exe' -ErrorAction SilentlyContinue
if (-not $wsl) {
    throw 'Instale WSL2 e configure JDK, Node, Maven, Yarn e PostgreSQL client tools dentro da distribuição Linux.'
}

$repositoryPath = (Resolve-Path (Join-Path $PSScriptRoot '../..')).Path
$linuxPath = & $wsl.Source wslpath -a $repositoryPath
if ($LASTEXITCODE -ne 0 -or -not $linuxPath) {
    throw 'Não foi possível resolver o caminho do repositório para WSL2.'
}

& $wsl.Source --cd $linuxPath -- bash "scripts/dev/$Action.sh" @ScriptArguments
exit $LASTEXITCODE
