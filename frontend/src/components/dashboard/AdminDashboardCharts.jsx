import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';

function CustomBarTooltip({ active, payload, label, mode }) {
  if (!active || !payload || payload.length === 0) return null;
  const row = payload[0]?.payload || {};

  return (
    <div className="rounded-[10px] bg-white border border-[#E4DFD4] px-3.5 py-2.5 shadow-[0_10px_28px_rgba(21,51,58,0.10)] text-[12px] text-[#15333A] min-w-[165px]">
      <p className="font-semibold text-[#15333A] mb-1.5">
        {row.tooltipTitle || label}
      </p>
      <div className="flex flex-col gap-1">
        {payload.map((entry) => (
          <div
            key={entry.dataKey}
            className="flex items-center justify-between gap-4"
          >
            <span className="inline-flex items-center gap-1.5 text-[#566B70]">
              <span
                className="w-2 h-2 rounded-full shrink-0"
                style={{ backgroundColor: entry.color || entry.fill }}
              />
              {entry.name}
            </span>
            <span className="font-semibold tabular-nums text-[#15333A]">
              {entry.value}
            </span>
          </div>
        ))}
        {mode === 'kelas' && row.totalMahasiswa > 0 && (
          <div className="pt-1 mt-1 border-t border-[#EFECE4] flex items-center justify-between gap-4 text-[11.5px]">
            <span className="text-[#566B70]">Nilai lengkap</span>
            <span className="font-semibold tabular-nums text-[#1A5C4D]">
              {row.mahasiswaLengkap}/{row.totalMahasiswa} ({row.persenNilai}%)
            </span>
          </div>
        )}
      </div>
    </div>
  );
}

export function AdminOverviewBarChart({ mode = 'semester', data = [] }) {
  if (!data || data.length === 0) {
    return (
      <div className="h-[250px] rounded-[10px] bg-[#FAF8F3] border border-[#EFECE4] flex flex-col items-center justify-center text-center px-6">
        <p className="text-[13px] font-medium text-[#15333A]">
          Belum ada data untuk grafik ini
        </p>
        <p className="text-[12px] text-[#566B70] mt-1">
          {mode === 'kelas'
            ? 'Terapkan paket MK pada periode terpilih untuk memantau progres tiap kelas.'
            : 'Tambahkan data pada versi kurikulum terpilih terlebih dahulu.'}
        </p>
      </div>
    );
  }

  return (
    <div className="w-full h-[250px]">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart
          data={data}
          margin={{ top: 10, right: 12, left: -16, bottom: 2 }}
          barCategoryGap="24%"
        >
          <CartesianGrid
            strokeDasharray="3 3"
            vertical={false}
            stroke="#EFECE4"
          />
          <XAxis
            dataKey="label"
            axisLine={false}
            tickLine={false}
            tick={{ fill: '#566B70', fontSize: 12, fontWeight: 500 }}
            dy={6}
          />
          <YAxis
            allowDecimals={false}
            axisLine={false}
            tickLine={false}
            tick={{ fill: '#7A8C90', fontSize: 11.5 }}
          />
          <Tooltip
            cursor={{ fill: 'rgba(230, 240, 238, 0.45)' }}
            content={<CustomBarTooltip mode={mode} />}
          />

          {mode === 'semester' && (
            <>
              <Bar
                dataKey="sks"
                name="Total SKS"
                fill="#15333A"
                radius={[6, 6, 0, 0]}
                maxBarSize={26}
              />
              <Bar
                dataKey="mk"
                name="Jumlah MK"
                fill="#3F756F"
                radius={[6, 6, 0, 0]}
                maxBarSize={26}
              />
            </>
          )}

          {mode === 'kelas' && (
            <>
              <Bar
                dataKey="lengkap"
                name="Lengkap"
                stackId="status"
                fill="#1A5C4D"
                radius={[0, 0, 0, 0]}
                maxBarSize={36}
              />
              <Bar
                dataKey="proses"
                name="Siap (Proses Nilai)"
                stackId="status"
                fill="#3F756F"
                radius={[0, 0, 0, 0]}
                maxBarSize={36}
              />
              <Bar
                dataKey="belumSiap"
                name="Belum Siap"
                stackId="status"
                fill="#CC6E38"
                radius={[6, 6, 0, 0]}
                maxBarSize={36}
              />
            </>
          )}

          {mode === 'kategori' && (
            <Bar
              dataKey="jumlah"
              name="Jumlah CPL"
              radius={[8, 8, 0, 0]}
              maxBarSize={48}
            >
              {data.map((entry) => (
                <Cell key={entry.key} fill={entry.color} />
              ))}
            </Bar>
          )}
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

export function ClassReadinessDonut({
  lengkap = 0,
  proses = 0,
  belumSiap = 0,
}) {
  const total = lengkap + proses + belumSiap;
  const ready = lengkap + proses;
  const readyPct = total > 0 ? Math.round((ready / total) * 100) : 0;

  const segments = [
    { key: 'lengkap', name: 'Lengkap', value: lengkap, color: '#1A5C4D' },
    {
      key: 'proses',
      name: 'Siap Dinilai (Proses)',
      value: proses,
      color: '#3F756F',
    },
    {
      key: 'belumSiap',
      name: 'Belum Siap Dinilai',
      value: belumSiap,
      color: '#CC6E38',
    },
  ];

  const chartSegments =
    total > 0
      ? segments.filter((s) => s.value > 0)
      : [{ key: 'empty', name: 'Kosong', value: 1, color: '#EFECE4' }];

  return (
    <div className="flex flex-col gap-4">
      <div className="relative w-full h-[186px] flex items-center justify-center">
        <ResponsiveContainer width="100%" height="100%">
          <PieChart>
            <Pie
              data={chartSegments}
              dataKey="value"
              nameKey="name"
              cx="50%"
              cy="50%"
              innerRadius={58}
              outerRadius={82}
              paddingAngle={total > 0 && chartSegments.length > 1 ? 3 : 0}
              cornerRadius={total > 0 ? 5 : 0}
              stroke="none"
            >
              {chartSegments.map((entry) => (
                <Cell key={entry.key} fill={entry.color} />
              ))}
            </Pie>
            {total > 0 && (
              <Tooltip
                formatter={(value, name) => [`${value} kelas MK`, name]}
                contentStyle={{
                  backgroundColor: '#FFFFFF',
                  borderColor: '#E4DFD4',
                  borderRadius: 10,
                  fontSize: 12,
                  color: '#15333A',
                  boxShadow: '0 8px 24px rgba(21, 51, 58, 0.08)',
                }}
              />
            )}
          </PieChart>
        </ResponsiveContainer>

        <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center">
          <span className="text-[24px] font-bold leading-[28px] tabular-nums text-[#15333A]">
            {total > 0 ? `${readyPct}%` : '—'}
          </span>
          <span className="text-[11px] font-medium text-[#566B70] mt-0.5">
            {total > 0 ? `${ready}/${total} siap` : 'Belum ada kelas'}
          </span>
        </div>
      </div>

      <div className="flex flex-col gap-2">
        {segments.map((seg) => {
          const pct = total > 0 ? Math.round((seg.value / total) * 100) : 0;
          return (
            <div
              key={seg.key}
              className="flex items-center justify-between gap-3 text-[12.5px]"
            >
              <span className="inline-flex items-center gap-2 text-[#334B51] min-w-0">
                <span
                  className="w-2.5 h-2.5 rounded-full shrink-0"
                  style={{ backgroundColor: seg.color }}
                />
                <span className="truncate">{seg.name}</span>
              </span>
              <span className="tabular-nums font-semibold text-[#15333A] shrink-0">
                {seg.value}{' '}
                <span className="text-[11.5px] font-normal text-[#7A8C90]">
                  ({pct}%)
                </span>
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
}
