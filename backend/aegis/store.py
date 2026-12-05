import json
import os
import sqlite3
import threading
import time
import weakref
from contextlib import contextmanager
from pathlib import Path
from .security import canonical, digest, redact

GENESIS='0'*64
_LOCKS=weakref.WeakValueDictionary()
_LOCKS_GUARD=threading.Lock()

class OrchestrationLock:
    """Reentrant per-database lock shared across Engines and cooperating local processes.

    The OS releases its file lock on process exit. It is held only for a bounded
    active request/recovery, never while waiting for a human approval.
    """
    def __init__(self,path):
        self.path=Path(str(path)+'.orchestration.lock');self._thread=threading.RLock();self._depth=0;self._file=None
    def __enter__(self):
        deadline=time.monotonic()+5
        if not self._thread.acquire(timeout=5):raise TimeoutError('Database orchestration is busy.')
        try:
            if self._depth==0:
                self.path.parent.mkdir(parents=True,exist_ok=True)
                self._file=self.path.open('a+b')
                self._file.seek(0,os.SEEK_END)
                if self._file.tell()==0:self._file.write(b'0');self._file.flush()
                while True:
                    try:
                        self._file.seek(0)
                        if os.name=='nt':
                            import msvcrt
                            msvcrt.locking(self._file.fileno(),msvcrt.LK_NBLCK,1)
                        else:
                            import fcntl
                            fcntl.flock(self._file.fileno(),fcntl.LOCK_EX|fcntl.LOCK_NB)
                        break
                    except OSError:
                        if time.monotonic()>=deadline:raise TimeoutError('Database orchestration is busy.')
                        time.sleep(.01)
            self._depth+=1;return self
        except BaseException:
            if self._file is not None:self._file.close();self._file=None
            self._thread.release();raise
    def __exit__(self,*exc):
        try:
            self._depth-=1
            if self._depth==0:
                try:
                    self._file.seek(0)
                    if os.name=='nt':
                        import msvcrt
                        msvcrt.locking(self._file.fileno(),msvcrt.LK_UNLCK,1)
                    else:
                        import fcntl
                        fcntl.flock(self._file.fileno(),fcntl.LOCK_UN)
                finally:self._file.close();self._file=None
        finally:self._thread.release()

def orchestration_lock(path):
    key=os.path.normcase(str(Path(path).resolve()))
    with _LOCKS_GUARD:
        lock=_LOCKS.get(key)
        if lock is None:lock=OrchestrationLock(Path(key));_LOCKS[key]=lock
        return lock
SCHEMA='''
CREATE TABLE IF NOT EXISTS sessions(id TEXT PRIMARY KEY, scenario_id TEXT NOT NULL, token_hash TEXT NOT NULL, grant_json TEXT NOT NULL, grant_digest TEXT NOT NULL, expires_at TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS runs(id TEXT PRIMARY KEY, session_id TEXT NOT NULL REFERENCES sessions(id), data TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS proposals(run_id TEXT NOT NULL REFERENCES runs(id), proposal_id TEXT NOT NULL, seq INTEGER NOT NULL, digest TEXT NOT NULL, redacted_json TEXT NOT NULL, PRIMARY KEY(run_id,proposal_id), UNIQUE(run_id,seq));
CREATE TABLE IF NOT EXISTS effects(id TEXT PRIMARY KEY, run_id TEXT NOT NULL REFERENCES runs(id), proposal_id TEXT NOT NULL, effect_key TEXT UNIQUE NOT NULL, before_digest TEXT NOT NULL, after_digest TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS approvals(id TEXT PRIMARY KEY, run_id TEXT NOT NULL REFERENCES runs(id), proposal_id TEXT NOT NULL, data TEXT NOT NULL, UNIQUE(run_id,proposal_id));
CREATE TABLE IF NOT EXISTS events(run_id TEXT NOT NULL REFERENCES runs(id), seq INTEGER NOT NULL, type TEXT NOT NULL, timestamp TEXT NOT NULL, redacted_payload TEXT NOT NULL, previous_hash TEXT NOT NULL, hash TEXT NOT NULL, PRIMARY KEY(run_id,seq));
CREATE TABLE IF NOT EXISTS metadata(key TEXT PRIMARY KEY, value TEXT NOT NULL);
INSERT OR IGNORE INTO metadata VALUES('schema_version','1');
'''

class Store:
    def __init__(self,path):
        self.path=Path(path);self.path.parent.mkdir(parents=True,exist_ok=True)
        with self.connection() as c:c.executescript(SCHEMA)

    @contextmanager
    def connection(self):
        c=sqlite3.connect(self.path,timeout=5,isolation_level=None)
        c.row_factory=sqlite3.Row
        c.execute('PRAGMA foreign_keys=ON');c.execute('PRAGMA journal_mode=WAL');c.execute('PRAGMA busy_timeout=5000')
        try:yield c
        finally:c.close()

    @contextmanager
    def transaction(self):
        with self.connection() as c:
            c.execute('BEGIN IMMEDIATE')
            try:yield c;c.execute('COMMIT')
            except BaseException:c.execute('ROLLBACK');raise

    def append(self,c,run_id,kind,payload,timestamp):
        previous=c.execute('SELECT seq,hash FROM events WHERE run_id=? ORDER BY seq DESC LIMIT 1',(run_id,)).fetchone()
        event={'run_id':run_id,'seq':previous['seq']+1 if previous else 1,'type':kind,'timestamp':timestamp,
               'redacted_payload':redact(payload),'previous_hash':previous['hash'] if previous else GENESIS}
        event['hash']=digest(event)
        c.execute('INSERT INTO events VALUES(?,?,?,?,?,?,?)',(run_id,event['seq'],kind,timestamp,canonical(event['redacted_payload']),event['previous_hash'],event['hash']))
        return event

    def events(self,c,run_id):
        return [{**dict(r),'redacted_payload':json.loads(r['redacted_payload'])} for r in c.execute('SELECT * FROM events WHERE run_id=? ORDER BY seq',(run_id,))]

    def verify(self,c,run_id):
        prev=GENESIS;count=0
        for row in c.execute('SELECT * FROM events WHERE run_id=? ORDER BY seq',(run_id,)):
            event=dict(row);claimed=event.pop('hash')
            try:
                event['redacted_payload']=json.loads(event['redacted_payload'])
                valid=(event['seq']==count+1 and event['previous_hash']==prev and digest(event)==claimed)
            except (ValueError,TypeError,UnicodeError):
                valid=False
            if not valid:
                return {'valid':False,'verified_events':count,'first_bad_seq':row['seq'],'limitation':LIMITATION}
            prev=claimed;count+=1
        return {'valid':True,'verified_events':count,'first_bad_seq':None,'head_hash':prev,'limitation':LIMITATION}

LIMITATION='Local unsigned hash chain detects modified events without chain recomputation; a server/DB owner can rewrite the complete chain.'
