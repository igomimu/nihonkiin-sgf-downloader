const path = require('path');
const fs = require('fs');
const vm = require('vm');
const assert = require('assert');

function loadBackground(chromeMock) {
  const sandbox = {
    chrome: chromeMock,
    console,
    fetch: async () => { throw new Error('fetch should not be called'); },
    setTimeout,
    clearTimeout,
    URL,
  };
  const code = fs.readFileSync(path.join(__dirname, '..', 'background.js'), 'utf8');
  vm.createContext(sandbox);
  vm.runInContext(code, sandbox, { filename: 'background.js' });
  return sandbox;
}

function createChromeMock() {
  let messageListener = null;
  const downloads = [];
  const chromeMock = {
    runtime: {
      onMessage: {
        addListener(fn) { messageListener = fn; },
      },
      lastError: null,
    },
    downloads: {
      download(opts, cb) {
        downloads.push(opts);
        if (cb) cb(1234);
      },
    },
    scripting: {
      executeScript(opts, cb) {
        if (typeof cb === 'function') {
          cb([{ result: { sgf: SAMPLE_SGF, source: 'test-script' } }]);
        }
      },
    },
    storage: {
      sync: {
        async get(defaults) {
          return { ...defaults };
        },
      },
    },
    tabs: {
      async query() {
        return [{ id: 1, url: 'https://u-gen.nihonkiin.or.jp/kifu_new/live/viewer.asp?sno=1' }];
      },
    },
    commands: {
      onCommand: { addListener() {} },
    },
  };
  return { chromeMock, getListener: () => messageListener, downloads };
}

const SAMPLE_SGF = '(;GM[1]FF[4]CA[UTF-8]AP[test]DT[2025-09-01]EV[Test Event]PB[BlackPlayer]PW[WhitePlayer];B[dd];W[pp])';

function testDownloadSgf(listener, downloads) {
  return new Promise((resolve, reject) => {
    listener(
      { type: 'download-sgf', sgf: SAMPLE_SGF },
      {},
      (resp) => {
        try {
          assert(resp && resp.ok, 'download-sgf should return ok');
          assert.strictEqual(downloads.length, 1, 'download should be invoked once');
          const call = downloads[0];
          assert(call.url.startsWith('data:application/x-go-sgf;charset=utf-8,'), 'download uses data URL');
          assert.strictEqual(call.filename, 'nihonkiin_sgf/2025-09-01_Test_Event_BlackPlayer_vs_WhitePlayer.sgf');
          resolve();
        } catch (err) {
          reject(err);
        }
      }
    );
  });
}

function testComposeSgf(listener) {
  return new Promise((resolve, reject) => {
    listener(
      { type: 'compose-sgf-in-main' },
      { tab: { id: 1 } },
      (resp) => {
        try {
          assert(resp && resp.ok, 'compose-sgf should return ok');
          assert(resp.sgf && resp.sgf.includes('(;GM[1]'), 'compose result should contain SGF');
          assert(resp.filename.endsWith('_BlackPlayer_vs_WhitePlayer.sgf'), 'filename sanitized');
          resolve();
        } catch (err) {
          reject(err);
        }
      }
    );
  });
}

(async () => {
  const { chromeMock, getListener, downloads } = createChromeMock();
  loadBackground(chromeMock);
  const listener = getListener();
  if (typeof listener !== 'function') {
    throw new Error('background listener not registered');
  }
  await testDownloadSgf(listener, downloads);
  await testComposeSgf(listener);
  console.log('All background tests passed.');
})();
