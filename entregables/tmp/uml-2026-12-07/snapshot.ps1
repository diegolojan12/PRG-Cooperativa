param(
    [string]$Source = 'entregables/SUMA-Diagramas_Vistas_Final.eapx',
    [string]$Destination = 'entregables/tmp/uml-2026-12-07'
)
$ErrorActionPreference = 'Stop'
$sourcePath = (Resolve-Path -LiteralPath $Source).Path
$destinationPath = [IO.Path]::GetFullPath((Join-Path (Get-Location) $Destination))
New-Item -ItemType Directory -Path $destinationPath -Force | Out-Null
$before = (Get-FileHash -LiteralPath $sourcePath -Algorithm SHA256).Hash
$connection = New-Object -ComObject ADODB.Connection
$connection.Mode = 1
$connection.Open('Provider=Microsoft.ACE.OLEDB.12.0;Data Source=' + $sourcePath + ';Mode=Read')
function Read-Rows([string]$Query) {
    $rs = $connection.Execute($Query)
    $rows = [Collections.Generic.List[object]]::new()
    try {
        while (-not $rs.EOF) {
            $row = [ordered]@{}
            for ($i = 0; $i -lt $rs.Fields.Count; $i++) {
                $field = $rs.Fields.Item($i)
                $row[$field.Name] = if ($field.Value -is [DBNull]) { $null } else { $field.Value }
            }
            $rows.Add([pscustomobject]$row)
            $rs.MoveNext()
        }
    } finally { $rs.Close() }
    return ,$rows.ToArray()
}
$snapshot = [ordered]@{}
$schema = [ordered]@{}
$inventory = [ordered]@{ source = $sourcePath; sha256 = $before; mode = 'Read'; tables = [ordered]@{} }
try {
    foreach ($table in @('t_package','t_object','t_diagram','t_connector','t_diagramobjects','t_diagramlinks','t_xref','t_attribute','t_operation','t_operationparams','t_objectproperties','t_connectortag')) {
        $rows = Read-Rows ('SELECT * FROM [' + $table + ']')
        $snapshot[$table] = @($rows)
        $inventory.tables[$table] = @($rows).Count
        $rs = $connection.Execute('SELECT TOP 1 * FROM [' + $table + ']')
        $fields = @()
        for ($i = 0; $i -lt $rs.Fields.Count; $i++) {
            $field = $rs.Fields.Item($i)
            $fields += [ordered]@{ name = $field.Name; type = $field.Type; size = $field.DefinedSize }
        }
        $rs.Close()
        $schema[$table] = $fields
    }
} finally { $connection.Close() }
$after = (Get-FileHash -LiteralPath $sourcePath -Algorithm SHA256).Hash
if ($before -ne $after) { throw 'El archivo fuente cambió durante la lectura.' }
$inventory.maxIds = [ordered]@{
    Object_ID = ($snapshot.t_object | Measure-Object Object_ID -Maximum).Maximum
    Package_ID = ($snapshot.t_package | Measure-Object Package_ID -Maximum).Maximum
    Diagram_ID = ($snapshot.t_diagram | Measure-Object Diagram_ID -Maximum).Maximum
    Connector_ID = ($snapshot.t_connector | Measure-Object Connector_ID -Maximum).Maximum
    Attribute_ID = ($snapshot.t_attribute | Measure-Object ID -Maximum).Maximum
    OperationID = ($snapshot.t_operation | Measure-Object OperationID -Maximum).Maximum
}
$inventory.diagramTypes = @($snapshot.t_diagram | Group-Object Diagram_Type | ForEach-Object { [ordered]@{ type=$_.Name; count=$_.Count } })
$utf8 = [Text.UTF8Encoding]::new($false)
[IO.File]::WriteAllText((Join-Path $destinationPath 'snapshot.json'), (ConvertTo-Json -InputObject $snapshot -Depth 30), $utf8)
[IO.File]::WriteAllText((Join-Path $destinationPath 'schema.json'), (ConvertTo-Json -InputObject $schema -Depth 10), $utf8)
[IO.File]::WriteAllText((Join-Path $destinationPath 'inventory.json'), (ConvertTo-Json -InputObject $inventory -Depth 10), $utf8)
$inventory | ConvertTo-Json -Depth 10
