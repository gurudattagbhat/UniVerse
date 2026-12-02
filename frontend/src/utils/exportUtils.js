import * as XLSX from 'xlsx';

/**
 * Export a Recharts SVG inside a container element as a crisp 2x PNG image.
 */
export function exportChartAsPng(containerEl, filename = 'universe-chart') {
  if (!containerEl) return;
  const svg = containerEl.querySelector('.recharts-wrapper svg') || containerEl.querySelector('svg');
  if (!svg) return;

  const rect = svg.getBoundingClientRect();
  const width = Math.max(rect.width || 640, 320);
  const height = Math.max(rect.height || 360, 220);
  const scale = 2;

  const cloned = svg.cloneNode(true);
  cloned.setAttribute('xmlns', 'http://www.w3.org/2000/svg');
  cloned.setAttribute('width', String(width));
  cloned.setAttribute('height', String(height));

  // Ensure dark background rect behind chart
  const bg = document.createElementNS('http://www.w3.org/2000/svg', 'rect');
  bg.setAttribute('x', '0');
  bg.setAttribute('y', '0');
  bg.setAttribute('width', String(width));
  bg.setAttribute('height', String(height));
  bg.setAttribute('fill', '#0E131B');
  cloned.insertBefore(bg, cloned.firstChild);

  const serializer = new XMLSerializer();
  const svgStr = serializer.serializeToString(cloned);
  const svgBlob = new Blob([svgStr], { type: 'image/svg+xml;charset=utf-8' });
  const url = URL.createObjectURL(svgBlob);

  const img = new Image();
  img.onload = () => {
    const canvas = document.createElement('canvas');
    canvas.width = width * scale;
    canvas.height = height * scale;
    const ctx = canvas.getContext('2d');
    ctx.scale(scale, scale);
    ctx.fillStyle = '#0E131B';
    ctx.fillRect(0, 0, width, height);
    ctx.drawImage(img, 0, 0, width, height);
    URL.revokeObjectURL(url);

    canvas.toBlob((pngBlob) => {
      if (!pngBlob) return;
      const dlUrl = URL.createObjectURL(pngBlob);
      const a = document.createElement('a');
      a.href = dlUrl;
      a.download = `${filename}.png`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(dlUrl);
    }, 'image/png');
  };
  img.src = url;
}

/**
 * Export tabular data (columns + rows) as a native .xlsx Excel file.
 */
export function exportTableAsExcel(columns, rows, filename = 'universe-data', sheetName = 'UniVerse Data') {
  if (!rows || rows.length === 0) return;

  const formattedRows = rows.map((r) => {
    const obj = {};
    columns.forEach((col) => {
      const header = col.replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase());
      obj[header] = r[col] ?? '';
    });
    return obj;
  });

  const worksheet = XLSX.utils.json_to_sheet(formattedRows);
  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, worksheet, sheetName.slice(0, 31));
  XLSX.writeFile(workbook, `${filename}.xlsx`);
}
