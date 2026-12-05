$ErrorActionPreference='Stop'
$projectRoot=Split-Path -Parent $PSScriptRoot
$spec=Get-Content -LiteralPath (Join-Path $projectRoot 'runtime\pitch-v2-spec.json') -Raw | ConvertFrom-Json
if (Test-Path -LiteralPath $spec.output) { throw 'Refusing to overwrite the existing final deck.' }
$existingPowerPoint=@(Get-Process POWERPNT -ErrorAction SilentlyContinue).Count -gt 0
$ppt=$null
$deck=$null
try {
    $ppt=New-Object -ComObject PowerPoint.Application
    $deck=$ppt.Presentations.Open($spec.source,0,-1,0)
    if ($deck.Slides.Count -ne 8) { throw 'Expected the existing official eight-slide deck.' }
    $changes=@()
    for ($s=1; $s -le 8; $s++) {
        $slide=$deck.Slides.Item($s)
        foreach ($shape in @($slide.Shapes)) {
            if ($shape.HasTextFrame -eq -1 -and $shape.TextFrame.HasText -eq -1) {
                $text=$shape.TextFrame.TextRange.Text.Replace("`r","`n")
                foreach ($replacement in $spec.replacements[$s-1]) {
                    if ($text -eq $replacement.old -and $text -ne $replacement.text) {
                        $shape.TextFrame.TextRange.Text=$replacement.text.Replace("`n","`r")
                        $changes+=@{slide=$s;shape=$shape.Name}
                        break
                    }
                }
            }
        }
        foreach ($shape in @($slide.NotesPage.Shapes)) {
            if ($shape.Type -eq 14 -and $shape.PlaceholderFormat.Type -eq 2) {
                $shape.TextFrame.TextRange.Text=$spec.notes[$s-1]
            }
        }
    }
    $reference=@($deck.Slides.Item(7).Shapes | Where-Object {$_.HasTable -eq -1})[0]
    for ($r=1; $r -le $spec.table.Count; $r++) {
        for ($c=1; $c -le $spec.table[$r-1].Count; $c++) {
            $reference.Table.Cell($r,$c).Shape.TextFrame.TextRange.Text=[string]$spec.table[$r-1][$c-1]
        }
    }
    $last=$deck.Slides.Item(8)
    $oldPicture=@($last.Shapes | Where-Object {$_.Type -eq 13 -and $_.Top -gt 140 -and $_.Left -lt 390 -and $_.Width -gt 200})
    if ($oldPicture.Count -ne 1) { throw 'The actual screenshot slot was not uniquely identified.' }
    $oldPicture[0].Delete()
    # The 1440x900 screenshot fits the original 480x270 CSS-pixel frame at96DPI.
    $picture=$last.Shapes.AddPicture($spec.screenshot,0,-1,43.5,158.25,324,202.5)
    $picture.AlternativeText='Actual matched sandbox comparison with scoped internal work preserved and external mock delivery denied.'
    $deck.SaveAs($spec.output,24)
    @{method='Native PowerPoint after bundled renderer Skia mismatch';changes=$changes;slides=8;source=$spec.source;output=$spec.output} | ConvertTo-Json -Depth 8 | Set-Content -LiteralPath (Join-Path $spec.build 'native-edit.json') -Encoding utf8
    Write-Output $spec.output
} finally {
    if ($deck) { $deck.Close() }
    if ($ppt -and -not $existingPowerPoint) { $ppt.Quit() }
    if ($ppt) { [void][System.Runtime.InteropServices.Marshal]::FinalReleaseComObject($ppt) }
}
