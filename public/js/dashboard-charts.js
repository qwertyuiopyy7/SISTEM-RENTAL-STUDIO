// Render grafik SVG interaktif tanpa dependensi eksternal untuk Dashboard Admin
document.addEventListener('DOMContentLoaded', () => {
  const root = document.getElementById('dashboardCharts');
  if (!root) return;

  let data;
  try {
    data = JSON.parse(root.dataset.charts || '{}');
  } catch (e) {
    return;
  }

  const formatRupiahShort = (val) => {
    const num = Number(val) || 0;
    if (num >= 1000000) return 'Rp ' + (num / 1000000).toFixed(1).replace('.0', '') + 'jt';
    if (num >= 1000) return 'Rp ' + Math.round(num / 1000) + 'rb';
    return 'Rp ' + num;
  };

  const formatRupiah = (val) => 'Rp ' + Number(val || 0).toLocaleString('id-ID');

  // 1. Grafik Batang Tren Booking & Pendapatan Harian
  function renderDailyChart(daily) {
    const container = document.getElementById('dailyChart');
    if (!container) return;
    if (!daily || daily.length === 0) {
      container.innerHTML = '<p class="text-muted">Belum ada data booking untuk ditampilkan.</p>';
      return;
    }

    const width = 680;
    const height = 240;
    const pad = { top: 24, right: 20, bottom: 44, left: 42 };
    const plotW = width - pad.left - pad.right;
    const plotH = height - pad.top - pad.bottom;

    const maxBookings = Math.max(1, ...daily.map((d) => d.bookings));
    const maxRevenue = Math.max(1, ...daily.map((d) => d.revenue));
    const stepX = plotW / daily.length;
    const barW = Math.min(34, Math.max(14, stepX * 0.45));

    let gridLines = '';
    for (let i = 0; i <= 4; i++) {
      const y = pad.top + (plotH * i) / 4;
      const labelVal = Math.round(maxBookings * (1 - i / 4));
      gridLines += `
        <line x1="${pad.left}" y1="${y}" x2="${width - pad.right}" y2="${y}" stroke="#2c3347" stroke-dasharray="3 3" />
        <text x="${pad.left - 8}" y="${y + 4}" text-anchor="end" fill="#94a3b8" font-size="11">${labelVal}</text>
      `;
    }

    let bars = '';
    let revPoints = [];
    daily.forEach((d, idx) => {
      const cx = pad.left + stepX * idx + stepX / 2;
      const barH = (d.bookings / maxBookings) * plotH;
      const barY = pad.top + plotH - barH;
      const shortDate = d.date.slice(5); // MM-DD

      const revY = pad.top + plotH - (d.revenue / maxRevenue) * plotH;
      revPoints.push(`${cx},${revY}`);

      bars += `
        <g class="chart-bar-group">
          <rect x="${cx - barW / 2}" y="${barY}" width="${barW}" height="${barH}" rx="4" fill="#f59e0b" opacity="0.88">
            <title>${d.date}: ${d.bookings} booking | Pendapatan: ${formatRupiah(d.revenue)}</title>
          </rect>
          <text x="${cx}" y="${barY - 6}" text-anchor="middle" fill="#f1f5f9" font-size="11" font-weight="600">${d.bookings}</text>
          <text x="${cx}" y="${height - 16}" text-anchor="middle" fill="#94a3b8" font-size="11">${shortDate}</text>
        </g>
      `;
    });

    const polyline = revPoints.length > 1
      ? `<polyline fill="none" stroke="#10b981" stroke-width="2.5" points="${revPoints.join(' ')}" />`
      : '';

    const dots = daily.map((d, idx) => {
      const cx = pad.left + stepX * idx + stepX / 2;
      const revY = pad.top + plotH - (d.revenue / maxRevenue) * plotH;
      return `
        <circle cx="${cx}" cy="${revY}" r="4" fill="#10b981" stroke="#181b24" stroke-width="1.5">
          <title>${d.date} Pendapatan Paid: ${formatRupiah(d.revenue)}</title>
        </circle>
      `;
    }).join('');

    container.innerHTML = `
      <div class="chart-legend-inline">
        <span><i class="legend-dot" style="background:#f59e0b"></i> Jumlah Booking</span>
        <span><i class="legend-dot" style="background:#10b981"></i> Tren Pendapatan Paid (maks ${formatRupiahShort(maxRevenue)})</span>
      </div>
      <svg viewBox="0 0 ${width} ${height}" class="svg-chart" role="img" aria-label="Grafik tren booking dan pendapatan harian">
        ${gridLines}
        ${bars}
        ${polyline}
        ${dots}
      </svg>
    `;
  }

  // 2. Grafik Donat Distribusi Status Booking
  function renderStatusChart(statuses) {
    const container = document.getElementById('statusChart');
    if (!container) return;

    const total = (statuses || []).reduce((sum, s) => sum + s.total, 0);
    if (total === 0) {
      container.innerHTML = '<p class="text-muted">Belum ada data status booking.</p>';
      return;
    }

    const colorMap = {
      pending: '#eab308',
      confirmed: '#10b981',
      completed: '#3b82f6',
      cancelled: '#ef4444'
    };

    const r = 64;
    const cx = 85;
    const cy = 85;
    const circumference = 2 * Math.PI * r;
    let offset = 0;

    const segments = statuses.map((s) => {
      const pct = s.total / total;
      const dash = pct * circumference;
      const seg = `
        <circle
          cx="${cx}" cy="${cy}" r="${r}"
          fill="transparent"
          stroke="${colorMap[s.status] || '#94a3b8'}"
          stroke-width="24"
          stroke-dasharray="${dash} ${circumference - dash}"
          stroke-dashoffset="${-offset}"
          transform="rotate(-90 ${cx} ${cy})"
        >
          <title>${s.status}: ${s.total} (${Math.round(pct * 100)}%)</title>
        </circle>
      `;
      offset += dash;
      return seg;
    }).join('');

    const legend = statuses.map((s) => {
      const pct = Math.round((s.total / total) * 100);
      return `
        <div class="donut-legend-item">
          <span class="donut-legend-label">
            <i class="legend-dot" style="background:${colorMap[s.status] || '#94a3b8'}"></i>
            ${s.status}
          </span>
          <strong>${s.total} <small class="text-muted">(${pct}%)</small></strong>
        </div>
      `;
    }).join('');

    container.innerHTML = `
      <div class="donut-layout">
        <svg viewBox="0 0 170 170" class="donut-svg" role="img" aria-label="Grafik distribusi status booking">
          ${segments}
          <text x="${cx}" y="${cy - 2}" text-anchor="middle" fill="#f1f5f9" font-size="20" font-weight="700">${total}</text>
          <text x="${cx}" y="${cy + 16}" text-anchor="middle" fill="#94a3b8" font-size="11">Booking</text>
        </svg>
        <div class="donut-legend">${legend}</div>
      </div>
    `;
  }

  // 3. Grafik Batang Horizontal Performa Studio
  function renderStudioChart(studios) {
    const container = document.getElementById('studioChart');
    if (!container) return;
    if (!studios || studios.length === 0) {
      container.innerHTML = '<p class="text-muted">Belum ada data studio.</p>';
      return;
    }

    const maxBookings = Math.max(1, ...studios.map((s) => s.bookings));
    container.innerHTML = `
      <div class="hbar-list">
        ${studios
          .map((s) => {
            const pct = Math.round((s.bookings / maxBookings) * 100);
            return `
              <div class="hbar-item">
                <div class="hbar-meta">
                  <strong>${s.name}</strong>
                  <span class="text-muted small">${s.bookings} booking &middot; ${formatRupiah(s.revenue)}</span>
                </div>
                <div class="hbar-track">
                  <div class="hbar-fill" style="width: ${pct}%"></div>
                </div>
              </div>
            `;
          })
          .join('')}
      </div>
    `;
  }

  renderDailyChart(data.daily);
  renderStatusChart(data.statuses);
  renderStudioChart(data.studios);
});
