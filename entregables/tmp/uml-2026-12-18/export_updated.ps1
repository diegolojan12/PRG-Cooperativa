param([string]$Codes='sample')
$ErrorActionPreference='Stop'
$manifest=Get-Content -LiteralPath (Join-Path $PSScriptRoot 'export-manifest.json') -Raw -Encoding utf8|ConvertFrom-Json
$output=Join-Path (Get-Location) 'entregables/diagramas/Actualizados-2026-12-18'
$app=New-Object -ComObject EA.App
$repo=$app.Repository
$repo.ShowWindow(0)
$done=@()
try {
    if(-not $repo.OpenFile((Join-Path (Get-Location) 'entregables/SUMA-Diagramas_Actualizados_2026-12-18.eapx'))){throw 'Enterprise Architect no pudo abrir la entrega'}
    $project=$repo.GetProjectInterface()
    foreach($item in $manifest){
        if($Codes -eq 'classes' -and $item.group -ne 'clases'){continue}
        if($Codes -eq 'sample' -and $item.file -notin @('generales/Modulo-17.png','generales/Modulo-20.png','requisitos/RF-57.png','actividades/RF-55-activity.png','secuencias/RF-60-02-sequence.png','secuencias/RF-57-02-sequence.png','clases/Clases-general.png','contexto/Contexto-SUMA.png')){continue}
        if($Codes -eq 'nuevos' -and $item.group -notin @('casos-uso','componentes','despliegue','clases','contexto') -and $item.file -notlike '*RF-31*' -and $item.file -notlike '*RF-50*' -and $item.file -notlike '*RF-11*'){continue}
        $file=Join-Path $output $item.file
        New-Item -ItemType Directory -Path (Split-Path $file) -Force | Out-Null
        $diagram=$repo.GetDiagramByID([int]$item.diagram)
        [void]$project.PutDiagramImageToFile($diagram.DiagramGUID,$file,1)
        if(-not (Test-Path -LiteralPath $file) -or (Get-Item -LiteralPath $file).Length -lt 100){throw "No se exportó: $($item.file)"}
        $done+=$item.file
        if($done.Count%25 -eq 0){Write-Output "Exportados $($done.Count) diagramas"}
    }
    $done|ConvertTo-Json|Set-Content -LiteralPath (Join-Path $PSScriptRoot ('exported-'+$Codes+'.json')) -Encoding utf8
    Write-Output "Modelo abierto correctamente; exportados $($done.Count) diagramas nativos de Enterprise Architect"
}finally{
    $repo.CloseFile()
    foreach($reference in @($diagram,$project)){
        if($null -ne $reference -and [Runtime.InteropServices.Marshal]::IsComObject($reference)){[void][Runtime.InteropServices.Marshal]::FinalReleaseComObject($reference)}
    }
    $repo.Exit()
    foreach($reference in @($repo,$app)){
        if([Runtime.InteropServices.Marshal]::IsComObject($reference)){[void][Runtime.InteropServices.Marshal]::FinalReleaseComObject($reference)}
    }
    [GC]::Collect();[GC]::WaitForPendingFinalizers()
}
