import AsyncStorage from '@react-native-async-storage/async-storage';
import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';

export type Entry = { day: string; card: string; action: string; result?: string };
type Journal = { entries: Entry[]; pins: string[] };
const empty: Journal = { entries: [], pins: [] };

function useLocalJournal(storageKey: string, revision: number) {
  const key = storageKey + '/reader-v1';
  const [loaded, setLoaded] = useState<{ key: string; data: Journal }>();
  const [failed, setFailed] = useState('');
  const [pending, setPending] = useState(false);
  useEffect(() => {
    let live = true;
    setLoaded(undefined);
    setFailed('');
    AsyncStorage.getItem(key).then(raw => {
      const data: Journal = raw ? JSON.parse(raw) : empty;
      if (!Array.isArray(data.entries) || !Array.isArray(data.pins)) throw Error();
      if (live) setLoaded({ key, data });
    }).catch(() => { if (live) setFailed('記録を読み込めませんでした。画面を開き直してください。'); });
    return () => { live = false; };
  }, [key, revision]);
  const ready = loaded?.key === key;
  const data = ready ? loaded.data : empty;
  async function save(change: Partial<Journal>) {
    if (!ready || pending) return false;
    const next = { ...data, ...change };
    setPending(true);
    try {
      await AsyncStorage.setItem(key, JSON.stringify(next));
      setLoaded({ key, data: next });
      setFailed('');
      return true;
    } catch {
      setFailed('保存できませんでした。端末の空き容量をご確認ください。');
      return false;
    } finally { setPending(false); }
  }
  return { ...data, ready: ready && !pending, failed, save };
}

const ReaderContext = createContext<ReturnType<typeof useLocalJournal> | null>(null);
export function ReaderProvider({ storageKey, revision, children }: { storageKey: string; revision: number; children: ReactNode }) {
  const value = useLocalJournal(storageKey, revision);
  return <ReaderContext.Provider value={value}>{children}</ReaderContext.Provider>;
}
export function useReader() {
  const value = useContext(ReaderContext);
  if (!value) throw Error('Missing ReaderProvider');
  return value;
}
