let currentRoot = null;
let currentResidue = null;
let currentIterations = [];
let canvasState = { xMin: -5, xMax: 5, yMin: -10, yMax: 10, isDragging: false, lastX: 0, lastY: 0 };

// Fungsi untuk menerjemahkan teks rumus menjadi matematika
function evaluateExpression(expr, x) {
    let processed = expr.toLowerCase();
    processed = processed.replace(/\^/g, '**');
    processed = processed.replace(/sin/g, 'Math.sin');
    processed = processed.replace(/cos/g, 'Math.cos');
    processed = processed.replace(/tan/g, 'Math.tan');
    processed = processed.replace(/exp/g, 'Math.exp');
    processed = processed.replace(/log/g, 'Math.log');
    processed = processed.replace(/sqrt/g, 'Math.sqrt');
    processed = processed.replace(/abs/g, 'Math.abs');
    processed = processed.replace(/pi/g, 'Math.PI');
    processed = processed.replace(/e(?![xp])/g, 'Math.E');
    
    try {
        const func = new Function('x', `return ${processed}`);
        return func(x);
    } catch (error) { 
        console.error('Error evaluating:', error);
        return NaN; 
    }
}

// Menghitung interval angka untuk label sumbu grafik
function getNiceStep(range) {
    const roughStep = range / 8; 
    const magnitude = Math.pow(10, Math.floor(Math.log10(roughStep)));
    const residual = roughStep / magnitude;
    let niceStep;
    if (residual <= 1.5) niceStep = 1;
    else if (residual <= 3) niceStep = 2;
    else if (residual <= 7) niceStep = 5;
    else niceStep = 10;
    return niceStep * magnitude;
}

// perpindahan antar tab
document.querySelectorAll('.tab-btn').forEach(btn => {
    btn.addEventListener('click', () => {
        document.querySelectorAll('.tab-btn').forEach(b => b.classList.remove('active'));
        document.querySelectorAll('.tab-content').forEach(c => c.classList.remove('active'));
        btn.classList.add('active');
        document.getElementById('tab-' + btn.dataset.tab).classList.add('active');
        if(btn.dataset.tab === 'kalkulator') setTimeout(visualizeFunction, 50);
    });
});

// Zoom otomatis di grafik
function autoFitGraph() {
    if (currentIterations.length === 0) return;
    
    let allX = currentIterations.map(i => i.x);
    allX.push(currentIterations[currentIterations.length - 1].xNew);
    let allY = currentIterations.map(i => i.fx);
    
    let minX = Math.min(...allX);
    let maxX = Math.max(...allX);
    let minY = Math.min(...allY);
    let maxY = Math.max(...allY);
    
    let xRange = maxX - minX;
    let yRange = maxY - minY;
    if (xRange === 0) xRange = 2;
    if (yRange === 0) yRange = 2;
    
    canvasState.xMin = minX - xRange * 0.3;
    canvasState.xMax = maxX + xRange * 0.3;
    canvasState.yMin = minY - yRange * 0.3;
    canvasState.yMax = maxY + yRange * 0.3;
}

// Algoritma Newton-Raphson
function calculateNewton() {
    const funcStr = document.getElementById('function').value;
    const derivStr = document.getElementById('derivative').value;
    const x0 = parseFloat(document.getElementById('initial').value);
    const tolerance = parseFloat(document.getElementById('tolerance').value);
    const maxIter = parseInt(document.getElementById('maxIter').value);
    
    if (!funcStr || !derivStr || isNaN(x0) || isNaN(tolerance)) {
        alert('Mohon lengkapi semua parameter input!');
        return;
    }
    
    let x = x0;
    let iterations = [];
    let converged = false;
    let root = null;
    
    // Looping iterasi Newton-Raphson
    for (let i = 0; i < maxIter; i++) {
        const fx = evaluateExpression(funcStr, x);
        const dfx = evaluateExpression(derivStr, x);
        
        // Cek apakah turunan nol / gagal
        if (Math.abs(dfx) < 1e-10) {
            updateStatus('error', 'Gagal (f\'(x) ≈ 0)');
            return;
        }
        
        // Rumus Newton-Raphson: x_new = x - f(x)/f'(x)
        const xNew = x - fx / dfx;
        const errorAbs = Math.abs(xNew - x);
        const errorRel = xNew !== 0 ? Math.abs((xNew - x) / xNew) : errorAbs;
        const fNew = evaluateExpression(funcStr, xNew);
        
        // Simpan data iterasi
        iterations.push({ 
            iter: i + 1, 
            x: x, 
            fx: fx, 
            dfx: dfx, 
            xNew: xNew, 
            errorAbs: errorAbs, 
            errorRel: errorRel 
        });
        
        // Cek konvergensi berdasarkan error absolut
        if (errorAbs < tolerance) {
            converged = true;
            root = xNew;
            break;
        }
        
        x = xNew;
    }
    
    if (!converged) root = x;
    
    currentRoot = root;
    currentResidue = evaluateExpression(funcStr, root);
    currentIterations = iterations;
    
    updateStats(root, currentResidue, iterations.length, converged);
    displayTable(iterations, converged);
    autoFitGraph();
    visualizeFunction();
}

// Update dashboard dengan hasil perhitungan
function updateStats(root, residue, iterations, converged) {
    document.getElementById('rootValue').textContent = root.toFixed(6);
    document.getElementById('residueValue').textContent = residue.toExponential(3);
    document.getElementById('iterValue').textContent = iterations;
    
    const statusEl = document.getElementById('statusValue');
    if (converged) { 
        statusEl.textContent = '✅ Konvergen'; 
        statusEl.style.color = 'var(--accent-green)'; 
    } else { 
        statusEl.textContent = '⚠️ Tidak Konvergen'; 
        statusEl.style.color = 'var(--accent-red)'; 
    }
}

function updateStatus(type, message) {
    const statusEl = document.getElementById('statusValue');
    statusEl.textContent = message;
    statusEl.style.color = type === 'error' ? 'var(--accent-red)' : 'var(--text-muted)';
}

// Membuat tabel HTML dari data iterasi
function displayTable(iterations, converged) {
    const container = document.getElementById('tableContainer');
    
    // Buat struktur tabel 
    let html = `
        <table class="iteration-table">
            <thead>
                <tr>
                    <th>Iterasi (r)</th>
                    <th>x<sub>r</sub></th>
                    <th>f(x<sub>r</sub>)</th>
                    <th>f'(x<sub>r</sub>)</th>
                    <th>x<sub>r+1</sub></th>
                    <th>Error Abs</th>
                    <th>Error Rel (%)</th>
                </tr>
            </thead>
            <tbody>
    `;
    
    // Loop untuk mengisi data setiap iterasi ke dalam baris tabel
    iterations.forEach((iter, index) => {
        const isLast = index === iterations.length - 1;
        const rowStyle = (isLast && converged) ? 'style="background: rgba(16, 185, 129, 0.1);"' : '';
        
        // Konversi error relatif ke persen untuk tampilan
        const errorRelPercent = (iter.errorRel * 100).toFixed(4);
        
        html += `
            <tr ${rowStyle}>
                <td>${iter.iter}</td>
                <td>${iter.x.toFixed(6)}</td>
                <td>${iter.fx.toExponential(3)}</td>
                <td>${iter.dfx.toFixed(4)}</td>
                <td>${iter.xNew.toFixed(6)}</td>
                <td>${iter.errorAbs.toExponential(3)}</td>
                <td>${errorRelPercent}%</td>
            </tr>
        `;
    });
    
    html += '</tbody></table>';
    container.innerHTML = html;
}

// Menggambar grafik fungsi dan visualisasi iterasi di canvas
function visualizeFunction() {
    const canvas = document.getElementById('functionCanvas');
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    const funcStr = document.getElementById('function').value;
    const derivStr = document.getElementById('derivative').value;
    
    canvas.width = canvas.offsetWidth;
    canvas.height = 380;
    
    const width = canvas.width;
    const height = canvas.height;
    const padding = 50; 
    
    const { xMin, xMax, yMin, yMax } = canvasState;
    
    ctx.clearRect(0, 0, width, height);
    
    const mapX = x => padding + (x - xMin) / (xMax - xMin) * (width - 2 * padding);
    const mapY = y => height - padding - (y - yMin) / (yMax - yMin) * (height - 2 * padding);

    // Gambar grid
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.08)';
    ctx.lineWidth = 1;
    const xStep = getNiceStep(xMax - xMin);
    const yStep = getNiceStep(yMax - yMin);
    
    let startX = Math.ceil(xMin / xStep) * xStep;
    for (let x = startX; x <= xMax; x += xStep) {
        ctx.beginPath(); ctx.moveTo(mapX(x), padding); ctx.lineTo(mapX(x), height - padding); ctx.stroke();
    }
    let startY = Math.ceil(yMin / yStep) * yStep;
    for (let y = startY; y <= yMax; y += yStep) {
        ctx.beginPath(); ctx.moveTo(padding, mapY(y)); ctx.lineTo(width - padding, mapY(y)); ctx.stroke();
    }
    
    // Gambar sumbu X dan Y
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.4)';
    ctx.lineWidth = 2;
    if (yMin <= 0 && yMax >= 0) { ctx.beginPath(); ctx.moveTo(padding, mapY(0)); ctx.lineTo(width - padding, mapY(0)); ctx.stroke(); }
    if (xMin <= 0 && xMax >= 0) { ctx.beginPath(); ctx.moveTo(mapX(0), padding); ctx.lineTo(mapX(0), height - padding); ctx.stroke(); }

    // Gambar label angka di sumbu
    ctx.fillStyle = '#94A3B8';
    ctx.font = '11px JetBrains Mono';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';
    for (let x = startX; x <= xMax; x += xStep) {
        const px = mapX(x);
        ctx.beginPath(); ctx.moveTo(px, height - padding); ctx.lineTo(px, height - padding + 5); ctx.stroke();
        ctx.fillText(parseFloat(x.toPrecision(6)).toString(), px, height - padding + 8);
    }
    ctx.textAlign = 'right';
    ctx.textBaseline = 'middle';
    for (let y = startY; y <= yMax; y += yStep) {
        const py = mapY(y);
        ctx.beginPath(); ctx.moveTo(padding - 5, py); ctx.lineTo(padding, py); ctx.stroke();
        ctx.fillText(parseFloat(y.toPrecision(6)).toString(), padding - 8, py);
    }

    // Gambar kurva fungsi
    if (funcStr) {
        ctx.strokeStyle = '#06B6D4';
        ctx.lineWidth = 3;
        ctx.shadowColor = '#06B6D4';
        ctx.shadowBlur = 12;
        ctx.beginPath();
        let firstPoint = true;
        
        for (let px = padding; px <= width - padding; px++) {
            const x = xMin + (xMax - xMin) * (px - padding) / (width - 2 * padding);
            const y = evaluateExpression(funcStr, x);
            
            if (isFinite(y) && Math.abs(y) < 1000) {
                const py = mapY(y);
                if (firstPoint) { ctx.moveTo(px, py); firstPoint = false; }
                else { ctx.lineTo(px, py); }
            } else { firstPoint = true; }
        }
        ctx.stroke();
        ctx.shadowBlur = 0;
    }

    // Gambar garis singgung dan titik iterasi
    if (currentIterations.length > 0 && funcStr && derivStr) {
        ctx.setLineDash([6, 4]);
        ctx.strokeStyle = 'rgba(139, 92, 246, 0.8)';
        ctx.lineWidth = 2;
        
        currentIterations.forEach((iter, idx) => {
            const px_start = mapX(iter.x);
            const py_start = mapY(iter.fx);
            const px_end = mapX(iter.xNew);
            const py_end = mapY(0);
            
            ctx.beginPath();
            ctx.moveTo(px_start, py_start);
            ctx.lineTo(px_end, py_end);
            ctx.stroke();
            
            ctx.setLineDash([]);
            ctx.fillStyle = '#8B5CF6';
            ctx.beginPath(); ctx.arc(px_start, py_start, 5, 0, 2 * Math.PI); ctx.fill();
            
            ctx.fillStyle = '#F8FAFC';
            ctx.font = 'bold 10px JetBrains Mono';
            ctx.textAlign = 'center';
            ctx.fillText(`x${idx}`, px_start, py_start - 12);
            
            ctx.setLineDash([6, 4]);
        });
        ctx.setLineDash([]);
    }
    
    // Tandai titik akar akhir
    if (currentRoot !== null && currentRoot >= xMin && currentRoot <= xMax) {
        const rootX = mapX(currentRoot);
        const rootY = mapY(0);
        
        ctx.fillStyle = '#10B981';
        ctx.shadowColor = '#10B981';
        ctx.shadowBlur = 15;
        ctx.beginPath(); ctx.arc(rootX, rootY, 8, 0, 2 * Math.PI); ctx.fill();
        ctx.shadowBlur = 0;
        
        ctx.fillStyle = '#F8FAFC';
        ctx.font = 'bold 12px JetBrains Mono';
        ctx.textAlign = 'left';
        ctx.fillText('Akar ≈ ' + currentRoot.toFixed(4), rootX + 12, rootY - 12);
    }
}

// Handler untuk interaksi drag dan zoom pada grafik
const canvas = document.getElementById('functionCanvas');
canvas.addEventListener('mousedown', e => { 
    canvasState.isDragging = true; 
    canvasState.lastX = e.clientX; 
    canvasState.lastY = e.clientY; 
});

window.addEventListener('mouseup', () => { 
    canvasState.isDragging = false; 
});

canvas.addEventListener('mousemove', e => {
    if (!canvasState.isDragging) return;
    const dx = e.clientX - canvasState.lastX;
    const dy = e.clientY - canvasState.lastY;
    const xRange = canvasState.xMax - canvasState.xMin;
    const yRange = canvasState.yMax - canvasState.yMin;
    canvasState.xMin -= dx / canvas.width * xRange;
    canvasState.xMax -= dx / canvas.width * xRange;
    canvasState.yMin += dy / canvas.height * yRange;
    canvasState.yMax += dy / canvas.height * yRange;
    canvasState.lastX = e.clientX;
    canvasState.lastY = e.clientY;
    visualizeFunction();
});

canvas.addEventListener('wheel', e => {
    e.preventDefault();
    const zoomFactor = e.deltaY > 0 ? 1.1 : 0.9;
    const xCenter = (canvasState.xMin + canvasState.xMax) / 2;
    const yCenter = (canvasState.yMin + canvasState.yMax) / 2;
    const xRange = (canvasState.xMax - canvasState.xMin) * zoomFactor;
    const yRange = (canvasState.yMax - canvasState.yMin) * zoomFactor;
    canvasState.xMin = xCenter - xRange / 2; 
    canvasState.xMax = xCenter + xRange / 2;
    canvasState.yMin = yCenter - yRange / 2; 
    canvasState.yMax = yCenter + yRange / 2;
    visualizeFunction();
}, { passive: false });

function resetZoom() { 
    canvasState = { xMin: -5, xMax: 5, yMin: -10, yMax: 10, isDragging: false, lastX: 0, lastY: 0 }; 
    visualizeFunction(); 
}

// Reset semua input dan hasil ke kondisi awal
function resetForm() {
    document.getElementById('function').value = '';
    document.getElementById('derivative').value = '';
    document.getElementById('initial').value = '';
    document.getElementById('tolerance').value = '';
    document.getElementById('maxIter').value = '20';
    document.getElementById('rootValue').textContent = '-';
    document.getElementById('residueValue').textContent = '-';
    document.getElementById('iterValue').textContent = '0';
    const statusEl = document.getElementById('statusValue');
    statusEl.textContent = 'Menunggu Input'; 
    statusEl.style.color = 'var(--text-muted)';
    document.getElementById('tableContainer').innerHTML = `<div class="empty-state"><div class="empty-icon">📉</div><p>Belum ada komputasi. Masukkan parameter di samping lalu klik <strong>Mulai Komputasi</strong>.</p></div>`;
    currentRoot = null;
    currentIterations = [];
    resetZoom();
}

document.addEventListener('DOMContentLoaded', () => { 
    setTimeout(visualizeFunction, 100); 
});