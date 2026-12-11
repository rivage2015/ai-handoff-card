(() => {
  'use strict';
  const $ = id => document.getElementById(id);
  const input = $('memo');
  const output = $('handoff');
  const example = 'イベントで使っていた呼び込み文を次のAIに引き継ぎたい。足を止めてもらうのが目的。最初に「5分だけ」と声をかけ、分身ロボットと話せること、飲み物の順に伝える。料金は後から伝える。\n\n以前の文：お帰り前に5分だけ涼んでいきませんか？ ロボットとお話しながら、冷たい飲み物を楽しめます。';
  let generatedFrom = '';
  let edited = false;

  function create() {
    const source = input.value.trim();
    if (!source) {
      $('input-status').textContent = 'ここに一言でも入力してください。';
      input.focus();
      return;
    }
    if (edited && output.value.trim() && !window.confirm('編集した引き継ぎ文章を作り直しますか？')) return;
    const inferred = Handoff.extract(source);
    const purpose = inferred.goal.trim();
    const opening = [
      '以下は、前のAIに伝えた内容です。これを踏まえて、この続きから相談に乗ってください。',
      purpose ? `\n読み取れた目的：${purpose}\n` : '',
      '\n元のメモ：\n' + source,
      '\n\n私の意図や制約を確認しながら進めてください。書かれていない決定を事実として扱わないでください。'
    ].join('');
    output.value = opening;
    generatedFrom = source;
    edited = false;
    $('input-status').textContent = '';
    $('copy-status').textContent = '';
    $('output-panel').hidden = false;
    $('output-title').focus({preventScroll: true});
    $('output-panel').scrollIntoView({block:'start'});
  }

  $('make').addEventListener('click', create);
  $('example').addEventListener('click', () => {
    if (input.value.trim() && input.value !== example && !window.confirm('入力中の文章を例に置き換えますか？')) return;
    input.value = example;
    $('input-status').textContent = '例を入れました。「引き継ぐ文章を作る」を押してください。';
    input.focus();
  });
  input.addEventListener('input', () => {
    $('input-status').textContent = '';
    if (generatedFrom && input.value.trim() !== generatedFrom) $('copy-status').textContent = '入力を変更しました。新しい内容を反映するには、もう一度作成してください。';
  });
  output.addEventListener('input', () => { edited = true; $('copy-status').textContent = ''; });
  $('copy').addEventListener('click', async () => {
    const text = output.value.trim();
    if (!text) { $('copy-status').textContent = '引き継ぐ文章を入力してください。'; return; }
    try {
      await navigator.clipboard.writeText(text);
      $('copy-status').textContent = 'コピーしました。次のAIのチャットに貼り付けてください。';
    } catch {
      $('manual-copy').hidden = false;
      $('copy-text').value = text;
      $('copy-text').focus();
      $('copy-text').select();
      $('copy-status').textContent = '下の文章を選択しました。端末のコピー操作を使ってください。';
    }
  });
})();
