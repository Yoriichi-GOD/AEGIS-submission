$ErrorActionPreference='Stop'
$projectRoot=Split-Path -Parent $PSScriptRoot
$spec=Get-Content -LiteralPath (Join-Path $projectRoot 'runtime\pitch-v2-spec.json') -Raw | ConvertFrom-Json
$candidate=Join-Path $spec.build 'candidate.pptx'
$existingPowerPoint=@(Get-Process POWERPNT -ErrorAction SilentlyContinue).Count -gt 0
$ppt=$null
$deck=$null
try {
    $ppt=New-Object -ComObject PowerPoint.Application
    $deck=$ppt.Presentations.Open($candidate,-1,0,0)
    $slides=@()
    for ($s=1; $s -le $deck.Slides.Count; $s++) {
        $slide=$deck.Slides.Item($s)
        $slide.Export((Join-Path $spec.build "slide-$s.png"),'PNG',1440,810)
        $texts=@()
        foreach ($shape in @($slide.Shapes)) {
            if ($shape.HasTextFrame -eq -1 -and $shape.TextFrame.HasText -eq -1) { $texts+=$shape.TextFrame.TextRange.Text }
        }
        $slides+=@{slide=$s;text=$texts;nativeCharts=@($slide.Shapes | Where-Object {$_.HasChart -eq -1}).Count;nativeTables=@($slide.Shapes | Where-Object {$_.HasTable -eq -1}).Count}
    }
    $all=($slides.text -join "`n")
    foreach ($name in @($spec.team.name)+@($spec.team.members)) { if (-not $all.Contains($name)) { throw "Team field missing: $name" } }
    if ($all.Contains('Team details pending')) { throw 'Pending team fields remain.' }
    if ($deck.Slides.Count -ne 8 -or $slides[6].nativeTables -lt 1 -or $slides[7].nativeCharts -lt 1) { throw 'Native template evidence structure changed.' }
    @{status='PASSED';method='Opened and exported all eight slides using installed Microsoft PowerPoint';slides=$slides;width=$deck.PageSetup.SlideWidth;height=$deck.PageSetup.SlideHeight} | ConvertTo-Json -Depth 8 | Set-Content -LiteralPath (Join-Path $spec.build 'powerpoint-readback.json') -Encoding utf8
    Write-Output 'All eight slides opened and rendered in Microsoft PowerPoint.'
} finally {
    if ($deck) { $deck.Close() }
    if ($ppt -and -not $existingPowerPoint) { $ppt.Quit() }
    if ($ppt) { [void][System.Runtime.InteropServices.Marshal]::FinalReleaseComObject($ppt) }
}
