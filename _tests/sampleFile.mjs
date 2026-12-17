// Generate a small text-only statement in memory for the public PDF.js demo.
export function sampleFile(bank) {
  const bca = bank === 'BCA'
  let balance = bca ? 100000 : 200000
  const rows = bca
    ? [
        [1, 'GAJI UJI', 3000000],
        [2, 'TRSF JAGO UJI', -500000],
        [3, 'KOPI, UJI', -25000],
        [4, 'PLN UJI', -100000],
      ]
    : [
        [2, 'TRANSFER BCA', 500000],
        [3, 'BONUS UJI', 25000],
        [5, 'KERETA UJI', -75000],
        [6, 'WARUNG UJI', -50000],
      ]
  const amount = (n) => Math.abs(n).toLocaleString(bca ? 'en-US' : 'id-ID', { minimumFractionDigits: 2 })
  let stream = ''
  function cell(x, y, text) {
    stream += 'BT /F1 10 Tf ' + x + ' ' + y + ' Td (' + text + ') Tj ET\n'
  }
  cell(20, 790, (bca ? 'BCA TAHAPAN' : 'JAGO') + ' - DATA SINTETIS')
  cell(20, 765, 'PERIODE MEI 2026')
  cell(320, 730, 'SALDO AWAL')
  cell(510, 730, amount(balance))
  rows.forEach(([day, name, value], i) => {
    const y = 690 - i * 30
    balance += value
    cell(16, y, bca ? '0' + day + '/05' : day + ' Mei 2026')
    cell(90, y, name)
    cell(
      382,
      y,
      bca ? amount(value) + (value < 0 ? ' DB' : '') : (value < 0 ? '-' : '+') + amount(value),
    )
    cell(510, y, amount(balance))
  })
  cell(320, 540, 'SALDO AKHIR')
  cell(510, 540, amount(balance))
  // All content is ASCII so character offsets equal PDF byte offsets.
  const objects = [
    '<< /Type /Catalog /Pages 2 0 R >>',
    '<< /Type /Pages /Kids [4 0 R] /Count 1 >>',
    '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>',
    '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 610 820] /Resources << /Font << /F1 3 0 R >> >> /Contents 5 0 R >>',
    '<< /Length ' + stream.length + ' >>\nstream\n' + stream + 'endstream',
  ]
  let pdf = '%PDF-1.4\n'
  let xref = 'xref\n0 6\n0000000000 65535 f \n'
  objects.forEach((obj, i) => {
    xref += String(pdf.length).padStart(10, '0') + ' 00000 n \n'
    pdf += i + 1 + ' 0 obj\n' + obj + '\nendobj\n'
  })
  pdf += xref + 'trailer\n<< /Root 1 0 R /Size 6 >>\nstartxref\n' + pdf.length + '\n%%EOF\n'
  return new File([pdf], bank + '.pdf', { type: 'application/pdf' })
}
