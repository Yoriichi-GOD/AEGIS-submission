$ErrorActionPreference='Stop'
$root=Split-Path -Parent $PSScriptRoot
$spec=Get-Content -LiteralPath (Join-Path $root 'runtime\pitch-plan\spec.json') -Raw | ConvertFrom-Json
if(Test-Path -LiteralPath $spec.output){throw 'Preserve the existing draft; choose a new output in spec.json.'}
if(-not(Test-Path -LiteralPath $spec.screenshot)){throw 'Actual verified application screenshot is required.'}
$wasOpen=@(Get-Process POWERPNT -ErrorAction SilentlyContinue).Count -gt 0
$ppt=New-Object -ComObject PowerPoint.Application
$deck=$null
try{
 $deck=$ppt.Presentations.Open($spec.source,0,-1,0)
 if($deck.Slides.Count -ne 8){throw 'Preserve the eight-slide official structure.'}
 $changes=@()
 for($i=1;$i -le 8;$i++){
  $slide=$deck.Slides.Item($i)
  foreach($replacement in $spec.replacements[$i-1]){
   $matches=@($slide.Shapes | Where-Object {$_.HasTextFrame -eq -1 -and $_.TextFrame.HasText -eq -1 -and $_.TextFrame.TextRange.Text -eq $replacement.old})
   if($matches.Count -ne 1){throw "Replacement not unique on slide $i"}
   $matches[0].TextFrame.TextRange.Text=$replacement.text
   $changes+=@{slide=$i;shape=$matches[0].Name;newText=$replacement.text}
  }
  foreach($shape in @($slide.NotesPage.Shapes)){if($shape.Type -eq 14 -and $shape.PlaceholderFormat.Type -eq 2){$shape.TextFrame.TextRange.Text=$spec.notes[$i-1]}}
  if($i -eq 6){foreach($name in @('Google Shape;242;p22','Google Shape;254;p22','Google Shape;260;p22')){$slide.Shapes.Item($name).Height=28}}
 }
 $table=@($deck.Slides.Item(7).Shapes | Where-Object {$_.HasTable -eq -1})[0]
 for($r=1;$r -le $spec.table.Count;$r++){for($c=1;$c -le $spec.table[$r-1].Count;$c++){$table.Table.Cell($r,$c).Shape.TextFrame.TextRange.Text=[string]$spec.table[$r-1][$c-1]}}
 $last=$deck.Slides.Item(8);$pictures=@($last.Shapes | Where-Object {$_.Type -eq 13 -and $_.Top -gt 140 -and $_.Left -lt 390 -and $_.Width -gt 200})
 if($pictures.Count -ne 1){throw 'Actual screenshot slot was not uniquely identified.'}
 $pictures[0].Delete();$picture=$last.Shapes.AddPicture($spec.screenshot,0,-1,43.5,158.25,324,202.5)
 $picture.AlternativeText='Actual local-model run: committed tool effects, receipt and chain verification. All tools are fictional.'
 $deck.SaveAs($spec.output,24)
 @{source=$spec.source;output=$spec.output;changes=$changes;slides=8;method='Native PowerPoint preserving the existing official template and editable chart/table.'} | ConvertTo-Json -Depth 8 | Set-Content -LiteralPath (Join-Path $root 'evidence\plan-execution\presentation\native-edits.json') -Encoding utf8
}finally{if($deck){$deck.Close()};if(-not $wasOpen){$ppt.Quit()};[void][System.Runtime.InteropServices.Marshal]::FinalReleaseComObject($ppt)}
