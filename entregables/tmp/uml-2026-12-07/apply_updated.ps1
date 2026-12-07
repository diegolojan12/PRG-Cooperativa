param([string]$Target='entregables/SUMA-Diagramas_Actualizados_2026-12-07.eapx')
$ErrorActionPreference='Stop'
$source=(Resolve-Path -LiteralPath 'entregables/SUMA-Diagramas_Vistas_Final.eapx').Path
$targetPath=[IO.Path]::GetFullPath((Join-Path (Get-Location) $Target))
$workspace=(Get-Location).Path.TrimEnd('\')+'\'
if(-not $targetPath.StartsWith($workspace,[StringComparison]::OrdinalIgnoreCase) -or $source -eq $targetPath){throw 'Destino fuera del proyecto o igual a fuente'}
$inventory=Get-Content -LiteralPath (Join-Path $PSScriptRoot 'inventory.json') -Raw -Encoding utf8|ConvertFrom-Json
if((Get-FileHash -LiteralPath $source).Hash -ne $inventory.sha256){throw 'La fuente cambió; repetir snapshot antes de aplicar'}
Copy-Item -LiteralPath $source -Destination $targetPath -Force
$connection=New-Object -ComObject ADODB.Connection
$connection.Open('Provider=Microsoft.ACE.OLEDB.12.0;Data Source='+$targetPath)
$queries=Get-Content -LiteralPath (Join-Path $PSScriptRoot 'update.sql.json') -Raw -Encoding utf8|ConvertFrom-Json
[void]$connection.BeginTrans()
$i=0
try {
    foreach($q in $queries){
        try {[void]$connection.Execute($q)}catch{throw ('Sentencia '+$i+': '+$q.Substring(0,[Math]::Min(280,$q.Length))+' / '+$_.Exception.Message)}
        $i++
        if($i%3000 -eq 0){Write-Output "Aplicadas $i / $($queries.Count)"}
    }
    $connection.CommitTrans()
} catch {$connection.RollbackTrans();throw} finally {$connection.Close()}
if((Get-FileHash -LiteralPath $source).Hash -ne $inventory.sha256){throw 'La fuente original cambió'}
Write-Output "Creado: $targetPath ($i sentencias); fuente original intacta"
