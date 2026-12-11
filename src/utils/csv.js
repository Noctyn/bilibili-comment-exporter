// ==========================================
// 6. CSV Export Utility
// ==========================================
// 以 = + - @ 或制表符/回车开头的字段会被 Excel/WPS 当作公式执行，加前缀单引号阻断
const CSV_FORMULA_PREFIX = /^[=+\-@\t\r]/;

function escapeCSVField(field) {
    if (field === null || field === undefined) {
        return '""';
    }
    let str = field.toString();
    if (CSV_FORMULA_PREFIX.test(str)) {
        str = "'" + str;
    }
    str = str.replace(/"/g, '""'); // Double quotes escaping
    return `"${str}"`;
}

const CSV_HEADERS = ["bvid", "upname", "sex", "content", "pictures", "rpid", "oid", "mid", "parent", "fans_grade", "ctime", "like", "level", "location"];

/**
 * 分块构建 Blob：评论数上万时，先把所有行拼成一个超大字符串会造成 3-4 倍内存峰值，
 * 这里改成按 CSV_CHUNK_ROWS 分块，交给 Blob 自己管理（浏览器可落盘）。
 */
function buildCSVBlob(comments) {
    // UTF-8 BOM 解决 Excel/WPS 打开中文乱码
    const parts = ['\uFEFF' + CSV_HEADERS.join(',') + '\r\n'];
    let chunk = [];

    for (const cmt of comments) {
        const row = [
            cmt.bvid,
            cmt.upname,
            cmt.sex,
            cmt.content,
            cmt.pictures,
            cmt.rpid,
            cmt.oid,
            cmt.mid,
            cmt.parent,
            cmt.fans_grade,
            cmt.ctime,
            cmt.like,
            cmt.level,
            cmt.location
        ];
        chunk.push(row.map(escapeCSVField).join(','));
        if (chunk.length >= CSV_CHUNK_ROWS) {
            parts.push(chunk.join('\r\n') + '\r\n');
            chunk = [];
        }
    }
    if (chunk.length > 0) {
        parts.push(chunk.join('\r\n') + '\r\n');
    }

    return new Blob(parts, { type: 'text/csv;charset=utf-8;' });
}

function downloadCSV(comments, filename) {
    if (comments.length === 0) {
        toast('没有可导出的评论数据', 'error');
        return;
    }

    const blob = buildCSVBlob(comments);
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.setAttribute("href", url);
    link.setAttribute("download", filename);
    link.style.visibility = 'hidden';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    // Delay revokeObjectURL to ensure browser has time to trigger the download
    setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function sanitizeFilename(name) {
    return name.replace(/[\\/:*?"<>|]/g, "_");
}
