(() => {
  'use strict';

  const byId = id => document.getElementById(id);
  const example = [
    '私：カフェの新人さんが、合図を聞いたあと迷わず配膳を再開できるようにしたいです。',
    'AI：合図を一語にしませんか？',
    '私：初めての人には「配膳を再開してください」と伝えることに決めました。',
    '私：次は、この伝え方で聞き直さずに動けたかを確かめる質問を一つ考えてください。'
  ].join('\n');
  const organizationPrompt = [
    'この会話を別のAIに引き継ぐので、次の3項目にまとめてください。',
    '「目的」「決まったこと」「次に頼みたいこと」をそれぞれ見出しにし、その下に短く書いてください。',
    '話し合いで確定したことだけを「決まったこと」に入れ、提案や未確認のことと区別してください。',
    '重要な条件や否定は残し、会話から分からない項目は空欄にしてください。'
  ].join('\n');
  const fields = ['goal', 'decided', 'next'];
  const source = byId('conversation');
  const sourceStatus = byId('source-status');
  const cardStatus = byId('card-status');
  const replaceBox = byId('replace-box');
  let cardEdited = false;
  let lastSource = null;
  let pending = null;
  let copyOrigin = null;

  const readCard = () => Object.fromEntries(fields.map(id => [id, byId(id).value.trim()]));
  const hasCard = () => Object.values(readCard()).some(Boolean);

  function closePrompt(restoreFocus = false) {
    if (restoreFocus && pending) pending.origin.focus();
    pending = null;
    replaceBox.hidden = true;
  }

  function confirmReplace(message, origin, action) {
    pending = {origin, action};
    byId('replace-text').textContent = message;
    replaceBox.hidden = false;
    byId('replace-no').focus();
  }

  function generate() {
    const raw = source.value.trim();
    const card = Handoff.extract(raw);
    const missing = fields.filter(id => !card[id]);
    if (missing.length === fields.length) {
      sourceStatus.textContent = '拾える箇所が見つかりませんでした。「目的：」などの見出しを足すか、カードに直接書いてください。';
      cardStatus.textContent = hasCard() ? '表示中のカードは前の内容です。' : '';
      return;
    }
    for (const id of fields) byId(id).value = card[id] || '';
    cardEdited = false;
    lastSource = raw;
    sourceStatus.textContent = '会話から下書きを作りました。';
    cardStatus.textContent = missing.length
      ? '空欄は読み取れなかった項目です。内容を確認して編集できます。'
      : '元の意味が伝わるか確認してから、次のAIに渡してください。';
    byId('card-title').focus({preventScroll:true});
    if (window.matchMedia('(max-width: 800px)').matches) byId('card-title').scrollIntoView({block:'start'});
  }

  byId('make').addEventListener('click', () => {
    closePrompt();
    if (!source.value.trim()) {
      sourceStatus.textContent = '会話を貼り付けるか、「例を入れる」を押してください。';
      source.focus();
      return;
    }
    if (cardEdited && hasCard()) {
      confirmReplace('編集したカードを、新しい下書きに置き換えますか？', byId('make'), generate);
    } else {
      generate();
    }
  });

  function loadExample() {
    source.value = example;
    onSourceChange();
    sourceStatus.textContent = 'カフェの会話例を入れました。「カードを作る」を押してください。';
    byId('make').focus();
  }

  byId('example').addEventListener('click', () => {
    closePrompt();
    if (source.value.trim() && source.value.trim() !== example) {
      confirmReplace('入力中の会話をカフェの例に置き換えますか？', byId('example'), loadExample);
    } else {
      loadExample();
    }
  });
  byId('replace-no').addEventListener('click', () => closePrompt(true));
  byId('replace-yes').addEventListener('click', () => {
    const task = pending;
    closePrompt(true);
    if (task) task.action();
  });

  function onSourceChange() {
    closePrompt();
    sourceStatus.textContent = '';
    if (hasCard()) {
      cardStatus.textContent = lastSource !== source.value.trim()
        ? '元の会話が変わりました。表示中のカードに反映するには、もう一度作成してください。' : '';
    }
  }
  source.addEventListener('input', onSourceChange);
  fields.forEach(id => byId(id).addEventListener('input', () => {
    cardEdited = true;
    cardStatus.textContent = '';
    closePrompt();
  }));

  async function copyText(text, origin, status, success) {
    const panel = byId('manual-copy');
    const output = byId('copy-text');
    panel.hidden = true;
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      copyOrigin = origin;
      output.value = text;
      panel.hidden = false;
      output.focus();
      output.select();
      output.setSelectionRange(0, output.value.length);
      try {
        if (!document.execCommand('copy')) throw new Error('manual copy');
        panel.hidden = true;
        origin.focus();
      } catch {
        status.textContent = '文章を選択しました。端末のコピー操作を使ってください。';
        return;
      }
    }
    status.textContent = success;
  }

  byId('copy-card').addEventListener('click', event => {
    if (!hasCard()) {
      cardStatus.textContent = '先にカードを作るか、引き継ぎたい内容を記入してください。';
      byId('goal').focus();
      return;
    }
    copyText(Handoff.format(readCard()), event.currentTarget, cardStatus, 'コピーしました。次のAIのチャットに貼り付けてください。');
  });
  byId('copy-prompt').addEventListener('click', event => {
    copyText(organizationPrompt, event.currentTarget, sourceStatus, '依頼文をコピーしました。元のAIのチャットに貼り付けてください。');
  });
  byId('close-manual').addEventListener('click', () => {
    byId('manual-copy').hidden = true;
    if (copyOrigin) copyOrigin.focus();
  });
})();
