// Script seeding data awal: Admin, 3 Studio, dan 5 Alat Musik
require('dotenv').config();
const bcrypt = require('bcryptjs');
const pool = require('./config/db');

async function seed() {
  const connection = await pool.getConnection();
  try {
    console.log('Memulai proses seeding database...');

    // 1. Seed akun Admin default (admin@studio.com / admin123)
    const [existingAdmins] = await connection.execute(
      'SELECT id FROM users WHERE email = ?',
      ['admin@studio.com']
    );

    if (existingAdmins.length === 0) {
      const hashedPassword = await bcrypt.hash('admin123', 10);
      await connection.execute(
        'INSERT INTO users (name, email, password, phone, role) VALUES (?, ?, ?, ?, ?)',
        ['Administrator', 'admin@studio.com', hashedPassword, '081234567890', 'admin']
      );
      console.log('Akun admin berhasil dibuat (admin@studio.com / admin123).');
    } else {
      console.log('Akun admin sudah ada, dilewati.');
    }

    // 2. Pastikan kolom facilities ada pada tabel studios, lalu seed/backfill 3 Studio
    const [facilityCol] = await connection.execute("SHOW COLUMNS FROM studios LIKE 'facilities'");
    if (facilityCol.length === 0) {
      await connection.execute('ALTER TABLE studios ADD COLUMN facilities TEXT AFTER description');
      console.log('Kolom facilities ditambahkan ke tabel studios.');
    }

    const defaultFacilitiesByName = [
      {
        keyword: 'Studio A',
        facilities: '1x Cajon, 2x Gitar Akustik, 2x Mic Kabel, 1x Mixer 4-Channel, 2x Speaker Monitor'
      },
      {
        keyword: 'Studio B',
        facilities: '1x Drum Set Standar, 2x Amplifier Gitar, 1x Amplifier Bass, 2x Mic Kabel, 1x Mixer 8-Channel'
      },
      {
        keyword: 'Studio C',
        facilities: '1x Drum Set Pro, 2x Amplifier Gitar Tube, 1x Amplifier Bass Pro, 1x Stage Piano, 4x Mic Studio, 1x Mixer 16-Channel'
      }
    ];

    const [studioRows] = await connection.execute('SELECT id, name, facilities FROM studios');
    if (studioRows.length === 0) {
      const studios = [
        [
          'Studio A - Acoustic Room',
          'Ruangan nyaman untuk latihan band akustik atau trio dengan akustik ruangan seimbang.',
          defaultFacilitiesByName[0].facilities,
          5,
          150000,
          'active'
        ],
        [
          'Studio B - Rock & Pop',
          'Dilengkapi amplifier gitar/bass bertenaga dan drum set standar panggung.',
          defaultFacilitiesByName[1].facilities,
          7,
          200000,
          'active'
        ],
        [
          'Studio C - Pro Recording',
          'Studio luas berstandar profesional dengan peredam premium dan sistem monitoring lengkap.',
          defaultFacilitiesByName[2].facilities,
          10,
          300000,
          'active'
        ]
      ];

      for (const studio of studios) {
        await connection.execute(
          'INSERT INTO studios (name, description, facilities, capacity, price_per_hour, status) VALUES (?, ?, ?, ?, ?, ?)',
          studio
        );
      }
      console.log('3 data studio berhasil ditambahkan.');
    } else {
      let updatedCount = 0;
      for (const studio of studioRows) {
        if (!studio.facilities || !studio.facilities.trim()) {
          const matched = defaultFacilitiesByName.find((item) =>
            studio.name.toLowerCase().includes(item.keyword.toLowerCase())
          );
          const fallbackFacilities = matched
            ? matched.facilities
            : '1x Drum Set, 2x Amplifier Gitar, 1x Amplifier Bass, 2x Mic Kabel, 1x Mixer';
          await connection.execute('UPDATE studios SET facilities = ? WHERE id = ?', [
            fallbackFacilities,
            studio.id
          ]);
          updatedCount++;
        }
      }
      console.log(
        updatedCount > 0
          ? `Rincian alat ruangan berhasil diisi untuk ${updatedCount} studio yang sudah ada.`
          : 'Data studio & alat ruangan sudah lengkap, dilewati.'
      );
    }

    // 3. Seed 5 Alat Tambahan
    const [equipmentRows] = await connection.execute('SELECT COUNT(*) AS total FROM equipments');
    if (equipmentRows[0].total === 0) {
      const equipments = [
        ['Gitar Listrik', 35000, 4],
        ['Bass', 35000, 3],
        ['Drum Tambahan', 50000, 2],
        ['Mic Wireless', 25000, 6],
        ['Keyboard', 45000, 3]
      ];

      for (const eq of equipments) {
        await connection.execute(
          'INSERT INTO equipments (name, price_per_session, stock) VALUES (?, ?, ?)',
          eq
        );
      }
      console.log('5 data alat tambahan berhasil ditambahkan.');
    } else {
      console.log('Data alat sudah ada, dilewati.');
    }

    console.log('Seeding selesai.');
  } catch (error) {
    console.error('Gagal melakukan seeding:', error.message);
    process.exitCode = 1;
  } finally {
    connection.release();
    await pool.end();
  }
}

seed();
