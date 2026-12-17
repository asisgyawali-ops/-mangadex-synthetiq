const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const source = fs.readFileSync(require('node:path').join(__dirname, '../modules/mangadex/index.js'), 'utf8');
const calls = [];
const fixtures = {
  '/manga?': { data: [
    { id: 'safe-id', attributes: { title: { en: 'Safe Title' }, contentRating: 'safe' }, relationships: [] },
    { id: 'adult-id', attributes: { title: { en: 'Adult Title' }, contentRating: 'pornographic' }, relationships: [] }
  ], total: 2 },
  '/manga/safe-id?': { data: {
    id: 'safe-id', attributes: { title: { en: 'Safe Title' }, description: { en: 'A test synopsis' }, contentRating: 'safe', status: 'ongoing', tags: [{ attributes: { name: { en: 'Adventure' } } }] },
    relationships: [{ type: 'author', attributes: { name: 'A. Author' } }, { type: 'cover_art', attributes: { fileName: 'cover.jpg' } }]
  } },
  '/manga/safe-id/feed?': { data: [{ id: 'chapter-id', attributes: { chapter: '1', translatedLanguage: 'en' }, relationships: [{ type: 'scanlation_group', id: 'group-id', attributes: { name: 'Test Group' } }] }], total: 1 },
  '/at-home/server/chapter-id?': { baseUrl: 'https://uploads.mangadex.network', chapter: { hash: 'abc123', data: ['001.jpg', '002.jpg'] } }
};
const context = {
  console,
  URLSearchParams,
  globalThis: null,
  fetchv2: async (url) => {
    calls.push(url);
    const path = new URL(url).pathname;
    let fixture;
    if (path === '/manga') fixture = fixtures['/manga?'];
    else if (path === '/manga/safe-id') fixture = fixtures['/manga/safe-id?'];
    else if (path === '/manga/safe-id/feed') fixture = fixtures['/manga/safe-id/feed?'];
    else if (path === '/at-home/server/chapter-id') fixture = fixtures['/at-home/server/chapter-id?'];
    else throw new Error('Unexpected URL ' + url);
    return { status: 200, json: async () => fixture };
  }
};
context.globalThis = context;
vm.runInNewContext(source, context);
(async () => {
  const search = await context.SynthetiqModule.searchResults('safe', 1);
  assert.equal(search.items.length, 1);
  assert.equal(search.items[0].id, 'safe-id');
  const details = await context.SynthetiqModule.extractDetails('safe-id');
  assert.equal(details.title, 'Safe Title');
  assert.equal(details.author, 'A. Author');
  assert.equal(details.cover, 'https://uploads.mangadex.org/covers/safe-id/cover.jpg.256.jpg');
  const chapters = await context.SynthetiqModule.extractChapters('safe-id');
  assert.equal(chapters.length, 1);
  assert.match(chapters[0].title, /Test Group/);
  const images = await context.SynthetiqModule.extractImages('chapter-id');
  assert.equal(images.length, 2);
  assert.match(images[0], /001\.jpg$/);
  assert.equal(calls.length, 4);
  console.log('PASS: search filtering, details, chapter attribution and ordered image URLs');
})().catch((error) => { console.error(error); process.exitCode = 1; });
