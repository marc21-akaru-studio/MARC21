// 版面控制：拖曳調整左右欄寬、浮動／固定／隱藏輸出頁框
// 為相容舊版瀏覽器，只使用 ES5 語法與滑鼠／觸控事件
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

	// 浮動頁框右下角的縮放控點 (不用 CSS resize，舊版瀏覽器與 iOS 不支援)
	var grip = document.createElement('div');
	grip.className = 'box_grip';
	out.appendChild(grip);

	// 記住使用者的設定 (localStorage 無法使用時仍可正常操作)
	var state = {};
	try { state = JSON.parse(localStorage.getItem(KEY)) || {}; } catch (e) {}
	function save() {
		try { localStorage.setItem(KEY, JSON.stringify(state)); } catch (e) {}
	}

	// ----- 共用拖曳 (滑鼠 + 觸控) -----
	var touchOpt = false;
	try {
		window.addEventListener('test', null, Object.defineProperty({}, 'passive', {
			get: function () { touchOpt = { passive: false }; }
		}));
	} catch (e) {}

	// 按住 target 拖曳：start 回傳 move(dx, dy)，回傳 null 表示不拖曳
	function draggable(target, start) {
		function begin(e) {
			var isTouch = e.type === 'touchstart';
			if (!isTouch && e.button !== 0) return;
			var first = isTouch ? e.touches[0] : e;
			var x = first.clientX, y = first.clientY;
			var move = start(e);
			if (!move) return;
			e.preventDefault();
			var moveType = isTouch ? 'touchmove' : 'mousemove';
			var endTypes = isTouch ? ['touchend', 'touchcancel'] : ['mouseup'];
			function onMove(ev) {
				if (!isTouch && ev.buttons === 0) { onEnd(); return; } // 在視窗外放開
				var p = isTouch ? ev.touches[0] : ev;
				ev.preventDefault();
				move(p.clientX - x, p.clientY - y);
			}
			function onEnd() {
				target.className = target.className.replace(' dragging', '');
				document.removeEventListener(moveType, onMove, isTouch ? touchOpt : false);
				for (var i = 0; i < endTypes.length; i++) document.removeEventListener(endTypes[i], onEnd, false);
				save();
			}
			target.className += ' dragging';
			document.addEventListener(moveType, onMove, isTouch ? touchOpt : false);
			for (var i = 0; i < endTypes.length; i++) document.addEventListener(endTypes[i], onEnd, false);
		}
		target.addEventListener('mousedown', begin, false);
		target.addEventListener('touchstart', begin, touchOpt);
	}

	function clamp(v, min, max) { return Math.max(min, Math.min(v, max)); }

	// ----- 左右欄寬 -----
	// 有自訂寬度且非浮動時才寫入行內樣式，其餘交給 CSS
	function applyWidth() {
		var use = state.width && !state.floating;
		bib.style.flexBasis = use ? state.width + 'px' : '';
		bib.style.maxWidth = use ? 'calc(100% - 390px)' : '';
	}
	draggable(handle, function () {
		var startWidth = bib.offsetWidth;
		return function (dx) {
			state.width = Math.max(1, startWidth + dx); // 負值會讓 CSS 失效
			applyWidth();
			state.width = bib.offsetWidth; // 存限制後的實際寬度
		};
	});
	handle.addEventListener('dblclick', function () { // 連按兩下恢復預設寬度
		delete state.width;
		applyWidth();
		save();
	}, false);

	// ----- 浮動輸出頁框 -----
	// 視窗位置限制在上、下工具列之間
	function placeFloat(left, top) {
		var w = out.offsetWidth || window.innerWidth * 0.4;
		var h = out.offsetHeight || window.innerHeight * 0.55;
		state.left = Math.round(clamp(left, 0, window.innerWidth - w));
		state.top = Math.round(clamp(top, window.innerHeight * 0.05, window.innerHeight * 0.9 - h));
		out.style.left = state.left + 'px';
		out.style.top = state.top + 'px';
	}

	function applyClass() {
		main.className = main.className.replace(/ (floating|out-hidden)/g, '') +
			(state.floating ? ' floating' : '') +
			(state.floating && state.hidden ? ' out-hidden' : '');
	}

	function setFloating(on) {
		state.floating = on;
		applyClass();
		applyWidth();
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
		applyClass();
		btnShow.textContent = state.hidden ? '顯示輸出頁框' : '隱藏輸出頁框';
		// 隱藏期間視窗大小可能改變，顯示時重新確認位置
		if (!state.hidden && state.floating) placeFloat(state.left, state.top);
	}

	window.toggleFloatMARC = function () {
		setFloating(!state.floating);
		save();
	};

	window.toggleShowMARC = function () {
		setHidden(!state.hidden);
		save();
	};

	// 按「併入MARC21」時自動顯示，才看得到輸出結果
	document.getElementById('btnMARCoutput').addEventListener('click', function () {
		if (state.floating && state.hidden) window.toggleShowMARC();
	}, false);

	// 點到的是按鈕、選單或文字框時不拖曳視窗
	function isControl(el) {
		for (; el && el !== marc; el = el.parentNode) {
			if (/^(SELECT|OPTION|TEXTAREA|INPUT)$/.test(el.nodeName)) return true;
			if (/(^| )button( |$)/.test(el.getAttribute('class') || '')) return true;
		}
		return false;
	}

	// 浮動時按住頁框空白處或標題可移動
	draggable(marc, function (e) {
		if (!state.floating || isControl(e.target)) return null;
		var left = out.offsetLeft, top = out.offsetTop;
		return function (dx, dy) { placeFloat(left + dx, top + dy); };
	});

	// 拖曳右下角控點改變視窗大小
	draggable(grip, function () {
		var w = out.offsetWidth, h = out.offsetHeight;
		return function (dx, dy) {
			state.w = Math.round(clamp(w + dx, 380, window.innerWidth - out.offsetLeft));
			state.h = Math.round(clamp(h + dy, 200, window.innerHeight * 0.9 - out.offsetTop));
			out.style.width = state.w + 'px';
			out.style.height = state.h + 'px';
		};
	});

	window.addEventListener('resize', function () {
		if (state.floating && !state.hidden) placeFloat(state.left, state.top);
	}, false);

	applyWidth();
	if (state.floating) setFloating(true);
})();