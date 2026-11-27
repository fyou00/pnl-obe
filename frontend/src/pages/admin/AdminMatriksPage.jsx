import { useCallback, useEffect, useMemo, useState } from 'react';
import { useAdminWorkspace } from '../../context/AdminWorkspaceContext.jsx';
import {
  getMatriksMk,
  listCpl,
  listMataKuliah,
  listPaketMk,
  replaceMatriksMk,
} from '../../lib/adminApi.js';

function sameMatrixMap(a, b) {
  const keysA = Object.keys(a);
  const keysB = Object.keys(b);
  if (keysA.length !== keysB.length) return false;
  return keysA.every((k) => k in b && String(a[k] ?? '') === String(b[k] ?? ''));
}

export default function AdminMatriksPage() {
  const {
    curricula,
    selectedCurriculumId,
    setSelectedCurriculumId,
    selectedCurriculum,
  } = useAdminWorkspace();

  const [courses, setCourses] = useState([]);
  const [masterList, setMasterList] = useState([]);
  const [cpls, setCpls] = useState([]);
  const [courseSearch, setCourseSearch] = useState('');
  const [semesterFilter, setSemesterFilter] = useState('');
  const [selectedMkId, setSelectedMkId] = useState('');
  const [selectedMap, setSelectedMap] = useState({});
  const [savedMap, setSavedMap] = useState({});
  const [loading, setLoading] = useState(false);
  const [loadingMatrix, setLoadingMatrix] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [feedback, setFeedback] = useState('');

  const isDraft = selectedCurriculum?.status === 'Draft';

  const loadCurriculumItems = useCallback(async () => {
    if (!selectedCurriculumId) {
      setCourses([]);
      setMasterList([]);
      setCpls([]);
      setSelectedMkId('');
      return;
    }
    setLoading(true);
    setError('');
    try {
      const [coursesData, cplsData, mastersData] = await Promise.all([
        listPaketMk(selectedCurriculumId, { limit: 100 }),
        listCpl(selectedCurriculumId, { limit: 100 }),
        listMataKuliah({ limit: 100 }),
      ]);
      setCourses(coursesData);
      setCpls(cplsData);
      setMasterList(mastersData);
      setSelectedMkId((prev) =>
        prev && coursesData.some((c) => c.id === prev)
          ? prev
          : coursesData[0]?.id || '',
      );
    } catch (err) {
      setError(err.message || 'Gagal memuat mata kuliah dan CPL kurikulum.');
    } finally {
      setLoading(false);
    }
  }, [selectedCurriculumId]);

  useEffect(() => {
    loadCurriculumItems();
  }, [loadCurriculumItems]);

  const loadMatrix = useCallback(async () => {
    if (!selectedCurriculumId || !selectedMkId) {
      setSelectedMap({});
      setSavedMap({});
      return;
    }
    setLoadingMatrix(true);
    setError('');
    setFeedback('');
    try {
      const links = await getMatriksMk(selectedCurriculumId, selectedMkId);
      const next = {};
      for (const link of links) {
        next[link.cpl_id] =
          link.urutan_rps !== null && link.urutan_rps !== undefined
            ? String(link.urutan_rps)
            : '';
      }
      setSelectedMap(next);
      setSavedMap(next);
    } catch (err) {
      setError(err.message || 'Gagal memuat pembebanan CPL.');
    } finally {
      setLoadingMatrix(false);
    }
  }, [selectedCurriculumId, selectedMkId]);

  useEffect(() => {
    loadMatrix();
  }, [loadMatrix]);

  const masterById = useMemo(
    () => Object.fromEntries(masterList.map((m) => [m.id, m])),
    [masterList],
  );

  const filteredCourses = useMemo(() => {
    const q = courseSearch.trim().toLowerCase();
    return courses.filter((course) => {
      if (semesterFilter && Number(course.semester) !== Number(semesterFilter)) {
        return false;
      }
      if (!q) return true;
      const kode = (masterById[course.mk_id]?.kode_mk || '').toLowerCase();
      const nama = (course.nama_mk || '').toLowerCase();
      return kode.includes(q) || nama.includes(q);
    });
  }, [courses, courseSearch, masterById, semesterFilter]);

  const toggleCpl = (cplId) => {
    if (!isDraft) return;
    setSelectedMap((prev) => {
      const copy = { ...prev };
      if (cplId in copy) {
        delete copy[cplId];
      } else {
        copy[cplId] = '';
      }
      return copy;
    });
  };

  const setOrder = (cplId, value) => {
    setSelectedMap((prev) => ({
      ...prev,
      [cplId]: value,
    }));
  };

  const handleSave = async () => {
    if (!isDraft || !selectedCurriculumId || !selectedMkId) return;
    setError('');
    setFeedback('');
    setSaving(true);
    try {
      const items = Object.entries(selectedMap).map(([cpl_id, urutan]) => ({
        cpl_id,
        urutan_rps: urutan === '' ? null : Number(urutan),
      }));
      await replaceMatriksMk(selectedCurriculumId, selectedMkId, items);
      setSavedMap({ ...selectedMap });
      setFeedback('Matriks pembebanan CPL–MK berhasil disimpan.');
    } catch (err) {
      setError(err.message || 'Gagal menyimpan matriks pembebanan.');
    } finally {
      setSaving(false);
    }
  };

  const activeCourse = courses.find((c) => c.id === selectedMkId);
  const activeCourseKode = activeCourse
    ? masterById[activeCourse.mk_id]?.kode_mk || ''
    : '';
  const hasUnsavedChanges = useMemo(
    () => !sameMatrixMap(selectedMap, savedMap),
    [selectedMap, savedMap],
  );

  return (
    <div className="max-w-[1136px] flex flex-col gap-5">
      <div className="flex items-start justify-between gap-6">
        <div>
          <h1 className="text-[28px] font-semibold leading-[34px] text-[#15333A]">
            Matriks pembebanan CPL–MK
          </h1>
          <p className="text-[14px] text-[#566B70] mt-2">
            Pilih mata kuliah di kiri lalu tandai CPL di kanan. Kedua panel tetap
            menempel di layar agar tidak perlu menggulir kembali ke atas.
          </p>
        </div>

        <select
          aria-label="Pilih versi kurikulum"
          value={selectedCurriculumId}
          onChange={(e) => setSelectedCurriculumId(e.target.value)}
          disabled={curricula.length === 0}
          className="min-w-[218px] h-[38px] px-3 rounded-[7px] bg-white border border-[#E4DFD4] text-[12px] font-medium"
        >
          {curricula.map((item) => (
            <option key={item.id} value={item.id}>
              {item.nama} ({item.status})
            </option>
          ))}
        </select>
      </div>

      {selectedCurriculum && !isDraft && (
        <div className="rounded-[10px] bg-white border border-[#E4DFD4] px-4 py-3 text-[13px] text-[#334B51]">
          Kurikulum <strong>{selectedCurriculum.nama}</strong> berstatus{' '}
          <strong>{selectedCurriculum.status}</strong> (read-only).
        </div>
      )}

      {error && (
        <div
          role="alert"
          className="rounded-[10px] bg-[#F7EAE1] border border-[#E8B899] px-4 py-3 text-[13px] text-[#9A4213]"
        >
          {error}
        </div>
      )}

      {feedback && (
        <div
          role="status"
          className="rounded-[10px] bg-[#E6F2EE] border border-[#B8DCD0] px-4 py-3 text-[13px] text-[#1A5C4D]"
        >
          {feedback}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-[360px_1fr] gap-5 items-start">
        <section className="bg-white border border-[#E4DFD4] rounded-[12px] p-5 flex flex-col gap-3 lg:sticky lg:top-6 lg:max-h-[calc(100vh-140px)]">
          <div className="flex items-center justify-between gap-2 shrink-0">
            <h2 className="text-[16px] font-semibold text-[#15333A]">
              Mata Kuliah Paket
            </h2>
            <span className="text-[11.5px] font-medium text-[#566B70] tabular-nums">
              {filteredCourses.length}/{courses.length} MK
            </span>
          </div>

          <div className="flex flex-col gap-2 shrink-0">
            <input
              type="search"
              aria-label="Cari kode atau nama MK"
              value={courseSearch}
              onChange={(e) => setCourseSearch(e.target.value)}
              placeholder="Cari kode atau nama MK..."
              className="h-[36px] px-3 rounded-[7px] bg-[#FAF8F3] border border-[#E4DFD4] text-[12.5px] text-[#15333A] placeholder:text-[#7A8C90]"
            />
            <select
              aria-label="Filter semester MK"
              value={semesterFilter}
              onChange={(e) => setSemesterFilter(e.target.value)}
              className="h-[34px] px-2.5 rounded-[7px] bg-[#FAF8F3] border border-[#E4DFD4] text-[12px] text-[#334B51]"
            >
              <option value="">Semua semester (1–8)</option>
              {[1, 2, 3, 4, 5, 6, 7, 8].map((s) => (
                <option key={s} value={s}>
                  Semester {s}
                </option>
              ))}
            </select>
          </div>

          {loading ? (
            <p className="text-[13px] text-[#566B70] py-2">Memuat...</p>
          ) : filteredCourses.length === 0 ? (
            <p className="text-[13px] text-[#566B70] py-2">
              {courses.length === 0
                ? 'Belum ada mata kuliah pada versi kurikulum ini.'
                : 'Tidak ada MK yang cocok dengan filter.'}
            </p>
          ) : (
            <div className="flex-1 min-h-0 overflow-y-auto pr-1 flex flex-col gap-1">
              {filteredCourses.map((course) => {
                const active = course.id === selectedMkId;
                const kode = masterById[course.mk_id]?.kode_mk;
                return (
                  <button
                    key={course.id}
                    type="button"
                    onClick={() => setSelectedMkId(course.id)}
                    className={[
                      'text-left px-3 py-2.5 rounded-[8px] text-[13px] cursor-pointer transition-colors border',
                      active
                        ? 'bg-[#E6F0EE] border-[#B8D2CD] font-semibold text-[#15333A]'
                        : 'border-transparent hover:bg-[#FAF8F3] text-[#334B51]',
                    ].join(' ')}
                  >
                    <div className="flex items-center justify-between gap-2">
                      {kode && (
                        <span className="font-mono text-[11px] font-semibold text-[#486065]">
                          {kode}
                        </span>
                      )}
                      <span className="text-[11px] text-[#566B70] tabular-nums ml-auto">
                        Smt {course.semester} · {course.sks} SKS
                        {course.jam_per_minggu ? ` · ${course.jam_per_minggu} Jam` : ''}
                      </span>
                    </div>
                    <div className="truncate mt-0.5">{course.nama_mk}</div>
                  </button>
                );
              })}
            </div>
          )}
        </section>

        <section className="bg-white border border-[#E4DFD4] rounded-[12px] p-6 flex flex-col gap-4 lg:sticky lg:top-6 lg:max-h-[calc(100vh-140px)]">
          <div className="flex flex-wrap items-center justify-between gap-4 pb-3 border-b border-[#EFECE4] shrink-0">
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                {activeCourseKode && (
                  <span className="px-2 py-0.5 rounded bg-[#FAF8F3] border border-[#E4DFD4] font-mono text-[11.5px] font-semibold text-[#15333A]">
                    {activeCourseKode}
                  </span>
                )}
                <h2 className="text-[17px] font-semibold text-[#15333A] truncate">
                  {activeCourse
                    ? `CPL untuk ${activeCourse.nama_mk}`
                    : 'Pilih mata kuliah'}
                </h2>
              </div>
              <div className="flex flex-wrap items-center gap-2.5 mt-1">
                <p className="text-[12px] text-[#566B70]">
                  {Object.keys(selectedMap).length} dari {cpls.length} CPL
                  dibebankan
                  {activeCourse
                    ? ` · Semester ${activeCourse.semester} (${activeCourse.sks} SKS)`
                    : ''}
                </p>
                {isDraft && hasUnsavedChanges && (
                  <span className="inline-flex items-center px-2 py-0.5 rounded-full bg-[#FDF6EB] border border-[#ECCD9F] text-[11px] font-semibold text-[#7A4A0B]">
                    Belum disimpan
                  </span>
                )}
              </div>
            </div>

            {isDraft && activeCourse && (
              <button
                type="button"
                disabled={saving || loadingMatrix}
                onClick={handleSave}
                className="h-[38px] px-4 rounded-[7px] bg-[#15333A] hover:bg-[#193A40] text-white transition-colors text-[12.5px] font-medium cursor-pointer disabled:opacity-60 shrink-0"
              >
                {saving ? 'Menyimpan...' : 'Simpan pembebanan'}
              </button>
            )}
          </div>

          {!activeCourse ? (
            <p className="text-[13px] text-[#566B70]">
              Pilih mata kuliah di sebelah kiri.
            </p>
          ) : loadingMatrix ? (
            <p className="text-[13px] text-[#566B70]">
              Memuat pembebanan CPL...
            </p>
          ) : cpls.length === 0 ? (
            <p className="text-[13px] text-[#566B70]">
              Belum ada Master CPL pada versi kurikulum ini.
            </p>
          ) : (
            <div className="flex-1 min-h-0 overflow-y-auto pr-1 divide-y divide-[#EFECE4]">
              {cpls.map((cpl) => {
                const checked = cpl.id in selectedMap;
                return (
                  <div
                    key={cpl.id}
                    className={[
                      'py-3.5 px-2.5 flex items-start justify-between gap-4 rounded-[8px] transition-colors',
                      checked ? 'bg-[#E6F0EE]/45' : '',
                    ].join(' ')}
                  >
                    <label className="flex items-start gap-3 flex-1 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={checked}
                        disabled={!isDraft}
                        onChange={() => toggleCpl(cpl.id)}
                        className="mt-1 accent-[#15333A]"
                      />
                      <div className="flex flex-col gap-0.5">
                        <span className="text-[13.5px] font-semibold text-[#15333A]">
                          {cpl.kode_cpl} ({cpl.kategori})
                        </span>
                        <span className="text-[12.5px] text-[#334B51]">
                          {cpl.deskripsi}
                        </span>
                      </div>
                    </label>

                    {checked && (
                      <div className="flex items-center gap-2 shrink-0">
                        <span className="text-[11px] text-[#566B70]">
                          Urutan RPS
                        </span>
                        <input
                          type="number"
                          min={1}
                          disabled={!isDraft}
                          value={selectedMap[cpl.id]}
                          onChange={(e) => setOrder(cpl.id, e.target.value)}
                          placeholder="—"
                          className="w-16 h-[32px] px-2 rounded-[7px] border border-[#E4DFD4] bg-white text-[12px] text-center"
                        />
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
