import './register-data.mjs';
import assert from 'node:assert/strict';
import test from 'node:test';
import fs from 'node:fs';

const { getTheoryReelSummary } = await import('../../src/data/theory-display.ts');
const quotes = JSON.parse(fs.readFileSync('src/data/generated/theories.json', 'utf8')).filter(item => item.knowledgeType === 'aphorism');

test('all published bundled quotations show the explanatory opening on the reel', () => {
  assert.equal(quotes.length, 39);
  for (const quote of quotes) {
    assert.ok(quote.quotation.contextNote, quote.tagId);
    assert.equal(getTheoryReelSummary(quote), quote.quotation.contextNote.split(/[。！？!?]/)[0] + '。', quote.tagId);
    assert.notEqual(getTheoryReelSummary(quote), quote.title, quote.tagId);
  }
});

test('the reel keeps normal theory summaries and does not repeat a quote when no note is available', () => {
  assert.equal(getTheoryReelSummary({ summary: '理論の説明。続き。' }), '理論の説明。');
  assert.equal(getTheoryReelSummary({ knowledgeType: 'aphorism', summary: '「引用。」\n— 著者\n作品\n\n言葉の意味。続き。' }), '言葉の意味。');
  assert.equal(getTheoryReelSummary({ knowledgeType: 'aphorism', summary: '「引用。」' }), '');
});
