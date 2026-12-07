param([string]$Queries='classes-layout.sql.json')
$ErrorActionPreference='Stop'
$target=(Resolve-Path -LiteralPath 'entregables/SUMA-Diagramas_Actualizados_2026-12-07.eapx').Path
$statements=Get-Content -LiteralPath (Join-Path $PSScriptRoot $Queries) -Raw -Encoding utf8|ConvertFrom-Json
$connection=New-Object -ComObject ADODB.Connection
$connection.Open('Provider=Microsoft.ACE.OLEDB.12.0;Data Source='+$target)
[void]$connection.BeginTrans()
try{foreach($query in $statements){[void]$connection.Execute($query)};$connection.CommitTrans()}catch{$connection.RollbackTrans();throw}finally{$connection.Close()}
Write-Output "Aplicado $Queries : $($statements.Count) sentencias"
