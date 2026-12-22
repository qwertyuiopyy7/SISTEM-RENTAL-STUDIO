// Script interaktif form booking: kalkulasi estimasi biaya & cek slot terpakai via API
document.addEventListener('DOMContentLoaded', () => {
  const studioSelect = document.getElementById('studio_id');
  const dateInput = document.getElementById('booking_date');
  const durationSelect = document.getElementById('duration_hours');
  const startTimeSelect = document.getElementById('start_time');
  const qtyInputs = document.querySelectorAll('.eq-qty');

  const studioSubtotalEl = document.getElementById('studioSubtotal');
  const equipmentSubtotalEl = document.getElementById('equipmentSubtotal');
  const totalEstimateEl = document.getElementById('totalEstimate');
  const availabilityListEl = document.getElementById('availabilityList');
  const studioFacilitiesListEl = document.getElementById('studioFacilitiesList');

  function formatRupiah(angka) {
    return 'Rp ' + Number(angka || 0).toLocaleString('id-ID');
  }

  function updateFacilities() {
    if (!studioSelect || !studioFacilitiesListEl) return;
    const selectedOption = studioSelect.options[studioSelect.selectedIndex];
    const raw = (selectedOption?.dataset.facilities || '').trim();
    const items = raw
      .split(',')
      .map((item) => item.trim())
      .filter(Boolean);

    studioFacilitiesListEl.innerHTML = '';
    if (items.length === 0) {
      const li = document.createElement('li');
      li.className = 'facility-empty';
      li.textContent = 'Belum ada rincian alat bawaan ruangan.';
      studioFacilitiesListEl.appendChild(li);
      return;
    }

    items.forEach((item) => {
      const li = document.createElement('li');
      li.textContent = item;
      studioFacilitiesListEl.appendChild(li);
    });
  }

  function updateStartTimes() {
    if (!startTimeSelect || !durationSelect) return;
    const duration = Number(durationSelect.value || 1);
    const latestStart = 23 - duration;

    Array.from(startTimeSelect.options).forEach((option) => {
      option.disabled = Number(option.value.slice(0, 2)) > latestStart;
    });

    if (startTimeSelect.selectedOptions[0]?.disabled) {
      startTimeSelect.value = String(latestStart).padStart(2, '0') + ':00';
    }
  }

  function updateEstimate() {
    if (!studioSelect || !durationSelect) return;

    const selectedOption = studioSelect.options[studioSelect.selectedIndex];
    const pricePerHour = Number(selectedOption?.dataset.price || 0);
    const duration = Number(durationSelect.value || 1);
    const studioTotal = pricePerHour * duration;

    let eqTotal = 0;
    qtyInputs.forEach((input) => {
      const qty = Math.max(0, Number(input.value || 0));
      const price = Number(input.dataset.price || 0);
      eqTotal += qty * price;
    });

    studioSubtotalEl.textContent = formatRupiah(studioTotal);
    equipmentSubtotalEl.textContent = formatRupiah(eqTotal);
    totalEstimateEl.textContent = formatRupiah(studioTotal + eqTotal);
  }

  async function loadAvailability() {
    if (!studioSelect || !dateInput || !availabilityListEl) return;

    const studioId = studioSelect.value;
    const date = dateInput.value;
    if (!studioId || !date) {
      availabilityListEl.innerHTML = '<p class="text-muted">Pilih studio dan tanggal terlebih dahulu.</p>';
      return;
    }

    availabilityListEl.innerHTML = '<p class="text-muted">Memuat jadwal...</p>';

    try {
      const res = await fetch(`/api/availability?studio_id=${encodeURIComponent(studioId)}&date=${encodeURIComponent(date)}`);
      const data = await res.json();

      if (!res.ok) {
        availabilityListEl.innerHTML = `<p class="text-muted">${data.error || 'Gagal memuat jadwal.'}</p>`;
        return;
      }

      if (!data.booked_slots || data.booked_slots.length === 0) {
        availabilityListEl.innerHTML = '<p class="text-muted">Semua jam operasional (09:00 - 23:00) masih tersedia.</p>';
        return;
      }

      availabilityListEl.innerHTML = data.booked_slots
        .map(
          (slot) => `
          <div class="slot-item">
            <strong>${slot.start_time} - ${slot.end_time}</strong>
            <span class="badge badge-${slot.status}">${slot.status}</span>
          </div>`
        )
        .join('');
    } catch (err) {
      availabilityListEl.innerHTML = '<p class="text-muted">Tidak dapat memuat ketersediaan jadwal.</p>';
    }
  }

  studioSelect?.addEventListener('change', () => {
    updateFacilities();
    updateEstimate();
    loadAvailability();
  });
  dateInput?.addEventListener('change', loadAvailability);
  durationSelect?.addEventListener('change', () => {
    updateStartTimes();
    updateEstimate();
  });
  qtyInputs.forEach((input) => input.addEventListener('input', updateEstimate));

  updateFacilities();
  updateStartTimes();
  updateEstimate();
  loadAvailability();
});
