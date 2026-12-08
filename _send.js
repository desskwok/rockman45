(() => {
  const ed = [...document.querySelectorAll('div[contenteditable="true"]')].find(e=>e.getBoundingClientRect().width>0);
  if(!ed) return 'NO_EDITOR';
  const p = '深藍色賽博數字空間背景，二進代碼流動，藍色光點同網格線條，抽象科技感，豎幅，無人物無角色，高清遊戲背景圖';
  ed.focus();
  document.execCommand('selectAll', false, null);
  document.execCommand('insertText', false, p);
  ed.dispatchEvent(new InputEvent('input', {bubbles:true, inputType:'insertText', data:p}));
  return 'LEN:' + ed.innerText.length;
})()
