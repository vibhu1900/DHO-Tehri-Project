import html2pdf from "html2pdf.js";

const PDF_MARGIN_MM = 8;
const CSS_PIXELS_PER_INCH = 96;
const A4_LANDSCAPE_WIDTH_MM = 297;
const A4_LANDSCAPE_HEIGHT_MM = 210;

const getColumnWidths = (headers) => {
  const widthByHeader = {
    "क्र.सं.": 5,
    प्रशिक्षण: 14,
    "प्रशिक्षण का विषय": 14,
    माह: 8,
    "केंद्र का नाम": 12,
    "मोबाइल नंबर": 11,
    "आधार नंबर": 11,
    "किसान का नाम": 14,
    पता: 25,
  };
  const weights = headers.map((header) => widthByHeader[header] || 12);
  const totalWeight = weights.reduce((total, weight) => total + weight, 0);

  return weights.map((weight) => (weight / totalWeight) * 100);
};

const estimateRowHeight = (row, headers, columnWidths, reportWidthPx) => {
  const lineCount = headers.reduce((maximum, header, index) => {
    const columnWidth = (reportWidthPx * columnWidths[index]) / 100;
    const charactersPerLine = Math.max(1, Math.floor(columnWidth / 8));
    const value = String(row[header] ?? "");
    const lines = Math.max(1, Math.ceil(Array.from(value).length / charactersPerLine));
    return Math.max(maximum, lines);
  }, 1);

  return lineCount * 15 + 10;
};

const paginateRows = (rows, headers, columnWidths, reportWidthPx, reportHeightPx) => {
  const pages = [];
  let pageRows = [];
  let usedHeight = 0;
  const pageCapacity = reportHeightPx - 125;

  rows.forEach((row) => {
    const estimatedHeight = estimateRowHeight(
      row,
      headers,
      columnWidths,
      reportWidthPx,
    );
    if (pageRows.length && usedHeight + estimatedHeight > pageCapacity) {
      pages.push(pageRows);
      pageRows = [];
      usedHeight = 0;
    }
    pageRows.push(row);
    usedHeight += estimatedHeight;
  });

  if (pageRows.length) pages.push(pageRows);
  return pages;
};

const createHeading = (includeDate) => {
  const heading = document.createElement("div");
  heading.style.cssText =
    "padding-bottom:8px;color:#222;font-family:Arial,sans-serif;";

  const title = document.createElement("h2");
  title.textContent = "प्रशिक्षण पंजीकरण सूची";
  title.style.cssText =
    "text-align:center;margin:0 0 4px;font-size:20px;line-height:1.35;font-weight:600;";
  heading.appendChild(title);

  if (includeDate) {
    const generatedAt = document.createElement("p");
    generatedAt.textContent = `रिपोर्ट दिनांक: ${new Date().toLocaleDateString("hi-IN")}`;
    generatedAt.style.cssText =
      "text-align:right;margin:0;font-size:11px;line-height:1.4;";
    heading.appendChild(generatedAt);
  }

  return heading;
};

const createTable = (headers, rows, columnWidths) => {
  const table = document.createElement("table");
  table.style.cssText =
    "width:100%;border-collapse:collapse;table-layout:fixed;font-family:Arial,sans-serif;font-size:10px;line-height:1.3;color:#222;";

  const columnGroup = document.createElement("colgroup");
  columnWidths.forEach((width) => {
    const column = document.createElement("col");
    column.style.width = `${width}%`;
    columnGroup.appendChild(column);
  });
  table.appendChild(columnGroup);

  const tableHead = document.createElement("thead");
  tableHead.style.display = "table-header-group";
  const headerRow = document.createElement("tr");
  headers.forEach((text) => {
    const cell = document.createElement("th");
    cell.textContent = text;
    cell.style.cssText =
      "border:1px solid #8793a0;padding:5px 4px;background:#e8eef5;color:#111;text-align:center;vertical-align:middle;font-weight:600;white-space:normal;overflow-wrap:anywhere;word-break:break-word;";
    headerRow.appendChild(cell);
  });
  tableHead.appendChild(headerRow);
  table.appendChild(tableHead);

  const tableBody = document.createElement("tbody");
  rows.forEach((row) => {
    const tableRow = document.createElement("tr");
    tableRow.className = "training-pdf-row";
    headers.forEach((header, index) => {
      const cell = document.createElement("td");
      cell.textContent = String(row[header] ?? "");
      cell.style.cssText =
        `border:1px solid #aeb5bd;padding:4px;vertical-align:top;white-space:normal;overflow-wrap:anywhere;word-break:break-word;${index === 0 ? "text-align:center;" : ""}`;
      tableRow.appendChild(cell);
    });
    tableBody.appendChild(tableRow);
  });
  table.appendChild(tableBody);

  return table;
};

export const downloadTrainingRegistrationPdf = async (rows) => {
  if (!rows.length) return;

  const headers = Object.keys(rows[0]);
  const columnWidths = getColumnWidths(headers);
  const reportWidthPx =
    ((A4_LANDSCAPE_WIDTH_MM - PDF_MARGIN_MM * 2) * CSS_PIXELS_PER_INCH) /
    25.4;
  const reportHeightPx =
    ((A4_LANDSCAPE_HEIGHT_MM - PDF_MARGIN_MM * 2) * CSS_PIXELS_PER_INCH) /
    25.4;
  const pages = paginateRows(
    rows,
    headers,
    columnWidths,
    reportWidthPx,
    reportHeightPx,
  );
  const wrapper = document.createElement("div");
  wrapper.style.cssText =
    `width:${reportWidthPx}px;box-sizing:border-box;background:#fff;color:#222;`;

  pages.forEach((pageRows, index) => {
    const page = document.createElement("section");
    page.style.cssText = `width:${reportWidthPx}px;box-sizing:border-box;${index < pages.length - 1 ? "break-after:page;page-break-after:always;" : ""}`;
    page.appendChild(createHeading(index === 0));
    page.appendChild(createTable(headers, pageRows, columnWidths));
    wrapper.appendChild(page);
  });
  document.body.appendChild(wrapper);

  try {
    await html2pdf()
      .set({
        margin: PDF_MARGIN_MM,
        filename: `Training_Registrations_${new Date().toISOString().slice(0, 10)}.pdf`,
        image: { type: "jpeg", quality: 0.98 },
        html2canvas: { scale: 2, useCORS: true, backgroundColor: "#fff" },
        jsPDF: { unit: "mm", format: "a4", orientation: "landscape" },
        pagebreak: { mode: ["css", "legacy"] },
      })
      .from(wrapper)
      .save();
  } finally {
    if (document.body.contains(wrapper)) document.body.removeChild(wrapper);
  }
};
