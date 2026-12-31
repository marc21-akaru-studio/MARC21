// 版面控制：拖曳調整左右欄寬、浮動／固定輸出頁框
(function () {
	'use strict';
	var KEY = 'marc21.layout';
	var main = document.getElementById('GroupMain');
	var bib = document.getElementById('GroupBib');
	var handle = document.getElementById('GroupResize');
	var out = document.getElementById('GroupOut');
	var marc = document.getElementById('GroupMARC');
	var btn = document.getElementById('btnHideMARC');
	var btnShow = document.getElementById('btnToggleMARC');

	// 記住使用者的設定 (localStorage 無法使用時仍可正常操作)
	var state = {};
	try { state = JSON.parse(localStorage.getItem(KEY)) || {}; } catch (e) {}
	function save() {
		try { localStorage.setItem(KEY, JSON.stringify(state)); } catch (e) {}
	}

	// 按住 target 拖曳：start 回傳 move(dx, dy)，回傳 null 表示不拖曳
	function draggable(target, start) {
		target.addEventListener('pointerdown', function (e) {
			if (e.button !== 0) return;
			var move = start(e);
			if (!move) return;
			e.preventDefault();
			target.setPointerCapture(e.pointerId);
			target.classList.add('dragging');
			function onMove(ev) { move(ev.clientX - e.clientX, ev.clientY - e.clientY); }
			function onEnd() {
				target.classList.remove('dragging');
				target.removeEventListener('pointermove', onMove);
				target.removeEventListener('lostpointercapture', onEnd);
				save();
			}
			target.addEventListener('pointermove', onMove);
			target.addEventListener('lostpointercapture', onEnd);
		});
	}

	// ----- 左右欄寬 -----
	// 最小、最大寬度由 CSS 的 min-width / max-width 限制
	function applyWidth() {
		if (state.width) main.style.setProperty('--bib-width', state.width + 'px');
		else main.style.removeProperty('--bib-width');
	}
	draggable(handle, function () {
		var startWidth = bib.getBoundingClientRect().width;
		return function (dx) {
			state.width = Math.max(1, Math.round(startWidth + dx)); // 負值會讓 CSS 失效
			applyWidth();
			state.width = Math.round(bib.getBoundingClientRect().width); // 存限制後的實際寬度
		};
	});
	handle.addEventListener('dblclick', function () { // 連按兩下恢復預設寬度
		delete state.width;
		applyWidth();
		save();
	});

	// ----- 浮動輸出頁框 -----
	function clamp(v, min, max) { return Math.max(min, Math.min(v, max)); }

	// 視窗位置限制在上、下工具列之間
	function placeFloat(left, top) {
		var w = out.offsetWidth || window.innerWidth * 0.4;
		var h = out.offsetHeight || window.innerHeight * 0.55;
		state.left = Math.round(clamp(left, 0, window.innerWidth - w));
		state.top = Math.round(clamp(top, window.innerHeight * 0.05, window.innerHeight * 0.9 - h));
		out.style.left = state.left + 'px';
		out.style.top = state.top + 'px';
	}

	function setFloating(on) {
		state.floating = on;
		main.classList.toggle('floating', on);
		btn.textContent = on ? '固定輸出頁框' : '浮動輸出頁框';
		btnShow.style.display = on ? '' : 'none'; // 只在浮動時顯示
		if (on) {
			if (state.w) out.style.width = state.w + 'px';
			if (state.h) out.style.height = state.h + 'px';
			// 預設放在右下方
			placeFloat(
				state.left !== undefined ? state.left : window.innerWidth,
				state.top !== undefined ? state.top : window.innerHeight
			);
			setHidden(state.hidden);
		} else {
			// 清除浮動時的位置與大小，回到使用者設定的欄寬
			out.style.left = out.style.top = out.style.width = out.style.height = '';
		}
	}

	// ----- 隱藏／顯示浮動頁框 -----
	function setHidden(hide) {
		state.hidden = !!hide;
		main.classList.toggle('out-hidden', state.hidden);
		btnShow.textContent = state.hidden ? '顯示輸出頁框' : '隱藏輸出頁框';
		// 隱藏期間視窗大小可能改變，顯示時重新確認位置
		if (!state.hidden && state.floating) placeFloat(state.left, state.top);
	}

	window.toggleShowMARC = function () {
		setHidden(!state.hidden);
		save();
	};

	// 按「併入MARC21」時自動顯示，才看得到輸出結果
	document.getElementById('btnMARCoutput').addEventListener('click', function () {
		if (state.floating && state.hidden) window.toggleShowMARC();
	});

	window.toggleFloatMARC = function () {
		setFloating(!state.floating);
		save();
	};

	// 浮動時按住頁框空白處或標題可移動 (按鈕、選單、文字框除外)
	draggable(marc, function (e) {
		if (!state.floating || e.target.closest('.button, select, textarea')) return null;
		var rect = out.getBoundingClientRect();
		return function (dx, dy) { placeFloat(rect.left + dx, rect.top + dy); };
	});

	// 記住右下角拉出的視窗大小 (瀏覽器縮放時會寫入 style.width / height)
	if (window.ResizeObserver) {
		new ResizeObserver(function () {
			if (!state.floating || !out.offsetWidth) return;
			if (out.style.width) state.w = parseInt(out.style.width, 10);
			if (out.style.height) state.h = parseInt(out.style.height, 10);
			save();
		}).observe(out);
	}

	window.addEventListener('resize', function () {
		if (state.floating && !state.hidden) placeFloat(state.left, state.top);
	});

	applyWidth();
	if (state.floating) setFloating(true);
})();