import { useEffect, useState } from 'react';
import { PawPrint, Shirt } from 'lucide-react';
import { Dialog } from './ui.jsx';

const costumes = {
  0: { name: '기본 모습', color: '#aa7449' },
  1: { name: '초록 스카프', color: '#3d7752' },
  2: { name: '딸기 망토', color: '#aa425d' },
};

export function SkytrailHall({ token, onClose }) {
  const [page, setPage] = useState(1);
  const [result, setResult] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    const abort = new AbortController();
    let timer;
    async function load() {
      try {
        const response = await fetch(`/api/park/hall?page=${page}`, { signal: abort.signal, headers: { Authorization: `Bearer ${token}` } });
        if (!response.ok) throw new Error();
        const data = await response.json();
        if (!abort.signal.aborted) {
          setResult({ ...data, page });
          setError('');
        }
      } catch {
        if (!abort.signal.aborted) setError('명예의 전당을 불러오지 못했어요. 잠시 후 다시 확인해요.');
      } finally {
        if (!abort.signal.aborted) timer = setTimeout(load, 4000);
      }
    }
    load();
    return () => {
      abort.abort();
      clearTimeout(timer);
    };
  }, [page, token]);

  const current = result?.page === page ? result : null;
  return (
    <Dialog title="명예의 전당" kind="skytrail-hall" onClose={onClose}>
      <p className="skytrail-hall-rule">솔로 퀘스트 7개를 완료하면 자동 등록돼요.</p>
      {error && <p role="status">{error}</p>}
      {!current && !error && <p role="status">등록된 모찌를 불러오는 중이에요.</p>}
      {current?.entries.length === 0 && <p className="skytrail-hall-empty">아직 등록된 모찌가 없어요.</p>}
      {current?.entries.length > 0 && (
        <ul className="skytrail-hall-list" aria-label="등록된 모찌와 현재 코스튬">
          {current.entries.map((entry, index) => {
            const item = costumes[entry.costume] ?? costumes[0];
            const Icon = entry.costume === 0 ? PawPrint : Shirt;
            return (
              <li key={index}>
                <div className="skytrail-hall-player">
                  <strong>{entry.name}{entry.mine && <span className="skytrail-hall-self">나</span>}</strong>
                </div>
                <span className="skytrail-hall-outfit" style={{ '--outfit-color': item.color }}>
                  <Icon size={17} aria-hidden="true" />{item.name}
                </span>
              </li>
            );
          })}
        </ul>
      )}
      {(page > 1 || current?.hasNext) && (
        <nav className="skytrail-hall-pages" aria-label="명예의 전당 페이지">
          <button className="button" type="button" disabled={page === 1} onClick={() => setPage(page - 1)}>이전</button>
          <span>{page}쪽</span>
          <button className="button" type="button" disabled={!current?.hasNext} onClick={() => setPage(page + 1)}>다음</button>
        </nav>
      )}
    </Dialog>
  );
}
