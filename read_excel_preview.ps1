$excel = New-Object -ComObject Excel.Application
$excel.Visible = $false
$path = 'C:\Users\Administrator\.openclaw\workspace\ʩ����~1.XLS'
$wb = $excel.Workbooks.Open($path)
$ws = $wb.Worksheets.Item(1)
$used = $ws.UsedRange
$rows = [Math]::Min($used.Rows.Count, 10)
$cols = $used.Columns.Count
for ($r=1; $r -le $rows; $r++) {
  $vals = @()
  for ($c=1; $c -le $cols; $c++) {
    $vals += $used.Item($r,$c).Text
  }
  Write-Output ($vals -join ' | ')
}
$wb.Close($false)
$excel.Quit()
